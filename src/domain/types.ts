export type CalibrationStatus =
  | 'verified'
  | 'due_soon'
  | 'outside_tolerance'
  | 'locked_out';

export type UsageRecordType = 'work_order' | 'batch' | 'test_record';

export type ReviewStatus =
  | 'pending_review'
  | 'under_review'
  | 'quarantined'
  | 'cleared'
  | 'retest_required';

export type NodeCategory =
  | 'equipment'
  | 'work_order'
  | 'batch'
  | 'test_record'
  | 'evidence'
  | 'decision';

export interface CalibrationHistoryEntry {
  id: string;
  date: string;
  result: 'pass' | 'out_of_tolerance' | 'intermediate_check';
  observedDeviation: string;
  permittedTolerance: string;
  technician: string;
  certificateRef: string;
  notes: string;
}

export interface EquipmentRecord {
  equipmentId: string;
  name: string;
  type: string;
  manufacturer: string;
  serialNumber: string;
  location: string;
  calibrationStatus: CalibrationStatus;
  lastCalibrationDate: string;
  nextCalibrationDate: string;
  calibrationHistory: CalibrationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface UsageRecord {
  usageId: string;
  equipmentId: string;
  jiraIssueKey?: string;
  workOrderId?: string;
  batchId?: string;
  recordType: UsageRecordType;
  usedAt: string; // ISO date or timestamp e.g. '2026-11-09T14:22:00Z'
  sourceReference: string;
  evidenceReferences: string[];
  description: string;
  operator?: string;
  measurementValue?: string;
  unitCount?: string;
  isDemoData?: boolean;
}

export interface CalibrationFailureEvent {
  eventId: string;
  equipmentId: string;
  equipmentName: string;
  location: string;
  discoveryDate: string; // YYYY-MM-DD
  affectedPeriodStart: string; // YYYY-MM-DD
  measuredDeviation: string;
  permittedDeviation: string;
  certificateRef: string;
  inspectionDocRef?: string;
  additionalRefs: string[];
  description: string;
  createdBy: string;
  createdAt: string;
  isDemoData?: boolean;
}

export interface EvidenceArtifact {
  evidenceId: string;
  equipmentId: string;
  investigationId?: string;
  title: string;
  fileName: string;
  role: string;
  size: string;
  uploadedAt: string;
  sourceSystem: string;
  verified: boolean;
  isDemoData?: boolean;
}

export interface ReviewHistoryEntry {
  id: string;
  timestamp: string;
  reviewer: string;
  decision: ReviewStatus;
  reason: string;
  supportingEvidence: string;
  action: string;
}

export interface InvestigationItem {
  itemId: string;
  usageId: string;
  code: string;
  title: string;
  recordType: UsageRecordType;
  category: NodeCategory;
  categoryLabel: string;
  equipmentId: string;
  equipmentDisplay: string;
  usedAt: string;
  date: string;
  workOrderId?: string;
  batchId?: string;
  jiraIssueKey?: string;
  sourceReference: string;
  evidenceReferences: string[];
  measurementDelta?: string;
  affectedCount: string;
  operator: string;
  summary: string;
  status: ReviewStatus;
  incompleteData: boolean;
  missingEvidenceFlags: string[];
  duplicateWarning?: string;
  reviewHistory: ReviewHistoryEntry[];
}

export interface InvestigationGraphNodeSpec {
  id: string;
  code: string;
  title: string;
  category: NodeCategory;
  categoryLabel: string;
  equipment: string;
  date: string;
  timestamp: string;
  status: ReviewStatus;
  jiraKey?: string;
  measurementDelta?: string;
  sourceFile: string;
  summary: string;
  affectedCount: string;
  operator: string;
  incompleteData: boolean;
  missingEvidenceFlags: string[];
  duplicateWarning?: string;
  reviewHistory: ReviewHistoryEntry[];
  position: { x: number; y: number };
  enterOrder: number;
  linkedItemId?: string;
}

export interface InvestigationGraphEdgeSpec {
  id: string;
  source: string;
  target: string;
  label: string;
  enterOrder: number;
}

export interface InvestigationTimelineEvent {
  id: string;
  date: string;
  time: string;
  title: string;
  detail: string;
  reference: string;
  tone: 'nominal' | 'boundary' | 'exposure' | 'discovery' | 'review';
  linkedJira?: string;
}

export interface MatchingCriteria {
  equipmentId: string;
  affectedPeriodStart: string;
  discoveryDate: string;
  inclusiveBounds: boolean;
  totalEquipmentUsageRecords: number;
  matchedRecordCount: number;
  duplicateCount: number;
  incompleteEvidenceCount: number;
}

export type InvestigationStatus = 'open' | 'in_review' | 'containment_active' | 'closed';

export interface InvestigationRecord {
  investigationId: string;
  title: string;
  eventId: string;
  equipmentId: string;
  status: InvestigationStatus;
  matchingCriteria: MatchingCriteria;
  items: InvestigationItem[];
  graphNodes: InvestigationGraphNodeSpec[];
  graphEdges: InvestigationGraphEdgeSpec[];
  timeline: InvestigationTimelineEvent[];
  linkedJiraKeys: string[];
  duplicateUsageIds: string[];
  incompleteItemIds: string[];
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface JiraIssueLink {
  key: string;
  summary: string;
  status: string;
  issueType: string;
  projectKey: string;
  linkedAt: string;
  linkedBy: string;
  investigationId: string;
  recordCode?: string;
  mode: 'forge_jira_api' | 'preview_adapter';
  url?: string;
  isDemoData?: boolean;
}

export interface OverviewMetrics {
  registeredEquipment: number;
  activeCalibrationExceptions: number;
  openInvestigations: number;
  recordsAwaitingReview: number;
}

export interface RuntimeContextInfo {
  environment: 'forge' | 'preview';
  projectKey: string;
  projectName: string;
  accountId: string;
  userDisplayName: string;
  cloudId: string;
  demoDatasetLoaded: boolean;
}

export interface WorkspaceState {
  equipment: EquipmentRecord[];
  usageRecords: UsageRecord[];
  calibrationEvents: CalibrationFailureEvent[];
  investigations: InvestigationRecord[];
  evidenceArtifacts: EvidenceArtifact[];
  jiraLinks: JiraIssueLink[];
  metrics: OverviewMetrics;
  runtime: RuntimeContextInfo;
}

export interface RegisterEquipmentInput {
  equipmentId: string;
  name: string;
  type: string;
  manufacturer: string;
  serialNumber: string;
  location: string;
  calibrationStatus: CalibrationStatus;
  lastCalibrationDate: string;
  nextCalibrationDate: string;
}

export interface CreateUsageRecordInput {
  usageId?: string;
  equipmentId: string;
  jiraIssueKey?: string;
  workOrderId?: string;
  batchId?: string;
  recordType: UsageRecordType;
  usedAt: string;
  sourceReference: string;
  evidenceReferences: string[];
  description: string;
  operator?: string;
  measurementValue?: string;
  unitCount?: string;
}

export interface CreateCalibrationFailureInput {
  equipmentId: string;
  discoveryDate: string;
  affectedPeriodStart: string;
  measuredDeviation: string;
  permittedDeviation: string;
  certificateRef: string;
  inspectionDocRef?: string;
  additionalRefs?: string[];
  description: string;
  createdBy?: string;
}

export interface SubmitReviewDecisionInput {
  investigationId: string;
  itemId: string;
  decision: ReviewStatus;
  reviewer: string;
  reason: string;
  supportingEvidence: string;
}

export interface CreateJiraIssueInput {
  investigationId: string;
  projectKey: string;
  summary: string;
  issueType: string;
  selectedItemIds?: string[];
}

export interface JiraOperationResult {
  ok: boolean;
  mode: 'forge_jira_api' | 'preview_adapter';
  verified: boolean;
  issue?: JiraIssueLink;
  issues?: JiraIssueLink[];
  error?: string;
  statusCode?: number;
}

export interface RetraceApiClient {
  getWorkspaceState(): Promise<WorkspaceState>;
  registerEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord>;
  updateEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord>;
  recordUsage(input: Partial<CreateUsageRecordInput>): Promise<{
    usage: UsageRecord;
    duplicateDetected: boolean;
    missingEvidence: boolean;
  }>;
  createCalibrationEvent(input: Partial<CreateCalibrationFailureInput>): Promise<{
    event: CalibrationFailureEvent;
    investigation: InvestigationRecord;
  }>;
  submitReviewDecision(input: Partial<SubmitReviewDecisionInput>): Promise<InvestigationRecord>;
  searchJiraIssues(query: string, projectKey: string): Promise<JiraOperationResult>;
  linkJiraIssue(params: {
    issueKey: string;
    investigationId: string;
    recordCode?: string;
  }): Promise<JiraOperationResult>;
  createJiraInvestigationIssue(
    input: Partial<CreateJiraIssueInput>
  ): Promise<JiraOperationResult>;
  resetDemoData(): Promise<WorkspaceState>;
}
