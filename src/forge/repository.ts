import {
  applyHumanReviewDecision,
  computeOverviewMetrics,
  reconstructHistoricalImpact,
} from '../domain/reconstructionEngine';
import { createInitialDemoSeed } from '../domain/seedData';
import type {
  CalibrationFailureEvent,
  CreateCalibrationFailureInput,
  CreateUsageRecordInput,
  EquipmentRecord,
  EvidenceArtifact,
  InvestigationRecord,
  JiraIssueLink,
  RegisterEquipmentInput,
  RuntimeContextInfo,
  SubmitReviewDecisionInput,
  UsageRecord,
  WorkspaceState,
} from '../domain/types';
import {
  validateCalibrationEventInput,
  validateEquipmentInput,
  validateReviewDecisionInput,
  validateUsageRecordInput,
} from '../domain/validators';

export interface KeyValueDriver {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
}

interface PersistedTenantData {
  equipment: EquipmentRecord[];
  usageRecords: UsageRecord[];
  calibrationEvents: CalibrationFailureEvent[];
  investigations: InvestigationRecord[];
  evidenceArtifacts: EvidenceArtifact[];
  jiraLinks: JiraIssueLink[];
  demoDatasetLoaded: boolean;
}

function tenantKey(cloudId: string, suffix: string): string {
  const safeCloud = cloudId.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
  return `tenant:${safeCloud}:${suffix}`;
}

export class RetraceRepository {
  private readonly kv: KeyValueDriver;
  private readonly cloudId: string;

  constructor(kv: KeyValueDriver, cloudId: string) {
    this.kv = kv;
    this.cloudId = cloudId;
  }

  private get storageKey(): string {
    return tenantKey(this.cloudId, 'workspace_v1');
  }

  private async ensureInitialized(): Promise<PersistedTenantData> {
    const existing = await this.kv.get<PersistedTenantData>(this.storageKey);
    if (existing && Array.isArray(existing.equipment)) {
      return existing;
    }

    const seed = createInitialDemoSeed();
    const initial: PersistedTenantData = {
      ...seed,
      demoDatasetLoaded: true,
    };
    await this.kv.set(this.storageKey, initial);
    return initial;
  }

  private async save(data: PersistedTenantData): Promise<void> {
    await this.kv.set(this.storageKey, data);
  }

  async getWorkspaceState(runtime: Omit<RuntimeContextInfo, 'demoDatasetLoaded'>): Promise<WorkspaceState> {
    const data = await this.ensureInitialized();
    return {
      equipment: data.equipment,
      usageRecords: data.usageRecords,
      calibrationEvents: data.calibrationEvents,
      investigations: data.investigations,
      evidenceArtifacts: data.evidenceArtifacts,
      jiraLinks: data.jiraLinks,
      metrics: computeOverviewMetrics(data.equipment, data.investigations),
      runtime: {
        ...runtime,
        demoDatasetLoaded: data.demoDatasetLoaded,
      },
    };
  }

  async registerEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord> {
    const validation = validateEquipmentInput(input);
    if (!validation.valid || !validation.data) {
      throw new Error(Object.values(validation.errors)[0] || 'Invalid equipment details.');
    }
    const clean = validation.data;
    const data = await this.ensureInitialized();

    if (data.equipment.some((e) => e.equipmentId === clean.equipmentId)) {
      throw new Error(`Equipment ID ${clean.equipmentId} is already registered.`);
    }

    const now = new Date().toISOString();
    const created: EquipmentRecord = {
      ...clean,
      calibrationHistory: [
        {
          id: `ch-${Date.now()}`,
          date: clean.lastCalibrationDate,
          result: clean.calibrationStatus === 'outside_tolerance' ? 'out_of_tolerance' : 'pass',
          observedDeviation: clean.calibrationStatus === 'outside_tolerance' ? 'Flagged on entry' : 'Within tolerance',
          permittedTolerance: 'Per OEM specification',
          technician: 'Registered by operator',
          certificateRef: `${clean.equipmentId}_InitialRecord.pdf`,
          notes: 'Initial equipment registry entry.',
        },
      ],
      createdAt: now,
      updatedAt: now,
      isDemoData: false,
    };

    data.equipment = [created, ...data.equipment];
    await this.save(data);
    return created;
  }

  async updateEquipment(input: Partial<RegisterEquipmentInput>): Promise<EquipmentRecord> {
    const validation = validateEquipmentInput(input);
    if (!validation.valid || !validation.data) {
      throw new Error(Object.values(validation.errors)[0] || 'Invalid equipment update.');
    }
    const clean = validation.data;
    const data = await this.ensureInitialized();
    const idx = data.equipment.findIndex((e) => e.equipmentId === clean.equipmentId);
    if (idx === -1) {
      throw new Error(`Equipment ${clean.equipmentId} was not found.`);
    }

    const existing = data.equipment[idx];
    const updated: EquipmentRecord = {
      ...existing,
      ...clean,
      updatedAt: new Date().toISOString(),
    };
    data.equipment[idx] = updated;
    await this.save(data);
    return updated;
  }

  async recordUsage(input: Partial<CreateUsageRecordInput>): Promise<{
    usage: UsageRecord;
    duplicateDetected: boolean;
    missingEvidence: boolean;
  }> {
    const validation = validateUsageRecordInput(input);
    if (!validation.valid || !validation.data) {
      throw new Error(Object.values(validation.errors)[0] || 'Invalid usage record.');
    }
    const clean = validation.data;
    const data = await this.ensureInitialized();
    const equipmentExists = data.equipment.some((e) => e.equipmentId === clean.equipmentId);
    if (!equipmentExists) {
      throw new Error(`Equipment ${clean.equipmentId} does not exist in registry.`);
    }

    const generatedId =
      clean.usageId ||
      `USG-${String(data.usageRecords.length + 201).padStart(3, '0')}`;

    const duplicateDetected = data.usageRecords.some(
      (u) =>
        u.usageId === generatedId ||
        (u.equipmentId === clean.equipmentId &&
          u.recordType === clean.recordType &&
          (u.workOrderId || '') === (clean.workOrderId || '') &&
          (u.batchId || '') === (clean.batchId || '') &&
          u.usedAt.slice(0, 10) === clean.usedAt.slice(0, 10))
    );

    const missingEvidence =
      !clean.sourceReference.trim() || clean.evidenceReferences.length === 0;

    const usage: UsageRecord = {
      usageId: generatedId,
      equipmentId: clean.equipmentId,
      jiraIssueKey: clean.jiraIssueKey,
      workOrderId: clean.workOrderId,
      batchId: clean.batchId,
      recordType: clean.recordType,
      usedAt: clean.usedAt,
      sourceReference: clean.sourceReference,
      evidenceReferences: clean.evidenceReferences,
      description: clean.description,
      operator: clean.operator || 'Shop Floor Operator',
      measurementValue: clean.measurementValue,
      unitCount: clean.unitCount || '1 record',
      isDemoData: false,
    };

    data.usageRecords = [...data.usageRecords, usage];
    await this.save(data);

    return {
      usage,
      duplicateDetected,
      missingEvidence,
    };
  }

  async createCalibrationFailureEvent(
    input: Partial<CreateCalibrationFailureInput>,
    actorName: string
  ): Promise<{
    event: CalibrationFailureEvent;
    investigation: InvestigationRecord;
  }> {
    const validation = validateCalibrationEventInput(input);
    if (!validation.valid || !validation.data) {
      throw new Error(
        Object.values(validation.errors)[0] || 'Invalid calibration failure event.'
      );
    }
    const clean = validation.data;
    const data = await this.ensureInitialized();
    const eqIndex = data.equipment.findIndex((e) => e.equipmentId === clean.equipmentId);
    if (eqIndex === -1) {
      throw new Error(`Equipment ${clean.equipmentId} was not found.`);
    }

    const eq = data.equipment[eqIndex];
    const now = new Date().toISOString();
    const maxEventNumber = data.calibrationEvents.reduce((max, evt) => {
      const m = evt.eventId.match(/-(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, data.calibrationEvents.length);
    const eventNumber = maxEventNumber + 1;
    const eventId = `EVT-${clean.equipmentId.replace(/[^A-Z0-9]/g, '')}-${String(eventNumber).padStart(2, '0')}`;
    const maxInvNumber = data.investigations.reduce((max, inv) => {
      const m = inv.investigationId.match(/^INV-(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 44);
    const investigationNumber = Math.max(45, maxInvNumber + 1);
    const investigationId = `INV-${String(investigationNumber).padStart(3, '0')}`;

    const event: CalibrationFailureEvent = {
      eventId,
      equipmentId: eq.equipmentId,
      equipmentName: eq.name,
      location: eq.location,
      discoveryDate: clean.discoveryDate,
      affectedPeriodStart: clean.affectedPeriodStart,
      measuredDeviation: clean.measuredDeviation,
      permittedDeviation: clean.permittedDeviation,
      certificateRef: clean.certificateRef,
      inspectionDocRef: clean.inspectionDocRef,
      additionalRefs: clean.additionalRefs ?? [],
      description: clean.description,
      createdBy: clean.createdBy || actorName,
      createdAt: now,
      isDemoData: false,
    };

    // Update equipment calibration status and append calibration history entry
    const updatedEquipment: EquipmentRecord = {
      ...eq,
      calibrationStatus: 'outside_tolerance',
      lastCalibrationDate: clean.discoveryDate,
      updatedAt: now,
      calibrationHistory: [
        {
          id: `ch-${eventId}`,
          date: clean.discoveryDate,
          result: 'out_of_tolerance',
          observedDeviation: clean.measuredDeviation,
          permittedTolerance: clean.permittedDeviation,
          technician: event.createdBy,
          certificateRef: clean.certificateRef,
          notes: clean.description,
        },
        ...eq.calibrationHistory,
      ],
    };
    data.equipment[eqIndex] = updatedEquipment;

    // Register failure certificate as an evidence artifact
    const certArtifact: EvidenceArtifact = {
      evidenceId: `EV-${Date.now().toString().slice(-4)}`,
      equipmentId: eq.equipmentId,
      investigationId,
      title: `Calibration Failure Certificate (${clean.discoveryDate})`,
      fileName: clean.certificateRef,
      role: 'Failure discovery',
      size: 'Recorded reference',
      uploadedAt: now.slice(0, 16).replace('T', ' ') + ' UTC',
      sourceSystem: 'Calibration Event Log',
      verified: true,
      isDemoData: false,
    };
    data.evidenceArtifacts = [certArtifact, ...data.evidenceArtifacts];

    const investigation = reconstructHistoricalImpact({
      investigationId,
      event,
      equipment: updatedEquipment,
      usageRecords: data.usageRecords,
      evidenceArtifacts: data.evidenceArtifacts,
    });

    data.calibrationEvents = [event, ...data.calibrationEvents];
    data.investigations = [investigation, ...data.investigations];
    await this.save(data);

    return { event, investigation };
  }

  async submitReviewDecision(
    input: Partial<SubmitReviewDecisionInput>
  ): Promise<InvestigationRecord> {
    const validation = validateReviewDecisionInput(input);
    if (!validation.valid || !validation.data) {
      throw new Error(Object.values(validation.errors)[0] || 'Invalid review decision.');
    }
    const clean = validation.data;
    const data = await this.ensureInitialized();

    const invIdx = data.investigations.findIndex(
      (i) => i.investigationId === clean.investigationId
    );
    if (invIdx === -1) {
      throw new Error(`Investigation ${clean.investigationId} was not found.`);
    }

    const updated = applyHumanReviewDecision(data.investigations[invIdx], {
      itemId: clean.itemId,
      decision: clean.decision,
      reviewer: clean.reviewer,
      reason: clean.reason,
      supportingEvidence: clean.supportingEvidence,
    });

    data.investigations[invIdx] = updated;
    await this.save(data);
    return updated;
  }

  async recordJiraLink(link: JiraIssueLink): Promise<void> {
    const data = await this.ensureInitialized();
    const deduped = data.jiraLinks.filter(
      (l) => !(l.key === link.key && l.investigationId === link.investigationId && l.recordCode === link.recordCode)
    );
    data.jiraLinks = [link, ...deduped];

    // Also attach Jira key to matching investigation item if recordCode matches
    data.investigations = data.investigations.map((inv) => {
      if (inv.investigationId !== link.investigationId) return inv;
      const updatedItems = inv.items.map((item) =>
        link.recordCode && item.code === link.recordCode
          ? { ...item, jiraIssueKey: link.key }
          : item
      );
      const updatedNodes = inv.graphNodes.map((node) =>
        link.recordCode && node.code === link.recordCode
          ? { ...node, jiraKey: link.key }
          : node
      );
      const linkedJiraKeys = Array.from(new Set([...inv.linkedJiraKeys, link.key]));
      return {
        ...inv,
        items: updatedItems,
        graphNodes: updatedNodes,
        linkedJiraKeys,
        updatedAt: new Date().toISOString(),
      };
    });

    await this.save(data);
  }

  async resetDemoData(): Promise<PersistedTenantData> {
    const existing = await this.kv.get<PersistedTenantData>(this.storageKey);
    const seed = createInitialDemoSeed();

    if (!existing || !Array.isArray(existing.equipment)) {
      const fresh: PersistedTenantData = {
        ...seed,
        demoDatasetLoaded: true,
      };
      await this.save(fresh);
      return fresh;
    }

    const demoEqIds = new Set(seed.equipment.map((e) => e.equipmentId));
    const demoUsageIds = new Set(seed.usageRecords.map((u) => u.usageId));
    const demoEventIds = new Set(seed.calibrationEvents.map((e) => e.eventId));
    const demoInvIds = new Set(seed.investigations.map((i) => i.investigationId));
    const demoEvIds = new Set(seed.evidenceArtifacts.map((a) => a.evidenceId));

    const userEquipment = existing.equipment.filter(
      (e) => e.isDemoData !== true && !demoEqIds.has(e.equipmentId)
    );
    const userUsage = existing.usageRecords.filter(
      (u) => u.isDemoData !== true && !demoUsageIds.has(u.usageId)
    );
    const userEvents = existing.calibrationEvents.filter(
      (e) => e.isDemoData !== true && !demoEventIds.has(e.eventId)
    );
    const userInvestigations = existing.investigations.filter(
      (i) => i.isDemoData !== true && !demoInvIds.has(i.investigationId)
    );
    const userEvidence = existing.evidenceArtifacts.filter(
      (a) => a.isDemoData !== true && !demoEvIds.has(a.evidenceId)
    );
    const userJiraLinks = existing.jiraLinks.filter(
      (l) => l.isDemoData !== true
    );

    const merged: PersistedTenantData = {
      equipment: [...userEquipment, ...seed.equipment],
      usageRecords: [...userUsage, ...seed.usageRecords],
      calibrationEvents: [...userEvents, ...seed.calibrationEvents],
      investigations: [...userInvestigations, ...seed.investigations],
      evidenceArtifacts: [...userEvidence, ...seed.evidenceArtifacts],
      jiraLinks: [...userJiraLinks, ...seed.jiraLinks],
      demoDatasetLoaded: true,
    };

    await this.save(merged);
    return merged;
  }
}
