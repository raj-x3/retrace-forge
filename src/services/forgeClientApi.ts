import { invoke } from '@forge/bridge';
import type {
  CalibrationFailureEvent,
  CreateCalibrationFailureInput,
  CreateJiraIssueInput,
  CreateUsageRecordInput,
  EquipmentRecord,
  InvestigationRecord,
  JiraOperationResult,
  RegisterEquipmentInput,
  RetraceApiClient,
  SubmitReviewDecisionInput,
  UsageRecord,
  WorkspaceState,
} from '../domain/types';

async function invokeForge<T>(
  functionKey: string,
  payload?: Record<string, unknown>
): Promise<T> {
  const res = await invoke<T>(functionKey, payload);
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

export const forgeClientApi: RetraceApiClient = {
  async getWorkspaceState(): Promise<WorkspaceState> {
    return await invokeForge<WorkspaceState>('getWorkspaceState');
  },

  async registerEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord> {
    return await invokeForge<EquipmentRecord>(
      'registerEquipment',
      input as Record<string, unknown>
    );
  },

  async updateEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord> {
    return await invokeForge<EquipmentRecord>(
      'updateEquipment',
      input as Record<string, unknown>
    );
  },

  async recordUsage(input: Partial<CreateUsageRecordInput>) {
    return await invokeForge('recordUsage', input as Record<string, unknown>);
  },

  async createCalibrationEvent(input: Partial<CreateCalibrationFailureInput>) {
    return await invokeForge('createCalibrationEvent', input as Record<string, unknown>);
  },

  async submitReviewDecision(
    input: Partial<SubmitReviewDecisionInput>
  ): Promise<InvestigationRecord> {
    return await invokeForge<InvestigationRecord>(
      'submitReviewDecision',
      input as Record<string, unknown>
    );
  },

  async searchJiraIssues(query: string, projectKey: string): Promise<JiraOperationResult> {
    return await invokeForge<JiraOperationResult>('searchJiraIssues', {
      query,
      projectKey,
    });
  },

  async linkJiraIssue(params: {
    issueKey: string;
    investigationId: string;
    recordCode?: string;
  }): Promise<JiraOperationResult> {
    return await invokeForge<JiraOperationResult>('linkJiraIssue', params);
  },

  async createJiraInvestigationIssue(
    input: Partial<CreateJiraIssueInput>
  ): Promise<JiraOperationResult> {
    return await invokeForge<JiraOperationResult>(
      'createJiraInvestigationIssue',
      input as Record<string, unknown>
    );
  },

  async resetDemoData(): Promise<WorkspaceState> {
    return await invokeForge<WorkspaceState>('resetDemoData');
  },
};
