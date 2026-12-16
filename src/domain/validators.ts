import type {
  CalibrationStatus,
  CreateCalibrationFailureInput,
  CreateJiraIssueInput,
  CreateUsageRecordInput,
  RegisterEquipmentInput,
  ReviewStatus,
  SubmitReviewDecisionInput,
  UsageRecordType,
} from './types';

export interface ValidationResult<T = void> {
  valid: boolean;
  errors: Record<string, string>;
  data?: T;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const EQUIPMENT_ID_RE = /^[A-Z0-9][A-Z0-9-]{1,24}$/;
const JIRA_KEY_RE = /^[A-Z][A-Z0-9_]{1,15}-\d{1,8}$/;
const PROJECT_KEY_RE = /^[A-Z][A-Z0-9_]{1,15}$/;

const VALID_CALIBRATION_STATUSES: ReadonlySet<CalibrationStatus> = new Set([
  'verified',
  'due_soon',
  'outside_tolerance',
  'locked_out',
]);

const VALID_USAGE_TYPES: ReadonlySet<UsageRecordType> = new Set([
  'work_order',
  'batch',
  'test_record',
]);

const VALID_REVIEW_STATUSES: ReadonlySet<ReviewStatus> = new Set([
  'pending_review',
  'under_review',
  'quarantined',
  'cleared',
  'retest_required',
]);

export function sanitizeText(value: unknown, maxLength = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value.trim())) return false;
  const parsed = Date.parse(value.trim());
  return Number.isFinite(parsed);
}

export function validateJiraIssueKey(key: string): boolean {
  return JIRA_KEY_RE.test(key.trim().toUpperCase());
}

export function validateEquipmentInput(
  input: Partial<RegisterEquipmentInput>
): ValidationResult<RegisterEquipmentInput> {
  const errors: Record<string, string> = {};
  const equipmentId = sanitizeText(input.equipmentId, 32).toUpperCase();
  const name = sanitizeText(input.name, 140);
  const type = sanitizeText(input.type, 100);
  const manufacturer = sanitizeText(input.manufacturer, 100);
  const serialNumber = sanitizeText(input.serialNumber, 64);
  const location = sanitizeText(input.location, 140);
  const calibrationStatus = input.calibrationStatus;
  const lastCalibrationDate = sanitizeText(input.lastCalibrationDate, 32);
  const nextCalibrationDate = sanitizeText(input.nextCalibrationDate, 32);

  if (!equipmentId || !EQUIPMENT_ID_RE.test(equipmentId)) {
    errors.equipmentId = 'Use uppercase alphanumeric ID with dashes (e.g. CAL-014).';
  }
  if (name.length < 3) {
    errors.name = 'Equipment name must be at least 3 characters.';
  }
  if (type.length < 2) {
    errors.type = 'Specify equipment category or instrument type.';
  }
  if (manufacturer.length < 2) {
    errors.manufacturer = 'Enter the OEM or manufacturer.';
  }
  if (serialNumber.length < 3) {
    errors.serialNumber = 'Serial number is required (minimum 3 characters).';
  }
  if (location.length < 2) {
    errors.location = 'Specify laboratory bay or facility location.';
  }
  if (!calibrationStatus || !VALID_CALIBRATION_STATUSES.has(calibrationStatus)) {
    errors.calibrationStatus = 'Select a valid calibration status.';
  }
  if (!isValidIsoDate(lastCalibrationDate)) {
    errors.lastCalibrationDate = 'Enter a valid ISO calibration date (YYYY-MM-DD).';
  }
  if (!isValidIsoDate(nextCalibrationDate)) {
    errors.nextCalibrationDate = 'Enter a valid ISO next calibration date (YYYY-MM-DD).';
  }
  if (
    isValidIsoDate(lastCalibrationDate) &&
    isValidIsoDate(nextCalibrationDate) &&
    Date.parse(nextCalibrationDate) < Date.parse(lastCalibrationDate)
  ) {
    errors.nextCalibrationDate =
      'Next scheduled calibration date cannot precede the last calibration date.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data:
      Object.keys(errors).length === 0
        ? {
            equipmentId,
            name,
            type,
            manufacturer,
            serialNumber,
            location,
            calibrationStatus: calibrationStatus!,
            lastCalibrationDate,
            nextCalibrationDate,
          }
        : undefined,
  };
}

export function validateUsageRecordInput(
  input: Partial<CreateUsageRecordInput>
): ValidationResult<CreateUsageRecordInput> {
  const errors: Record<string, string> = {};
  const equipmentId = sanitizeText(input.equipmentId, 32).toUpperCase();
  const jiraIssueKey = sanitizeText(input.jiraIssueKey, 24).toUpperCase();
  const workOrderId = sanitizeText(input.workOrderId, 40).toUpperCase();
  const batchId = sanitizeText(input.batchId, 40).toUpperCase();
  const recordType = input.recordType;
  const usedAt = sanitizeText(input.usedAt, 40);
  const sourceReference = sanitizeText(input.sourceReference, 160);
  const description = sanitizeText(input.description, 400);
  const operator = sanitizeText(input.operator, 80);
  const measurementValue = sanitizeText(input.measurementValue, 80);
  const unitCount = sanitizeText(input.unitCount, 60);
  const evidenceReferences = Array.isArray(input.evidenceReferences)
    ? input.evidenceReferences.map((e) => sanitizeText(e, 160)).filter(Boolean)
    : [];

  if (!equipmentId || !EQUIPMENT_ID_RE.test(equipmentId)) {
    errors.equipmentId = 'Select a valid registered equipment ID.';
  }
  if (!recordType || !VALID_USAGE_TYPES.has(recordType)) {
    errors.recordType = 'Select work order, batch, or test record.';
  }
  if (!isValidIsoDate(usedAt)) {
    errors.usedAt = 'Enter a valid ISO usage date or timestamp.';
  }
  if (!workOrderId && !batchId && !jiraIssueKey) {
    errors.workOrderId = 'Provide at least a work order ID, batch ID, or Jira issue key.';
  }
  if (jiraIssueKey && !validateJiraIssueKey(jiraIssueKey)) {
    errors.jiraIssueKey = 'Jira issue key must match PROJECT-123 format.';
  }
  if (description.length < 5) {
    errors.description = 'Describe the operational measurement or work performed.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data:
      Object.keys(errors).length === 0
        ? {
            usageId: sanitizeText(input.usageId, 32) || undefined,
            equipmentId,
            jiraIssueKey: jiraIssueKey || undefined,
            workOrderId: workOrderId || undefined,
            batchId: batchId || undefined,
            recordType: recordType!,
            usedAt,
            sourceReference,
            evidenceReferences,
            description,
            operator: operator || undefined,
            measurementValue: measurementValue || undefined,
            unitCount: unitCount || undefined,
          }
        : undefined,
  };
}

export function validateCalibrationEventInput(
  input: Partial<CreateCalibrationFailureInput>
): ValidationResult<CreateCalibrationFailureInput> {
  const errors: Record<string, string> = {};
  const equipmentId = sanitizeText(input.equipmentId, 32).toUpperCase();
  const discoveryDate = sanitizeText(input.discoveryDate, 32);
  const affectedPeriodStart = sanitizeText(input.affectedPeriodStart, 32);
  const measuredDeviation = sanitizeText(input.measuredDeviation, 80);
  const permittedDeviation = sanitizeText(input.permittedDeviation, 80);
  const certificateRef = sanitizeText(input.certificateRef, 160);
  const inspectionDocRef = sanitizeText(input.inspectionDocRef, 160);
  const description = sanitizeText(input.description, 600);
  const createdBy = sanitizeText(input.createdBy, 100);
  const additionalRefs = Array.isArray(input.additionalRefs)
    ? input.additionalRefs.map((r) => sanitizeText(r, 160)).filter(Boolean)
    : [];

  if (!equipmentId || !EQUIPMENT_ID_RE.test(equipmentId)) {
    errors.equipmentId = 'Select a valid equipment ID.';
  }
  if (!isValidIsoDate(discoveryDate)) {
    errors.discoveryDate = 'Enter a valid ISO discovery date (YYYY-MM-DD).';
  }
  if (!isValidIsoDate(affectedPeriodStart)) {
    errors.affectedPeriodStart = 'Enter a valid suspected affected-period start date.';
  }
  if (
    isValidIsoDate(discoveryDate) &&
    isValidIsoDate(affectedPeriodStart) &&
    Date.parse(affectedPeriodStart) > Date.parse(discoveryDate)
  ) {
    errors.affectedPeriodStart =
      'Suspected affected-period start cannot be later than discovery date.';
  }
  if (measuredDeviation.length < 2) {
    errors.measuredDeviation = 'Measured out-of-tolerance deviation is required.';
  }
  if (permittedDeviation.length < 2) {
    errors.permittedDeviation = 'Permitted tolerance specification is required.';
  }
  if (certificateRef.length < 3) {
    errors.certificateRef = 'Calibration certificate reference is required.';
  }
  if (description.length < 10) {
    errors.description = 'Provide a clear failure description (minimum 10 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data:
      Object.keys(errors).length === 0
        ? {
            equipmentId,
            discoveryDate,
            affectedPeriodStart,
            measuredDeviation,
            permittedDeviation,
            certificateRef,
            inspectionDocRef: inspectionDocRef || undefined,
            additionalRefs,
            description,
            createdBy: createdBy || undefined,
          }
        : undefined,
  };
}

export function validateReviewDecisionInput(
  input: Partial<SubmitReviewDecisionInput>
): ValidationResult<SubmitReviewDecisionInput> {
  const errors: Record<string, string> = {};
  const investigationId = sanitizeText(input.investigationId, 40);
  const itemId = sanitizeText(input.itemId, 64);
  const decision = input.decision;
  const reviewer = sanitizeText(input.reviewer, 100);
  const reason = sanitizeText(input.reason, 400);
  const supportingEvidence = sanitizeText(input.supportingEvidence, 200);

  if (!investigationId) {
    errors.investigationId = 'Investigation ID is required.';
  }
  if (!itemId) {
    errors.itemId = 'Select a work record or batch item.';
  }
  if (!decision || !VALID_REVIEW_STATUSES.has(decision)) {
    errors.decision = 'Select a valid human review classification.';
  }
  if (reviewer.length < 2) {
    errors.reviewer = 'Reviewer name or identity is required for audit attribution.';
  }
  if (reason.length < 5) {
    errors.reason = 'Document the engineering reason for this disposition (min 5 chars).';
  }
  if (supportingEvidence.length < 3) {
    errors.supportingEvidence =
      'Reference supporting evidence (e.g. CMM report, certificate, or physical hold tag).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data:
      Object.keys(errors).length === 0
        ? {
            investigationId,
            itemId,
            decision: decision!,
            reviewer,
            reason,
            supportingEvidence,
          }
        : undefined,
  };
}

export function validateCreateJiraIssueInput(
  input: Partial<CreateJiraIssueInput>
): ValidationResult<CreateJiraIssueInput> {
  const errors: Record<string, string> = {};
  const investigationId = sanitizeText(input.investigationId, 40);
  const projectKey = sanitizeText(input.projectKey, 20).toUpperCase();
  const summary = sanitizeText(input.summary, 220);
  const issueType = sanitizeText(input.issueType, 40) || 'Task';
  const selectedItemIds = Array.isArray(input.selectedItemIds)
    ? input.selectedItemIds.map((id) => sanitizeText(id, 64)).filter(Boolean)
    : [];

  if (!investigationId) {
    errors.investigationId = 'Select an active investigation.';
  }
  if (!projectKey || !PROJECT_KEY_RE.test(projectKey)) {
    errors.projectKey = 'Specify a valid Jira project key (e.g. QA or MFG).';
  }
  if (summary.length < 6) {
    errors.summary = 'Issue summary must be at least 6 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data:
      Object.keys(errors).length === 0
        ? {
            investigationId,
            projectKey,
            summary,
            issueType,
            selectedItemIds,
          }
        : undefined,
  };
}
