export type ReviewStatus = 'pending_review' | 'under_review' | 'quarantined' | 'cleared';

export type NodeCategory =
  | 'equipment'
  | 'work_order'
  | 'batch'
  | 'test_record'
  | 'evidence'
  | 'decision';

export interface StoryChapter {
  id: string;
  index: string;
  label: string;
  location: string;
  rangeStart: number;
  rangeEnd: number;
  targetProgress: number;
  title: string;
  subtitle: string;
  callout?: string;
  calloutTone?: 'neutral' | 'warning';
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'approach',
    index: '00',
    label: 'Overview',
    location: 'Metrology Facility 04 · North Entrance',
    rangeStart: 0.0,
    rangeEnd: 0.16,
    targetProgress: 0.01,
    title: 'When equipment fails, understand what it may have affected.',
    subtitle:
      'ReTRACE reconstructs historical equipment usage and connects potentially affected work records, giving quality teams the evidence needed to investigate with confidence.',
  },
  {
    id: 'laboratory',
    index: '01',
    label: 'Equipment History',
    location: 'Bay 01 · CMM-03 Coordinate Station',
    rangeStart: 0.16,
    rangeEnd: 0.42,
    targetProgress: 0.30,
    title: 'Every instrument leaves a record.',
    subtitle:
      'Coordinate measurements, work travelers, and serialised batches pass through calibrated laboratory benches across weeks of production.',
  },
  {
    id: 'instrument',
    index: '02',
    label: 'Calibration Failure',
    location: 'Bay 02 · Master Plate CAL-014',
    rangeStart: 0.42,
    rangeEnd: 0.59,
    targetProgress: 0.55,
    title: 'When a measurement can no longer be trusted.',
    subtitle:
      'CAL-014 failed routine reference verification at +0.018 mm against its ±0.005 mm tolerance envelope after 50 days of unflagged inspection work.',
  },
  {
    id: 'failure',
    index: '03',
    label: 'Historical Impact',
    location: 'Bay 02 Audit · 50-Day Exposure Window',
    rangeStart: 0.59,
    rangeEnd: 0.69,
    targetProgress: 0.64,
    title: 'Trace the work connected to this instrument.',
    subtitle:
      'ReTRACE isolates all 27 work orders, production lots, and dimensional reports logged since the prior verified intermediate check on 14 October.',
  },
  {
    id: 'reconstruction',
    index: '04',
    label: 'Investigation',
    location: 'Bay 03 · Staging & Optical Comparator',
    rangeStart: 0.69,
    rangeEnd: 0.855,
    targetProgress: 0.79,
    title: 'Review every affected record against its source.',
    subtitle:
      'Distinguish independently cross-verified batches like WO-4812 from single-instrument acceptances like LOT-209A and staged servo collars.',
  },
  {
    id: 'workstation',
    index: '05',
    label: 'Verification',
    location: 'Bay 04 · MRB Review Workstation',
    rangeStart: 0.855,
    rangeEnd: 1.0,
    targetProgress: 0.99,
    title: 'Every conclusion should have evidence.',
    subtitle:
      'Inspect the complete evidence graph, linked Jira action items, and review history directly at the workstation.',
  },
];

export interface EquipmentProfile {
  id: string;
  type: string;
  serialNumber: string;
  location: string;
  statusLabel: string;
  observedDrift: string;
  toleranceSpec: string;
  lastCalibration: string;
  priorVerification: string;
  nextScheduledCalibration: string;
  affectedRecordsCount: number;
  affectedDateRange: string;
  connectedBatches: string;
  connectedBatchesCount: number;
  evidenceAvailability: string;
  evidenceArtifactsCount: number;
}

export const EQUIPMENT_PROFILE: EquipmentProfile = {
  id: 'CAL-014',
  type: 'Digital Bore Micrometer (25–50 mm)',
  serialNumber: '8492014',
  location: 'Bay 02 · Master Diabase Granite Plate',
  statusLabel: 'Outside tolerance',
  observedDrift: '+0.018 mm linear bias',
  toleranceSpec: '±0.005 mm (ISO-3611)',
  lastCalibration: '03 December 2026',
  priorVerification: '14 October 2026',
  nextScheduledCalibration: '12 January 2027 — Suspended',
  affectedRecordsCount: 27,
  affectedDateRange: '14 Oct – 03 Dec 2026',
  connectedBatches: 'WO-4812 · LOT-209A · WO-4874',
  connectedBatchesCount: 3,
  evidenceAvailability: '4 verified artifacts · 3 linked Jira orders',
  evidenceArtifactsCount: 4,
};

export interface AssetManifestEntry {
  id: string;
  targetGlbPath: string;
  fallbackPreview: string;
  sceneZone: string;
  geometryComposition: string;
  productionRequirement: string;
}

export const ASSET_MANIFEST: AssetManifestEntry[] = [
  {
    id: 'lab-shell',
    targetGlbPath: '/models/calibration-lab-shell.glb',
    fallbackPreview: '/src/assets/images/retrace_hero_lab_1797107805848.jpg',
    sceneZone: 'Exterior Approach & ISO-17025 Facility Architecture',
    geometryComposition:
      'Multi-part steel roof trusses, instanced curtain-wall mullions, sliding glass airlock doors, light terrazzo epoxy floor PBR maps, acoustic oak wall slats',
    productionRequirement:
      'Target BIM/CAD shell replacement path for scanned architectural concrete and cleanroom glazing assemblies.',
  },
  {
    id: 'cmm-bridge',
    targetGlbPath: '/models/cmm-bridge-gantry.glb',
    fallbackPreview: '/src/assets/images/retrace_scene_facility_1797107806925.jpg',
    sceneZone: 'Bay 01 Secondary Coordinate Measuring Machine (CMM-03)',
    geometryComposition:
      'Composite CAD group: pneumatic isolation feet, diabase granite bed, satin powder-coated bridge gantry, linear optical encoder scale, probe head assembly',
    productionRequirement:
      'Target OEM CAD .glb assembly for bridge CMM gantry and articulated touch-trigger probe head.',
  },
  {
    id: 'cal-014-rig',
    targetGlbPath: '/models/cal014-bore-micrometer.glb',
    fallbackPreview: '/src/assets/images/retrace_scene_instrument_1797107807461.jpg',
    sceneZone: 'Bay 02 Hero Instrument Bench (CAL-014 & Dial Stand)',
    geometryComposition:
      'Beveled forged ExtrudeGeometry C-frame with recessed web, LatheGeometry carbide spindle and knurled thimble, live comparator dial, and dynamic LCD console',
    productionRequirement:
      'Target studio CAD .glb assembly for bore micrometer, granite comparator base, and reference analyzer.',
  },
  {
    id: 'staging-fixtures',
    targetGlbPath: '/models/staging-fixtures-pack.glb',
    fallbackPreview: '/src/assets/images/retrace_scene_testing_1797107807996.jpg',
    sceneZone: 'Bay 03 Historical Staging Carts & Optical Comparator',
    geometryComposition:
      'LatheGeometry turbine housings, instanced manifold sleeves on quarantine cart, optical profile comparator with cross-slide X-Y stage',
    productionRequirement:
      'Target CAD .glb models for staging carts, serialised machined components, and optical comparator chassis.',
  },
  {
    id: 'workstation-desk',
    targetGlbPath: '/models/metrology-workstation.glb',
    fallbackPreview: '/src/assets/images/retrace_final_lab_1797107809521.jpg',
    sceneZone: 'MRB Engineering Workstation (INV-044 Terminal)',
    geometryComposition:
      'Walnut and steel engineering desk, 32-inch beveled display rendering synchronized light-theme dashboard preview, tactile keyboard, ergonomic mesh chair',
    productionRequirement:
      'Target architectural furniture and monitor assembly .glb model.',
  },
];

export interface ReviewHistoryEntry {
  timestamp: string;
  reviewer: string;
  action: string;
}

export interface GraphRecordItem {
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
  reviewHistory: ReviewHistoryEntry[];
  position: { x: number; y: number };
  enterOrder: number;
}

export const GRAPH_RECORDS: GraphRecordItem[] = [
  {
    id: 'cal-014',
    code: 'CAL-014',
    title: 'Digital Bore Micrometer',
    category: 'equipment',
    categoryLabel: 'Equipment',
    equipment: 'CAL-014 · S/N 8492014',
    date: '2026-12-03',
    timestamp: '2026-12-03 16:40 UTC',
    status: 'under_review',
    measurementDelta: '+0.018 mm (Limit ±0.005 mm)',
    sourceFile: 'CalBench_Audit_2026-12-03.json',
    summary:
      'Primary 25–50 mm bore micrometer failed periodic verification against Grade 0 master ring gauge in Bay 02. Prior verified intermediate pass was logged on 2026-10-14.',
    affectedCount: '27 linked records (50-day window)',
    operator: 'M. Lindqvist, Lead Metrologist',
    reviewHistory: [
      {
        timestamp: '2026-12-03 16:42 UTC',
        reviewer: 'M. Lindqvist',
        action: 'Locked instrument out of Bay 02 service and initiated INV-044',
      },
      {
        timestamp: '2026-12-04 08:30 UTC',
        reviewer: 'A. Lindholm (MRB)',
        action: 'Approved 50-day historical trace window back to 2026-10-14',
      },
    ],
    position: { x: 20, y: 255 },
    enterOrder: 1,
  },
  {
    id: 'wo-4812',
    code: 'WO-4812',
    title: 'Turbine Housing Bore Check',
    category: 'work_order',
    categoryLabel: 'Work Order',
    equipment: 'CAL-014 · CMM-03',
    date: '2026-10-22',
    timestamp: '2026-10-22 11:15 UTC',
    status: 'cleared',
    jiraKey: 'MFG-2914',
    measurementDelta: '+0.003 mm CMM cross-check',
    sourceFile: 'Traveler_WO4812_Signoff.pdf',
    summary:
      'Used CAL-014 for intermediate bore sizing. Cross-checked independently on CMM-03 prior to release; all 8 assemblies confirmed within drawing tolerance.',
    affectedCount: '8 assemblies verified',
    operator: 'R. Patel',
    reviewHistory: [
      {
        timestamp: '2026-12-04 10:15 UTC',
        reviewer: 'R. Patel',
        action: 'Matched against CMM-03 program export rev 4.2',
      },
      {
        timestamp: '2026-12-05 14:10 UTC',
        reviewer: 'A. Lindholm (MRB)',
        action: 'Dispositioned Verified & cleared under MFG-2914',
      },
    ],
    position: { x: 340, y: 30 },
    enterOrder: 2,
  },
  {
    id: 'wo-4839',
    code: 'WO-4839',
    title: 'Hydraulic Manifold Sleeve Run',
    category: 'work_order',
    categoryLabel: 'Work Order',
    equipment: 'CAL-014',
    date: '2026-11-09',
    timestamp: '2026-11-09 14:22 UTC',
    status: 'quarantined',
    jiraKey: 'QA-1408',
    measurementDelta: 'Unverified (+0.018 mm exposure)',
    sourceFile: 'ShiftLog_Bay02_Nov09.csv',
    summary:
      'Single-instrument sign-off recorded exclusively with CAL-014 during second shift. No secondary CMM audit on file; batch placed on engineering hold.',
    affectedCount: '12 manifold sleeves',
    operator: 'D. Kowalski',
    reviewHistory: [
      {
        timestamp: '2026-12-03 17:15 UTC',
        reviewer: 'QA Containment',
        action: 'Issued quarantine hold ticket QA-1408 across cage B',
      },
    ],
    position: { x: 340, y: 200 },
    enterOrder: 2,
  },
  {
    id: 'wo-4874',
    code: 'WO-4874',
    title: 'Servo Actuator Collar Inspection',
    category: 'work_order',
    categoryLabel: 'Work Order',
    equipment: 'CAL-014 · OPT-02',
    date: '2026-11-24',
    timestamp: '2026-11-24 09:08 UTC',
    status: 'pending_review',
    jiraKey: 'MFG-2967',
    measurementDelta: 'Requires gauge re-check',
    sourceFile: 'Inspection_WO4874_RevB.csv',
    summary:
      'Final dimensional acceptance logged nine days prior to CAL-014 drift discovery. Seven units remain in Bay 03 staging awaiting optical re-measurement.',
    affectedCount: '7 collar housings',
    operator: 'S. Jenkins',
    reviewHistory: [
      {
        timestamp: '2026-12-04 09:40 UTC',
        reviewer: 'S. Jenkins',
        action: 'Staged 7 serialised collars at Optical Comparator station',
      },
    ],
    position: { x: 340, y: 370 },
    enterOrder: 2,
  },
  {
    id: 'lot-209a',
    code: 'LOT-209A',
    title: 'Production Batch 209A',
    category: 'batch',
    categoryLabel: 'Production Batch',
    equipment: 'CAL-014',
    date: '2026-11-10',
    timestamp: '2026-11-10 07:30 UTC',
    status: 'quarantined',
    jiraKey: 'QA-1408',
    sourceFile: 'ERP_Batch_209A_Lineage.json',
    summary:
      'Twelve stainless manifold sleeves traced from WO-4839. Held in Bay 03 quarantine staging pending re-inspection with calibrated air gauge CAL-009.',
    affectedCount: '12 units held (0 shipped)',
    operator: 'QA Containment Team',
    reviewHistory: [
      {
        timestamp: '2026-12-03 17:30 UTC',
        reviewer: 'QA Containment',
        action: 'Confirmed zero outbound shipments; physical stock locked',
      },
    ],
    position: { x: 650, y: 115 },
    enterOrder: 3,
  },
  {
    id: 'tr-9942',
    code: 'TR-9942',
    title: 'Final Concentricity & Bore Report',
    category: 'test_record',
    categoryLabel: 'Test Record',
    equipment: 'CAL-014 · OPT-02',
    date: '2026-11-24',
    timestamp: '2026-11-24 15:50 UTC',
    status: 'pending_review',
    measurementDelta: '42.004 mm recorded',
    sourceFile: 'CMM_Export_TR9942.csv',
    summary:
      'Test record references CAL-014 serial 8492014 in bore check column 4. Reading sits 0.006 mm below upper limit (42.010 mm), making +0.018 mm bias material.',
    affectedCount: '7 serialised parts',
    operator: 'S. Jenkins',
    reviewHistory: [
      {
        timestamp: '2026-12-05 11:05 UTC',
        reviewer: 'M. Lindqvist',
        action: 'Flagged upper-limit proximity for comparator verification',
      },
    ],
    position: { x: 650, y: 305 },
    enterOrder: 4,
  },
  {
    id: 'ev-cert',
    code: 'EV-1203',
    title: 'As-Found Drift Calibration Report',
    category: 'evidence',
    categoryLabel: 'Evidence Document',
    equipment: 'CAL-014',
    date: '2026-12-03',
    timestamp: '2026-12-03 17:05 UTC',
    status: 'under_review',
    measurementDelta: '+0.018 mm linear bias',
    sourceFile: 'AsFound_Cert_CAL014_Dec03.pdf',
    summary:
      'Signed metrology laboratory finding documenting spindle anvil wear and +0.018 mm positive bias across 25 mm and 40 mm Grade 0 reference blocks.',
    affectedCount: 'Primary root evidence',
    operator: 'M. Lindqvist',
    reviewHistory: [
      {
        timestamp: '2026-12-03 17:05 UTC',
        reviewer: 'M. Lindqvist',
        action: 'Published signed ISO-17025 as-found failure certificate',
      },
    ],
    position: { x: 340, y: 540 },
    enterOrder: 5,
  },
  {
    id: 'dec-44',
    code: 'INV-044',
    title: 'Engineering Disposition Decision',
    category: 'decision',
    categoryLabel: 'Evidence Document',
    equipment: 'CAL-014 Scope',
    date: '2026-12-04',
    timestamp: '2026-12-04 10:12 UTC',
    status: 'under_review',
    jiraKey: 'QA-1408',
    sourceFile: 'MRB_Docket_INV044.pdf',
    summary:
      'Material Review Board docket: 14 historical records cleared via independent CMM overlap; 13 records across LOT-209A and WO-4874 scheduled for physical re-test.',
    affectedCount: '14 cleared · 13 open',
    operator: 'MRB Chair · A. Lindholm',
    reviewHistory: [
      {
        timestamp: '2026-12-04 10:12 UTC',
        reviewer: 'A. Lindholm (MRB)',
        action: 'Opened formal MRB disposition review with 3 Jira action items',
      },
      {
        timestamp: '2026-12-08 15:20 UTC',
        reviewer: 'A. Lindholm (MRB)',
        action: 'Closed MFG-2914 (WO-4812); retained QA-1408 and MFG-2967 open',
      },
    ],
    position: { x: 960, y: 295 },
    enterOrder: 5,
  },
];

export interface GraphEdgeSpec {
  id: string;
  source: string;
  target: string;
  label: string;
  enterOrder: number;
}

export const GRAPH_EDGES: GraphEdgeSpec[] = [
  { id: 'e-cal-wo1', source: 'cal-014', target: 'wo-4812', label: 'Logged Oct 22', enterOrder: 2 },
  { id: 'e-cal-wo2', source: 'cal-014', target: 'wo-4839', label: 'Logged Nov 09', enterOrder: 2 },
  { id: 'e-cal-wo3', source: 'cal-014', target: 'wo-4874', label: 'Logged Nov 24', enterOrder: 2 },
  { id: 'e-wo2-lot', source: 'wo-4839', target: 'lot-209a', label: 'Produces batch', enterOrder: 3 },
  { id: 'e-wo3-tr', source: 'wo-4874', target: 'tr-9942', label: 'Test export', enterOrder: 4 },
  { id: 'e-cal-ev', source: 'cal-014', target: 'ev-cert', label: 'As-found audit', enterOrder: 5 },
  { id: 'e-lot-dec', source: 'lot-209a', target: 'dec-44', label: 'Quarantine scope', enterOrder: 5 },
  { id: 'e-tr-dec', source: 'tr-9942', target: 'dec-44', label: 'Pending re-test', enterOrder: 5 },
  { id: 'e-ev-dec', source: 'ev-cert', target: 'dec-44', label: 'Supports MRB', enterOrder: 5 },
];

export interface TimelineMilestone {
  id: string;
  date: string;
  time: string;
  title: string;
  detail: string;
  reference: string;
  tone: 'nominal' | 'boundary' | 'exposure' | 'discovery' | 'review';
  linkedJira?: string;
}

export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  {
    id: 'tl-1',
    date: '2026-07-12',
    time: '09:15 UTC',
    title: 'Scheduled ISO-17025 Calibration Passed',
    detail:
      'CAL-014 verified against Grade 0 master ring standards across full 25–50 mm range. Maximum observed deviation +0.001 mm.',
    reference: 'CalCert_2026-07-12_Pass.pdf',
    tone: 'nominal',
  },
  {
    id: 'tl-2',
    date: '2026-10-14',
    time: '08:12 UTC',
    title: 'Intermediate Verification Boundary',
    detail:
      'Last documented intermediate check-block verification in Bay 02 passed within ±0.003 mm. Marks the start of the suspected drift window.',
    reference: 'Bay02_QuickCheck_Oct14.csv',
    tone: 'boundary',
  },
  {
    id: 'tl-3',
    date: '2026-10-22',
    time: '11:15 UTC',
    title: 'WO-4812 Cross-Verified on CMM-03',
    detail:
      'Turbine housing measurements later replicated on coordinate measuring machine CMM-03; human reviewer cleared batch from impact scope.',
    reference: 'Traveler_WO4812_Signoff.pdf',
    tone: 'nominal',
    linkedJira: 'MFG-2914',
  },
  {
    id: 'tl-4',
    date: '2026-11-09',
    time: '14:22 UTC',
    title: 'WO-4839 & LOT-209A Single-Instrument Acceptance',
    detail:
      'Twelve hydraulic manifold sleeves accepted solely with CAL-014. No redundant dimensional check recorded; flagged for quarantine hold.',
    reference: 'ShiftLog_Bay02_Nov09.csv',
    tone: 'exposure',
    linkedJira: 'QA-1408',
  },
  {
    id: 'tl-5',
    date: '2026-11-24',
    time: '15:50 UTC',
    title: 'WO-4874 / TR-9942 Near Upper Limit',
    detail:
      'Seven servo actuator collars measured at 42.004 mm against 42.010 mm upper tolerance. Held in staging for physical re-inspection.',
    reference: 'CMM_Export_TR9942.csv',
    tone: 'exposure',
    linkedJira: 'MFG-2967',
  },
  {
    id: 'tl-6',
    date: '2026-12-03',
    time: '16:40 UTC',
    title: 'Out-of-Tolerance Condition Discovered',
    detail:
      'Routine calibration audit measured +0.018 mm error against ±0.005 mm limit. CAL-014 locked out of service; ReTRACE reconstructed 27 linked records.',
    reference: 'AsFound_Cert_CAL014_Dec03.pdf',
    tone: 'discovery',
    linkedJira: 'QA-1408',
  },
  {
    id: 'tl-7',
    date: '2026-12-12',
    time: 'Active',
    title: 'Human Metrology Review & Physical Re-Test',
    detail:
      '14 records cleared by independent CMM overlap; 13 units across LOT-209A and WO-4874 undergoing physical verification prior to MRB closure.',
    reference: 'MRB_Docket_INV044.pdf',
    tone: 'review',
    linkedJira: 'QA-1408',
  },
];

export const JIRA_TICKETS = [
  { key: 'QA-1408', scope: 'LOT-209A containment & MRB docket', state: 'In review' },
  { key: 'MFG-2914', scope: 'WO-4812 CMM-03 cross-verification', state: 'Verified clear' },
  { key: 'MFG-2967', scope: 'WO-4874 collar re-inspection hold', state: 'Scheduled' },
];

export const EVIDENCE_FILES = [
  { name: 'AsFound_Cert_CAL014_Dec03.pdf', size: '412 KB', role: 'Failure discovery' },
  { name: 'CalCert_2026-07-12_Pass.pdf', size: '388 KB', role: 'Baseline pass' },
  { name: 'ShiftLog_Bay02_Nov09.csv', size: '94 KB', role: 'Usage trace' },
  { name: 'CMM_Export_TR9942.csv', size: '1.2 MB', role: 'Dimensional export' },
];

export const STATUS_META: Record<
  ReviewStatus,
  {
    label: string;
    glyph: string;
    textClass: string;
    borderClass: string;
    bgClass: string;
    hex: string;
  }
> = {
  pending_review: {
    label: 'Pending review',
    glyph: '○',
    textClass: 'text-[#A96C20]',
    borderClass: 'border-[#A96C20]/35',
    bgClass: 'bg-[#A96C20]/8',
    hex: '#A96C20',
  },
  under_review: {
    label: 'Investigation active',
    glyph: '▲',
    textClass: 'text-[#A96C20]',
    borderClass: 'border-[#A96C20]/45',
    bgClass: 'bg-[#A96C20]/10',
    hex: '#A96C20',
  },
  quarantined: {
    label: 'Quarantined hold',
    glyph: '■',
    textClass: 'text-[#B83C35]',
    borderClass: 'border-[#B83C35]/40',
    bgClass: 'bg-[#B83C35]/8',
    hex: '#B83C35',
  },
  cleared: {
    label: 'Verified & cleared',
    glyph: '●',
    textClass: 'text-[#347253]',
    borderClass: 'border-[#347253]/35',
    bgClass: 'bg-[#347253]/8',
    hex: '#347253',
  },
};
