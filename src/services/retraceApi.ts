import type {
  CalibrationFailureEvent,
  CreateCalibrationFailureInput,
  CreateJiraIssueInput,
  CreateUsageRecordInput,
  EquipmentRecord,
  InvestigationRecord,
  JiraIssueLink,
  JiraOperationResult,
  RegisterEquipmentInput,
  RetraceApiClient,
  SubmitReviewDecisionInput,
  UsageRecord,
  WorkspaceState,
} from '../domain/types';
import {
  validateCreateJiraIssueInput,
  validateJiraIssueKey,
} from '../domain/validators';
import { RetraceRepository, type KeyValueDriver } from '../forge/repository';

const memoryBackingStore = new Map<string, unknown>();

const previewMemoryDriver: KeyValueDriver = {
  async get<T>(key: string): Promise<T | undefined> {
    const val = memoryBackingStore.get(key);
    return val === undefined ? undefined : (structuredClone(val) as T);
  },
  async set<T>(key: string, value: T): Promise<void> {
    memoryBackingStore.set(key, structuredClone(value));
  },
  async delete(key: string): Promise<void> {
    memoryBackingStore.delete(key);
  },
};

const PREVIEW_RUNTIME = {
  environment: 'preview' as const,
  projectKey: 'QA',
  projectName: 'Metrology & Quality Assurance (Preview Adapter)',
  accountId: 'preview-user-mrb',
  userDisplayName: 'A. Lindholm (MRB Reviewer)',
  cloudId: 'ai-studio-preview',
};

const previewRepository = new RetraceRepository(
  previewMemoryDriver,
  PREVIEW_RUNTIME.cloudId
);

let cachedForgeStatus: boolean | null = null;
let cachedBridgeModule: typeof import('@forge/bridge') | null = null;

function hasInjectedForgeBridge(): boolean {
  const g = globalThis as unknown as {
    __bridge?: { callBridge?: unknown };
  };
  return Boolean(g.__bridge?.callBridge);
}

async function getForgeBridgeModule(): Promise<typeof import('@forge/bridge') | null> {
  if (!hasInjectedForgeBridge()) return null;
  if (!cachedBridgeModule) {
    cachedBridgeModule = await import('@forge/bridge');
  }
  return cachedBridgeModule;
}

async function detectForgeRuntime(): Promise<boolean> {
  if (cachedForgeStatus !== null) return cachedForgeStatus;
  if (typeof window === 'undefined' || !hasInjectedForgeBridge()) {
    cachedForgeStatus = false;
    return false;
  }

  try {
    const bridge = await getForgeBridgeModule();
    if (!bridge) {
      cachedForgeStatus = false;
      return false;
    }
    const ctx = await Promise.race([
      bridge.view.getContext(),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 800)),
    ]);
    cachedForgeStatus = Boolean(ctx && typeof ctx === 'object' && 'cloudId' in ctx);
  } catch {
    cachedForgeStatus = false;
  }

  return cachedForgeStatus;
}

async function invokeBridge<T>(
  functionKey: string,
  payload?: Record<string, unknown>
): Promise<T> {
  const bridge = await getForgeBridgeModule();
  if (!bridge) {
    throw new Error('Forge Custom UI bridge is unavailable.');
  }
  const res = await bridge.invoke<T>(functionKey, payload);
  if (
    res &&
    typeof res === 'object' &&
    'body' in res &&
    'headers' in res &&
    'status' in res
  ) {
    return (res as unknown as { body: T }).body;
  }
  return res as T;
}

export const retraceApi: RetraceApiClient & {
  isForgeEnvironment(): Promise<boolean>;
} = {
  async isForgeEnvironment(): Promise<boolean> {
    return await detectForgeRuntime();
  },

  async getWorkspaceState(): Promise<WorkspaceState> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<WorkspaceState>('getWorkspaceState');
    }
    return await previewRepository.getWorkspaceState(PREVIEW_RUNTIME);
  },

  async registerEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<EquipmentRecord>(
        'registerEquipment',
        input as Record<string, unknown>
      );
    }
    return await previewRepository.registerEquipment(input);
  },

  async updateEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<EquipmentRecord>(
        'updateEquipment',
        input as Record<string, unknown>
      );
    }
    return await previewRepository.updateEquipment(input);
  },

  async recordUsage(input: Partial<CreateUsageRecordInput>): Promise<{
    usage: UsageRecord;
    duplicateDetected: boolean;
    missingEvidence: boolean;
  }> {
    if (await detectForgeRuntime()) {
      return await invokeBridge('recordUsage', input as Record<string, unknown>);
    }
    return await previewRepository.recordUsage(input);
  },

  async createCalibrationEvent(input: Partial<CreateCalibrationFailureInput>): Promise<{
    event: CalibrationFailureEvent;
    investigation: InvestigationRecord;
  }> {
    if (await detectForgeRuntime()) {
      return await invokeBridge(
        'createCalibrationEvent',
        input as Record<string, unknown>
      );
    }
    return await previewRepository.createCalibrationFailureEvent(
      input,
      PREVIEW_RUNTIME.userDisplayName
    );
  },

  async submitReviewDecision(
    input: Partial<SubmitReviewDecisionInput>
  ): Promise<InvestigationRecord> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<InvestigationRecord>(
        'submitReviewDecision',
        input as Record<string, unknown>
      );
    }
    return await previewRepository.submitReviewDecision(input);
  },

  async searchJiraIssues(query: string, projectKey: string): Promise<JiraOperationResult> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<JiraOperationResult>('searchJiraIssues', {
        query,
        projectKey,
      });
    }

    const state = await previewRepository.getWorkspaceState(PREVIEW_RUNTIME);
    const q = query.trim().toLowerCase();
    const matches = state.jiraLinks.filter(
      (link) =>
        (!projectKey || link.projectKey === projectKey.toUpperCase()) &&
        (!q ||
          link.key.toLowerCase().includes(q) ||
          link.summary.toLowerCase().includes(q))
    );

    return {
      ok: true,
      mode: 'preview_adapter',
      verified: false,
      issues: matches,
    };
  },

  async linkJiraIssue(params: {
    issueKey: string;
    investigationId: string;
    recordCode?: string;
  }): Promise<JiraOperationResult> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<JiraOperationResult>('linkJiraIssue', params);
    }

    const cleanKey = params.issueKey.trim().toUpperCase();
    if (!validateJiraIssueKey(cleanKey)) {
      return {
        ok: false,
        mode: 'preview_adapter',
        verified: false,
        error: 'Enter a valid Jira issue key (e.g. QA-1408).',
      };
    }

    const link: JiraIssueLink = {
      key: cleanKey,
      summary: `Preview adapter link for ${params.recordCode || params.investigationId} (requires installed Jira site for live verification)`,
      status: 'Preview Adapter Link',
      issueType: 'Quality Investigation',
      projectKey: cleanKey.split('-')[0],
      linkedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      linkedBy: PREVIEW_RUNTIME.userDisplayName,
      investigationId: params.investigationId,
      recordCode: params.recordCode,
      mode: 'preview_adapter',
    };

    await previewRepository.recordJiraLink(link);
    return {
      ok: true,
      mode: 'preview_adapter',
      verified: false,
      issue: link,
    };
  },

  async createJiraInvestigationIssue(
    input: Partial<CreateJiraIssueInput>
  ): Promise<JiraOperationResult> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<JiraOperationResult>(
        'createJiraInvestigationIssue',
        input as Record<string, unknown>
      );
    }

    const validation = validateCreateJiraIssueInput(input);
    if (!validation.valid || !validation.data) {
      return {
        ok: false,
        mode: 'preview_adapter',
        verified: false,
        error: Object.values(validation.errors)[0] || 'Invalid Jira issue details.',
      };
    }

    // Explicitly refuse to fabricate a real Jira issue key in standalone preview:
    // record a clearly marked local draft/preview-adapter entry and surface verified: false.
    const draftKey = `${validation.data.projectKey}-PREVIEW-${String(
      Math.floor(100 + Math.random() * 899)
    )}`;
    const link: JiraIssueLink = {
      key: draftKey,
      summary: `${validation.data.summary} [Preview Adapter Draft — not synced to Jira]`,
      status: 'Preview Draft (Not Created in Jira)',
      issueType: validation.data.issueType,
      projectKey: validation.data.projectKey,
      linkedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      linkedBy: PREVIEW_RUNTIME.userDisplayName,
      investigationId: validation.data.investigationId,
      mode: 'preview_adapter',
    };

    await previewRepository.recordJiraLink(link);
    return {
      ok: true,
      mode: 'preview_adapter',
      verified: false,
      issue: link,
    };
  },

  async resetDemoData(): Promise<WorkspaceState> {
    if (await detectForgeRuntime()) {
      return await invokeBridge<WorkspaceState>('resetDemoData');
    }
    await previewRepository.resetDemoData();
    return await previewRepository.getWorkspaceState(PREVIEW_RUNTIME);
  },
};
