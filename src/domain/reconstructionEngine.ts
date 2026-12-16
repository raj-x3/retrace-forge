import type {
  CalibrationFailureEvent,
  CalibrationStatus,
  EquipmentRecord,
  EvidenceArtifact,
  InvestigationGraphEdgeSpec,
  InvestigationGraphNodeSpec,
  InvestigationItem,
  InvestigationRecord,
  InvestigationStatus,
  InvestigationTimelineEvent,
  OverviewMetrics,
  ReviewHistoryEntry,
  ReviewStatus,
  UsageRecord,
} from './types';

export const CALIBRATION_STATUS_META: Record<
  CalibrationStatus,
  { label: string; glyph: string; textClass: string; hex: string }
> = {
  verified: {
    label: 'Verified active',
    glyph: '●',
    textClass: 'text-[#347253]',
    hex: '#347253',
  },
  due_soon: {
    label: 'Calibration due soon',
    glyph: '○',
    textClass: 'text-[#A96C20]',
    hex: '#A96C20',
  },
  outside_tolerance: {
    label: 'Outside tolerance',
    glyph: '▲',
    textClass: 'text-[#B83C35]',
    hex: '#B83C35',
  },
  locked_out: {
    label: 'Locked out',
    glyph: '■',
    textClass: 'text-[#B83C35]',
    hex: '#B83C35',
  },
};

export const REVIEW_STATUS_META: Record<
  ReviewStatus,
  { label: string; glyph: string; textClass: string; hex: string }
> = {
  pending_review: {
    label: 'Pending review',
    glyph: '○',
    textClass: 'text-[#A96C20]',
    hex: '#A96C20',
  },
  under_review: {
    label: 'Under investigation',
    glyph: '▲',
    textClass: 'text-[#A96C20]',
    hex: '#A96C20',
  },
  quarantined: {
    label: 'Quarantined',
    glyph: '■',
    textClass: 'text-[#B83C35]',
    hex: '#B83C35',
  },
  cleared: {
    label: 'Verified and cleared',
    glyph: '●',
    textClass: 'text-[#347253]',
    hex: '#347253',
  },
  retest_required: {
    label: 'Requires retesting',
    glyph: '◇',
    textClass: 'text-[#315B72]',
    hex: '#315B72',
  },
};

export const INVESTIGATION_STATUS_META: Record<
  InvestigationStatus,
  { label: string; glyph: string; textClass: string }
> = {
  open: { label: 'Open', glyph: '○', textClass: 'text-[#A96C20]' },
  in_review: { label: 'Human review active', glyph: '▲', textClass: 'text-[#A96C20]' },
  containment_active: { label: 'Containment active', glyph: '■', textClass: 'text-[#B83C35]' },
  closed: { label: 'Closed', glyph: '●', textClass: 'text-[#347253]' },
};

function parseStartEpoch(dateStr: string): number {
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return Date.parse(`${clean}T00:00:00.000Z`);
  }
  return Date.parse(clean);
}

function parseEndEpoch(dateStr: string): number {
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return Date.parse(`${clean}T23:59:59.999Z`);
  }
  return Date.parse(clean);
}

function formatUtcTimestamp(iso: string): string {
  const clean = iso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return `${clean} 00:00 UTC`;
  }
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return clean;
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min} UTC`;
}

function extractDateOnly(iso: string): string {
  const match = iso.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : iso.slice(0, 10);
}

function categoryLabelForUsage(type: UsageRecord['recordType']): string {
  switch (type) {
    case 'work_order':
      return 'Work Order';
    case 'batch':
      return 'Production Batch';
    case 'test_record':
      return 'Test Record';
  }
}

function primaryCodeForUsage(usage: UsageRecord): string {
  if (usage.recordType === 'batch' && usage.batchId) return usage.batchId;
  if (usage.recordType === 'work_order' && usage.workOrderId) return usage.workOrderId;
  return usage.workOrderId || usage.batchId || usage.usageId;
}

export interface ReconstructImpactParams {
  investigationId: string;
  event: CalibrationFailureEvent;
  equipment: EquipmentRecord;
  usageRecords: UsageRecord[];
  evidenceArtifacts: EvidenceArtifact[];
  existingItemsByUsageId?: Record<
    string,
    {
      status: ReviewStatus;
      reviewHistory: ReviewHistoryEntry[];
      titleOverride?: string;
    }
  >;
  decisionHistory?: ReviewHistoryEntry[];
}

/**
 * Pure deterministic Historical Impact Reconstruction Engine.
 * Never fabricates relationships or invents missing evidence:
 * - Strictly isolates by equipmentId
 * - Strictly matches usage timestamps within [affectedPeriodStart, discoveryDate]
 * - Explicitly flags duplicate usage IDs/workOrder+timestamp collisions
 * - Explicitly flags incomplete or missing source/evidence references
 */
export function reconstructHistoricalImpact(
  params: ReconstructImpactParams
): InvestigationRecord {
  const {
    investigationId,
    event,
    equipment,
    usageRecords,
    evidenceArtifacts,
    existingItemsByUsageId = {},
    decisionHistory = [],
  } = params;

  const startEpoch = parseStartEpoch(event.affectedPeriodStart);
  const endEpoch = parseEndEpoch(event.discoveryDate);

  if (!Number.isFinite(startEpoch) || !Number.isFinite(endEpoch)) {
    throw new Error('Invalid affected period start or discovery date.');
  }
  if (startEpoch > endEpoch) {
    throw new Error('Affected period start date cannot be after discovery date.');
  }

  // Step 1 & 2: Strictly isolate usage records belonging to this exact equipmentId
  const equipmentScopedUsage = usageRecords.filter(
    (u) => u.equipmentId.toUpperCase() === event.equipmentId.toUpperCase()
  );

  // Step 3: Deterministically match usage records inside [affectedPeriodStart, discoveryDate]
  const matchedUsage = equipmentScopedUsage
    .filter((u) => {
      const usedEpoch = Date.parse(
        /^\d{4}-\d{2}-\d{2}$/.test(u.usedAt.trim())
          ? `${u.usedAt.trim()}T12:00:00.000Z`
          : u.usedAt
      );
      if (!Number.isFinite(usedEpoch)) return false;
      return usedEpoch >= startEpoch && usedEpoch <= endEpoch;
    })
    .sort((a, b) => a.usedAt.localeCompare(b.usedAt));

  // Step 4: Detect duplicate usage records and incomplete/missing evidence
  const seenUsageIds = new Set<string>();
  const seenCompositeKeys = new Map<string, string>();
  const duplicateUsageIds: string[] = [];
  const incompleteItemIds: string[] = [];

  const items: InvestigationItem[] = matchedUsage.map((usage) => {
    const itemId = `item-${usage.usageId.toLowerCase()}`;
    const compositeKey = `${usage.equipmentId}|${usage.recordType}|${usage.workOrderId ?? ''}|${usage.batchId ?? ''}|${extractDateOnly(usage.usedAt)}`;

    let duplicateWarning: string | undefined;
    if (seenUsageIds.has(usage.usageId)) {
      duplicateWarning = `Duplicate usage ID detected (${usage.usageId}).`;
      duplicateUsageIds.push(usage.usageId);
    } else if (seenCompositeKeys.has(compositeKey)) {
      duplicateWarning = `Potential duplicate event of ${seenCompositeKeys.get(compositeKey)} on ${extractDateOnly(usage.usedAt)}.`;
      duplicateUsageIds.push(usage.usageId);
    }
    seenUsageIds.add(usage.usageId);
    if (!seenCompositeKeys.has(compositeKey)) {
      seenCompositeKeys.set(compositeKey, usage.usageId);
    }

    const missingEvidenceFlags: string[] = [];
    if (!usage.sourceReference || !usage.sourceReference.trim()) {
      missingEvidenceFlags.push('Missing primary source reference file/log');
    }
    if (!usage.evidenceReferences || usage.evidenceReferences.length === 0) {
      missingEvidenceFlags.push('No supporting evidence artifact attached');
    }
    if (!usage.jiraIssueKey) {
      missingEvidenceFlags.push('No linked Jira issue reference');
    }

    const incompleteData =
      !usage.sourceReference?.trim() || usage.evidenceReferences.length === 0;
    if (incompleteData) {
      incompleteItemIds.push(itemId);
    }

    const existing = existingItemsByUsageId[usage.usageId];
    const defaultTitle =
      existing?.titleOverride ||
      (usage.description.length > 52
        ? `${usage.description.slice(0, 49)}...`
        : usage.description);

    const status: ReviewStatus = existing?.status ?? 'pending_review';
    const reviewHistory: ReviewHistoryEntry[] = existing?.reviewHistory?.length
      ? existing.reviewHistory
      : [
          {
            id: `rh-init-${usage.usageId}`,
            timestamp: formatUtcTimestamp(event.createdAt),
            reviewer: 'ReTRACE Deterministic Engine',
            decision: 'pending_review',
            reason: `Matched inside affected window ${event.affectedPeriodStart} to ${event.discoveryDate} for ${event.equipmentId}`,
            supportingEvidence: usage.sourceReference || 'Source reference missing',
            action: incompleteData
              ? 'Flagged for human review (incomplete source evidence)'
              : 'Matched to affected period; awaiting human review',
          },
        ];

    return {
      itemId,
      usageId: usage.usageId,
      code: primaryCodeForUsage(usage),
      title: defaultTitle,
      recordType: usage.recordType,
      category: usage.recordType,
      categoryLabel: categoryLabelForUsage(usage.recordType),
      equipmentId: equipment.equipmentId,
      equipmentDisplay: equipment.equipmentId,
      usedAt: usage.usedAt,
      date: extractDateOnly(usage.usedAt),
      workOrderId: usage.workOrderId,
      batchId: usage.batchId,
      jiraIssueKey: usage.jiraIssueKey,
      sourceReference: usage.sourceReference || 'Missing source reference',
      evidenceReferences: usage.evidenceReferences,
      measurementDelta: usage.measurementValue,
      affectedCount: usage.unitCount || '1 record',
      operator: usage.operator || 'Unassigned operator',
      summary: usage.description,
      status,
      incompleteData,
      missingEvidenceFlags,
      duplicateWarning,
      reviewHistory,
    };
  });

  // Step 5: Construct deterministic directed lineage graph (non-overlapping layout)
  // For readability in large investigations (e.g., 27 records), display primary representative tier nodes
  // + aggregated overflow node if > 6 work orders so the canvas never turns unreadable, while ALL 27 items
  // remain fully inspectable in Investigation Records & selectable!
  const rootNodeId = `eq-${equipment.equipmentId.toLowerCase()}`;
  const evidenceNodeId = `ev-${event.eventId.toLowerCase()}`;
  const decisionNodeId = `dec-${investigationId.toLowerCase()}`;

  const workOrderItems = items.filter((i) => i.recordType === 'work_order');
  const batchItems = items.filter((i) => i.recordType === 'batch');
  const testItems = items.filter((i) => i.recordType === 'test_record');

  // Prioritize key distinct records or first few chronologically to keep visual graph crisp
  const pickRepresentative = (list: InvestigationItem[], limit: number) => {
    if (list.length <= limit) return list;
    const priorityStatuses: ReviewStatus[] = [
      'quarantined',
      'retest_required',
      'pending_review',
      'under_review',
      'cleared',
    ];
    const picked: InvestigationItem[] = [];
    const pickedIds = new Set<string>();
    for (const status of priorityStatuses) {
      const match = list.find((i) => i.status === status && !pickedIds.has(i.itemId));
      if (match && picked.length < limit) {
        picked.push(match);
        pickedIds.add(match.itemId);
      }
    }
    for (const item of list) {
      if (picked.length >= limit) break;
      if (!pickedIds.has(item.itemId)) {
        picked.push(item);
        pickedIds.add(item.itemId);
      }
    }
    return picked.sort((a, b) => a.usedAt.localeCompare(b.usedAt));
  };

  const displayedWorkOrders = pickRepresentative(workOrderItems, 3);
  const displayedBatches = pickRepresentative(batchItems, 2);
  const displayedTests = pickRepresentative(testItems, 2);

  const eqStatus: ReviewStatus = items.some((i) => i.status === 'quarantined')
    ? 'under_review'
    : items.every((i) => i.status === 'cleared') && items.length > 0
      ? 'cleared'
      : 'under_review';

  const graphNodes: InvestigationGraphNodeSpec[] = [
    {
      id: rootNodeId,
      code: equipment.equipmentId,
      title: equipment.name,
      category: 'equipment',
      categoryLabel: 'Equipment',
      equipment: `${equipment.equipmentId} · S/N ${equipment.serialNumber}`,
      date: event.discoveryDate,
      timestamp: formatUtcTimestamp(event.discoveryDate),
      status: eqStatus,
      measurementDelta: `${event.measuredDeviation} (Limit ${event.permittedDeviation})`,
      sourceFile: event.certificateRef,
      summary: event.description,
      affectedCount: `${items.length} matched record${items.length === 1 ? '' : 's'}`,
      operator: event.createdBy,
      incompleteData: false,
      missingEvidenceFlags: [],
      reviewHistory: [
        {
          id: `rh-eq-${event.eventId}`,
          timestamp: formatUtcTimestamp(event.createdAt),
          reviewer: event.createdBy,
          decision: 'under_review',
          reason: `Out-of-tolerance event recorded (${event.measuredDeviation})`,
          supportingEvidence: event.certificateRef,
          action: `Initiated ${investigationId} across ${event.affectedPeriodStart} – ${event.discoveryDate}`,
        },
      ],
      position: { x: 20, y: 245 },
      enterOrder: 1,
    },
  ];

  const graphEdges: InvestigationGraphEdgeSpec[] = [];

  const toNodeSpec = (
    item: InvestigationItem,
    x: number,
    y: number,
    enterOrder: number
  ): InvestigationGraphNodeSpec => ({
    id: item.itemId,
    code: item.code,
    title: item.title,
    category: item.category,
    categoryLabel: item.categoryLabel,
    equipment: item.equipmentDisplay,
    date: item.date,
    timestamp: formatUtcTimestamp(item.usedAt),
    status: item.status,
    jiraKey: item.jiraIssueKey,
    measurementDelta: item.measurementDelta,
    sourceFile: item.sourceReference,
    summary: item.summary,
    affectedCount: item.affectedCount,
    operator: item.operator,
    incompleteData: item.incompleteData,
    missingEvidenceFlags: item.missingEvidenceFlags,
    duplicateWarning: item.duplicateWarning,
    reviewHistory: item.reviewHistory,
    position: { x, y },
    enterOrder,
    linkedItemId: item.itemId,
  });

  // Tier 2: Work Orders (x = 360)
  const woStartY = displayedWorkOrders.length <= 1 ? 185 : 30;
  displayedWorkOrders.forEach((item, idx) => {
    const y = woStartY + idx * 170;
    graphNodes.push(toNodeSpec(item, 360, y, 2));
    graphEdges.push({
      id: `e-${rootNodeId}-${item.itemId}`,
      source: rootNodeId,
      target: item.itemId,
      label: `Used ${item.date}`,
      enterOrder: 2,
    });
  });

  // Tier 3: Production Batches (x = 700, upper half)
  displayedBatches.forEach((item, idx) => {
    const y = 30 + idx * 170;
    graphNodes.push(toNodeSpec(item, 700, y, 3));
    const matchingWo = displayedWorkOrders.find(
      (wo) => wo.workOrderId && wo.workOrderId === item.workOrderId
    );
    const parentId = matchingWo ? matchingWo.itemId : rootNodeId;
    graphEdges.push({
      id: `e-${parentId}-${item.itemId}`,
      source: parentId,
      target: item.itemId,
      label: matchingWo ? 'Produces batch' : `Used ${item.date}`,
      enterOrder: 3,
    });
  });

  // Tier 4: Test Records (x = 700, lower half)
  const testBaseY = Math.max(240, 30 + displayedBatches.length * 170 + 20);
  displayedTests.forEach((item, idx) => {
    const y = testBaseY + idx * 170;
    graphNodes.push(toNodeSpec(item, 700, y, 4));
    const matchingWo = displayedWorkOrders.find(
      (wo) => wo.workOrderId && wo.workOrderId === item.workOrderId
    );
    const parentId = matchingWo ? matchingWo.itemId : rootNodeId;
    graphEdges.push({
      id: `e-${parentId}-${item.itemId}`,
      source: parentId,
      target: item.itemId,
      label: matchingWo ? 'Test export' : `Tested ${item.date}`,
      enterOrder: 4,
    });
  });

  // Evidence node (always grounded on calibration failure certificate)
  const scopedArtifacts = evidenceArtifacts.filter(
    (a) => a.equipmentId.toUpperCase() === equipment.equipmentId.toUpperCase()
  );
  graphNodes.push({
    id: evidenceNodeId,
    code: event.eventId,
    title: 'Calibration Failure Evidence',
    category: 'evidence',
    categoryLabel: 'Evidence Document',
    equipment: equipment.equipmentId,
    date: event.discoveryDate,
    timestamp: formatUtcTimestamp(event.discoveryDate),
    status: 'under_review',
    measurementDelta: event.measuredDeviation,
    sourceFile: event.certificateRef,
    summary: `Root calibration failure artifact (${event.certificateRef}). ${scopedArtifacts.length} equipment evidence artifact(s) registered.`,
    affectedCount: `${scopedArtifacts.length} evidence artifact(s)`,
    operator: event.createdBy,
    incompleteData: false,
    missingEvidenceFlags: [],
    reviewHistory: [
      {
        id: `rh-ev-${event.eventId}`,
        timestamp: formatUtcTimestamp(event.createdAt),
        reviewer: event.createdBy,
        decision: 'under_review',
        reason: 'Published as-found calibration failure record',
        supportingEvidence: event.certificateRef,
        action: `Attached ${event.certificateRef}`,
      },
    ],
    position: { x: 360, y: 545 },
    enterOrder: 5,
  });

  graphEdges.push({
    id: `e-${rootNodeId}-${evidenceNodeId}`,
    source: rootNodeId,
    target: evidenceNodeId,
    label: 'As-found audit',
    enterOrder: 5,
  });

  // Decision Summary node
  const clearedCount = items.filter((i) => i.status === 'cleared').length;
  const quarantinedCount = items.filter((i) => i.status === 'quarantined').length;
  const openCount = items.length - clearedCount;

  const decisionStatus: ReviewStatus =
    items.length > 0 && clearedCount === items.length
      ? 'cleared'
      : quarantinedCount > 0
        ? 'under_review'
        : 'pending_review';

  graphNodes.push({
    id: decisionNodeId,
    code: investigationId,
    title: 'Human Disposition Scope',
    category: 'decision',
    categoryLabel: 'Human Review',
    equipment: `${equipment.equipmentId} Scope`,
    date: event.discoveryDate,
    timestamp: formatUtcTimestamp(event.createdAt),
    status: decisionStatus,
    jiraKey: items.find((i) => i.jiraIssueKey)?.jiraIssueKey,
    sourceFile: event.inspectionDocRef || event.certificateRef,
    summary:
      items.length === 0
        ? `No usage records matched for ${equipment.equipmentId} within ${event.affectedPeriodStart} – ${event.discoveryDate}.`
        : `${clearedCount} cleared · ${quarantinedCount} quarantined · ${openCount} open across ${items.length} matched records.`,
    affectedCount: `${clearedCount} cleared · ${openCount} open`,
    operator: 'Quality & MRB Reviewers',
    incompleteData: incompleteItemIds.length > 0,
    missingEvidenceFlags:
      incompleteItemIds.length > 0
        ? [`${incompleteItemIds.length} record(s) have missing source/evidence references`]
        : [],
    reviewHistory:
      decisionHistory.length > 0
        ? decisionHistory
        : [
            {
              id: `rh-dec-${investigationId}`,
              timestamp: formatUtcTimestamp(event.createdAt),
              reviewer: event.createdBy,
              decision: 'under_review',
              reason: 'Opened human disposition review',
              supportingEvidence: event.certificateRef,
              action: `Reconstructed ${items.length} affected record(s)`,
            },
          ],
    position: { x: 1030, y: 245 },
    enterOrder: 5,
  });

  // Connect leaf displayed nodes to Decision node
  const leafIds = new Set<string>();
  displayedBatches.forEach((b) => leafIds.add(b.itemId));
  displayedTests.forEach((t) => leafIds.add(t.itemId));
  if (leafIds.size === 0) {
    displayedWorkOrders.forEach((w) => leafIds.add(w.itemId));
  }
  leafIds.forEach((leafId) => {
    graphEdges.push({
      id: `e-${leafId}-${decisionNodeId}`,
      source: leafId,
      target: decisionNodeId,
      label: 'Review scope',
      enterOrder: 5,
    });
  });

  graphEdges.push({
    id: `e-${evidenceNodeId}-${decisionNodeId}`,
    source: evidenceNodeId,
    target: decisionNodeId,
    label: 'Supports review',
    enterOrder: 5,
  });

  // Build deterministic chronological timeline
  const timeline: InvestigationTimelineEvent[] = [
    {
      id: `tl-start-${investigationId}`,
      date: event.affectedPeriodStart,
      time: '00:00 UTC',
      title: 'Affected-Period Window Boundary',
      detail: `Reconstruction window starts on ${event.affectedPeriodStart} for ${equipment.equipmentId} (${equipment.name}).`,
      reference: event.inspectionDocRef || equipment.calibrationHistory[0]?.certificateRef || event.certificateRef,
      tone: 'boundary',
    },
    ...items.slice(0, 6).map((item, idx): InvestigationTimelineEvent => ({
      id: `tl-item-${idx}-${item.usageId}`,
      date: item.date,
      time: formatUtcTimestamp(item.usedAt).split(' ').slice(1).join(' '),
      title: `${item.code} · ${item.categoryLabel}`,
      detail: item.incompleteData
        ? `${item.summary} [Warning: incomplete source evidence flagged]`
        : item.summary,
      reference: item.sourceReference,
      tone: item.status === 'cleared' ? 'nominal' : 'exposure',
      linkedJira: item.jiraIssueKey,
    })),
    {
      id: `tl-disc-${investigationId}`,
      date: event.discoveryDate,
      time: 'Audit',
      title: `Out-of-Tolerance Condition Discovered (${event.measuredDeviation})`,
      detail: `${event.description} ReTRACE matched ${items.length} historical record(s).`,
      reference: event.certificateRef,
      tone: 'discovery',
      linkedJira: items.find((i) => i.jiraIssueKey)?.jiraIssueKey,
    },
  ];

  const linkedJiraKeys = Array.from(
    new Set(items.map((i) => i.jiraIssueKey).filter((k): k is string => Boolean(k)))
  );

  const investigationStatus: InvestigationStatus =
    items.length > 0 && items.every((i) => i.status === 'cleared')
      ? 'closed'
      : items.some((i) => i.status === 'quarantined')
        ? 'containment_active'
        : items.some((i) => i.status === 'under_review' || i.status === 'retest_required')
          ? 'in_review'
          : 'open';

  return {
    investigationId,
    title: `${equipment.equipmentId} — Historical Calibration Impact`,
    eventId: event.eventId,
    equipmentId: equipment.equipmentId,
    status: investigationStatus,
    matchingCriteria: {
      equipmentId: equipment.equipmentId,
      affectedPeriodStart: event.affectedPeriodStart,
      discoveryDate: event.discoveryDate,
      inclusiveBounds: true,
      totalEquipmentUsageRecords: equipmentScopedUsage.length,
      matchedRecordCount: items.length,
      duplicateCount: duplicateUsageIds.length,
      incompleteEvidenceCount: incompleteItemIds.length,
    },
    items,
    graphNodes,
    graphEdges,
    timeline,
    linkedJiraKeys,
    duplicateUsageIds,
    incompleteItemIds,
    createdAt: event.createdAt,
    updatedAt: new Date().toISOString(),
    isDemoData: event.isDemoData,
  };
}

export function applyHumanReviewDecision(
  investigation: InvestigationRecord,
  params: {
    itemId: string;
    decision: ReviewStatus;
    reviewer: string;
    reason: string;
    supportingEvidence: string;
    timestamp?: string;
  }
): InvestigationRecord {
  const ts = params.timestamp ?? formatUtcTimestamp(new Date().toISOString());
  const label = REVIEW_STATUS_META[params.decision].label;
  const entry: ReviewHistoryEntry = {
    id: `rh-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: ts,
    reviewer: params.reviewer,
    decision: params.decision,
    reason: params.reason,
    supportingEvidence: params.supportingEvidence,
    action: `Dispositioned as ${label}`,
  };

  let found = false;
  const updatedItems = investigation.items.map((item) => {
    if (item.itemId !== params.itemId) return item;
    found = true;
    return {
      ...item,
      status: params.decision,
      reviewHistory: [...item.reviewHistory, entry],
    };
  });

  if (!found) {
    throw new Error(`Investigation item "${params.itemId}" was not found.`);
  }

  const updatedNodes = investigation.graphNodes.map((node) => {
    if (node.id === params.itemId || node.linkedItemId === params.itemId) {
      return {
        ...node,
        status: params.decision,
        reviewHistory: [...node.reviewHistory, entry],
      };
    }
    return node;
  });

  const clearedCount = updatedItems.filter((i) => i.status === 'cleared').length;
  const quarantinedCount = updatedItems.filter((i) => i.status === 'quarantined').length;
  const openCount = updatedItems.length - clearedCount;

  const finalNodes = updatedNodes.map((node) => {
    if (node.category !== 'decision') return node;
    return {
      ...node,
      affectedCount: `${clearedCount} cleared · ${openCount} open`,
      status:
        clearedCount === updatedItems.length
          ? ('cleared' as ReviewStatus)
          : quarantinedCount > 0
            ? ('under_review' as ReviewStatus)
            : ('pending_review' as ReviewStatus),
      reviewHistory: [...node.reviewHistory, entry],
    };
  });

  const nextStatus: InvestigationStatus =
    updatedItems.length > 0 && clearedCount === updatedItems.length
      ? 'closed'
      : quarantinedCount > 0
        ? 'containment_active'
        : 'in_review';

  return {
    ...investigation,
    status: nextStatus,
    items: updatedItems,
    graphNodes: finalNodes,
    updatedAt: new Date().toISOString(),
  };
}

export function computeOverviewMetrics(
  equipment: EquipmentRecord[],
  investigations: InvestigationRecord[]
): OverviewMetrics {
  const activeCalibrationExceptions = equipment.filter(
    (e) => e.calibrationStatus === 'outside_tolerance' || e.calibrationStatus === 'locked_out'
  ).length;
  const openInvestigations = investigations.filter((inv) => inv.status !== 'closed').length;
  const recordsAwaitingReview = investigations.reduce(
    (acc, inv) =>
      acc +
      inv.items.filter(
        (item) =>
          item.status === 'pending_review' ||
          item.status === 'under_review' ||
          item.status === 'retest_required'
      ).length,
    0
  );

  return {
    registeredEquipment: equipment.length,
    activeCalibrationExceptions,
    openInvestigations,
    recordsAwaitingReview,
  };
}
