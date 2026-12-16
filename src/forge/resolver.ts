import ResolverPkg, { type Request } from '@forge/resolver';
import type {
  CreateCalibrationFailureInput,
  CreateJiraIssueInput,
  CreateUsageRecordInput,
  RegisterEquipmentInput,
  SubmitReviewDecisionInput,
} from '../domain/types';
import {
  createJiraInvestigationIssueViaApi,
  linkRecordToJiraIssueViaApi,
  searchJiraIssuesViaApi,
} from './jiraService';
import { RetraceRepository } from './repository';
import { forgeKvsDriver } from './storageDriver';

interface ForgeExtensionProject {
  key?: string;
  id?: string;
}

interface ForgeContextShape {
  cloudId?: string;
  installContext?: string;
  accountId?: string;
  extension?: {
    project?: ForgeExtensionProject;
  };
}

function extractCloudId(ctx: ForgeContextShape): string {
  if (typeof ctx.cloudId === 'string' && ctx.cloudId.trim()) {
    return ctx.cloudId.trim();
  }
  if (typeof ctx.installContext === 'string' && ctx.installContext.includes('::')) {
    const parts = ctx.installContext.split('::').pop()?.split('/').pop()?.trim();
    if (parts) return parts;
  }
  return '';
}

export function resolveTenantContext(context: Request['context'] | unknown) {
  const ctx = (context && typeof context === 'object' ? context : {}) as ForgeContextShape;
  const cloudId = extractCloudId(ctx);
  const accountId = typeof ctx.accountId === 'string' ? ctx.accountId.trim() : '';

  if (!cloudId || !accountId) {
    throw new Error('Unauthorized: valid Atlassian Forge cloudId and accountId are required.');
  }

  const rawKey = typeof ctx.extension?.project?.key === 'string' ? ctx.extension.project.key.trim().toUpperCase() : '';
  const projectKey = /^[A-Z][A-Z0-9_]{1,15}$/.test(rawKey) ? rawKey : 'QA';
  return {
    cloudId,
    accountId,
    projectKey,
    projectName: `Jira Project ${projectKey}`,
    userDisplayName: `Atlassian User (${accountId.slice(0, 8)})`,
  };
}

export function asPlainPayload<T extends object>(payload: unknown): Partial<T> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {};
  }
  return payload as Partial<T>;
}

const ResolverCtor =
  (ResolverPkg as unknown as { default?: typeof ResolverPkg }).default ?? ResolverPkg;
const resolver = new ResolverCtor();

resolver.define('getWorkspaceState', async ({ context }) => {
  const tenant = resolveTenantContext(context);
  const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
  return await repo.getWorkspaceState({
    environment: 'forge',
    projectKey: tenant.projectKey,
    projectName: tenant.projectName,
    accountId: tenant.accountId,
    userDisplayName: tenant.userDisplayName,
    cloudId: tenant.cloudId,
  });
});

resolver.define<Partial<RegisterEquipmentInput>>(
  'registerEquipment',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
    return await repo.registerEquipment(asPlainPayload<RegisterEquipmentInput>(payload));
  }
);

resolver.define<Partial<RegisterEquipmentInput>>(
  'updateEquipment',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
    return await repo.updateEquipment(asPlainPayload<RegisterEquipmentInput>(payload));
  }
);

resolver.define<Partial<CreateUsageRecordInput>>(
  'recordUsage',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
    return await repo.recordUsage(asPlainPayload<CreateUsageRecordInput>(payload));
  }
);

resolver.define<Partial<CreateCalibrationFailureInput>>(
  'createCalibrationEvent',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
    return await repo.createCalibrationFailureEvent(
      asPlainPayload<CreateCalibrationFailureInput>(payload),
      tenant.userDisplayName
    );
  }
);

resolver.define<Partial<SubmitReviewDecisionInput>>(
  'submitReviewDecision',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
    return await repo.submitReviewDecision(asPlainPayload<SubmitReviewDecisionInput>(payload));
  }
);

resolver.define<{ query?: string; projectKey?: string }>(
  'searchJiraIssues',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const cleanPayload = asPlainPayload<{ query?: string; projectKey?: string }>(payload);
    return await searchJiraIssuesViaApi(
      typeof cleanPayload.query === 'string' ? cleanPayload.query : '',
      typeof cleanPayload.projectKey === 'string' && cleanPayload.projectKey.trim()
        ? cleanPayload.projectKey
        : tenant.projectKey
    );
  }
);

resolver.define<{ issueKey: string; investigationId: string; recordCode?: string }>(
  'linkJiraIssue',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const cleanPayload = asPlainPayload<{
      issueKey: string;
      investigationId: string;
      recordCode?: string;
    }>(payload);

    const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
    const state = await repo.getWorkspaceState({
      environment: 'forge',
      projectKey: tenant.projectKey,
      projectName: tenant.projectName,
      accountId: tenant.accountId,
      userDisplayName: tenant.userDisplayName,
      cloudId: tenant.cloudId,
    });
    const inv = state.investigations.find(
      (i) => i.investigationId === cleanPayload.investigationId
    );
    if (!inv) {
      return {
        ok: false,
        mode: 'forge_jira_api' as const,
        verified: false,
        error: `Investigation ${typeof cleanPayload.investigationId === 'string' ? cleanPayload.investigationId : ''} was not found.`,
      };
    }

    const result = await linkRecordToJiraIssueViaApi({
      issueKey: typeof cleanPayload.issueKey === 'string' ? cleanPayload.issueKey : '',
      investigation: inv,
      recordCode: typeof cleanPayload.recordCode === 'string' ? cleanPayload.recordCode : undefined,
      actorName: tenant.userDisplayName,
    });

    if (result.ok && result.verified && result.issue) {
      await repo.recordJiraLink(result.issue);
    }
    return result;
  }
);

resolver.define<Partial<CreateJiraIssueInput>>(
  'createJiraInvestigationIssue',
  async ({ payload, context }) => {
    const tenant = resolveTenantContext(context);
    const cleanPayload = asPlainPayload<CreateJiraIssueInput>(payload);
    const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
    const state = await repo.getWorkspaceState({
      environment: 'forge',
      projectKey: tenant.projectKey,
      projectName: tenant.projectName,
      accountId: tenant.accountId,
      userDisplayName: tenant.userDisplayName,
      cloudId: tenant.cloudId,
    });
    const inv = state.investigations.find(
      (i) => i.investigationId === cleanPayload.investigationId
    );
    if (!inv) {
      return {
        ok: false,
        mode: 'forge_jira_api' as const,
        verified: false,
        error: `Investigation ${typeof cleanPayload.investigationId === 'string' ? cleanPayload.investigationId : ''} was not found.`,
      };
    }

    const eq = state.equipment.find((e) => e.equipmentId === inv.equipmentId);
    const result = await createJiraInvestigationIssueViaApi({
      input: {
        ...cleanPayload,
        projectKey:
          typeof cleanPayload.projectKey === 'string' && cleanPayload.projectKey.trim()
            ? cleanPayload.projectKey
            : tenant.projectKey,
      },
      investigation: inv,
      equipment: eq,
      actorName: tenant.userDisplayName,
    });

    if (result.ok && result.verified && result.issue) {
      await repo.recordJiraLink(result.issue);
    }
    return result;
  }
);

resolver.define('resetDemoData', async ({ context }) => {
  const tenant = resolveTenantContext(context);
  const repo = new RetraceRepository(forgeKvsDriver, tenant.cloudId);
  await repo.resetDemoData();
  return await repo.getWorkspaceState({
    environment: 'forge',
    projectKey: tenant.projectKey,
    projectName: tenant.projectName,
    accountId: tenant.accountId,
    userDisplayName: tenant.userDisplayName,
    cloudId: tenant.cloudId,
  });
});

export const handler = resolver.getDefinitions();
