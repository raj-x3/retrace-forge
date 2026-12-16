import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CALIBRATION_STATUS_META,
  INVESTIGATION_STATUS_META,
} from '../../domain/reconstructionEngine';
import type {
  CalibrationFailureEvent,
  EquipmentRecord,
  EvidenceArtifact,
  InvestigationRecord,
  JiraIssueLink,
  ReviewStatus,
  SubmitReviewDecisionInput,
} from '../../domain/types';
import { InvestigationGraphWorkspace } from '../InvestigationGraphWorkspace';
import { InvestigationRecordsView } from '../InvestigationRecordsView';
import { InvestigationTimelineView } from '../InvestigationTimelineView';

interface InvestigationsPageProps {
  investigations: InvestigationRecord[];
  selectedInvestigationId: string;
  equipment: EquipmentRecord[];
  calibrationEvents: CalibrationFailureEvent[];
  evidenceArtifacts: EvidenceArtifact[];
  jiraLinks: JiraIssueLink[];
  defaultReviewer: string;
  reducedMotion: boolean;
  onSelectInvestigation: (investigationId: string) => void;
  onSubmitReviewDecision: (input: SubmitReviewDecisionInput) => Promise<void>;
  onOpenEquipment: (equipmentId: string) => void;
}

type InvestigationTab = 'graph' | 'records' | 'evidence';

export function InvestigationsPage({
  investigations,
  selectedInvestigationId,
  equipment,
  calibrationEvents,
  evidenceArtifacts,
  jiraLinks,
  defaultReviewer,
  reducedMotion,
  onSelectInvestigation,
  onSubmitReviewDecision,
  onOpenEquipment,
}: InvestigationsPageProps) {
  const investigation = useMemo(
    () =>
      investigations.find((i) => i.investigationId === selectedInvestigationId) ??
      investigations[0],
    [investigations, selectedInvestigationId]
  );

  const eq = useMemo(
    () => equipment.find((e) => e.equipmentId === investigation?.equipmentId),
    [equipment, investigation?.equipmentId]
  );

  const calEvent = useMemo(
    () => calibrationEvents.find((c) => c.eventId === investigation?.eventId),
    [calibrationEvents, investigation?.eventId]
  );

  const [activeTab, setActiveTab] = useState<InvestigationTab>('graph');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    investigation?.graphNodes[0]?.id ?? ''
  );
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stage, setStage] = useState<number>(5);
  const [replayNonce, setReplayNonce] = useState<number>(0);
  const [justUpdatedId, setJustUpdatedId] = useState<string | null>(null);
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>('');
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const runProgressiveReveal = useCallback(() => {
    clearTimers();
    if (reducedMotion) {
      setStage(5);
      return;
    }
    setReplayNonce((n) => n + 1);
    setStage(1);
    [220, 500, 780, 1060].forEach((ms, idx) => {
      const id = window.setTimeout(() => setStage(idx + 2), ms);
      timersRef.current.push(id);
    });
  }, [clearTimers, reducedMotion]);

  useEffect(() => {
    if (!investigation) return;
    setSelectedNodeId(investigation.graphNodes[0]?.id ?? '');
    setFocusedId(null);
    setHoveredId(null);
    setSelectedMilestoneId(
      investigation.timeline[investigation.timeline.length - 1]?.id ?? ''
    );
    runProgressiveReveal();
    return clearTimers;
  }, [investigation?.investigationId, clearTimers, runProgressiveReveal]);

  if (!investigation) {
    return (
      <div className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] p-8 text-center text-sm text-[#555F58]">
        No investigations exist yet. Record a calibration failure event to run historical reconstruction.
      </div>
    );
  }

  const invStatusMeta = INVESTIGATION_STATUS_META[investigation.status];
  const eqStatusMeta = eq
    ? CALIBRATION_STATUS_META[eq.calibrationStatus]
    : CALIBRATION_STATUS_META.outside_tolerance;

  const connectedBatchesCount = new Set(
    investigation.items.map((i) => i.batchId).filter(Boolean)
  ).size;
  const scopedEvidenceCount = evidenceArtifacts.filter(
    (a) =>
      a.equipmentId === investigation.equipmentId ||
      a.investigationId === investigation.investigationId
  ).length;

  const selectedNode =
    investigation.graphNodes.find((n) => n.id === selectedNodeId) ??
    investigation.graphNodes[0];

  const handleDecision = async (input: SubmitReviewDecisionInput) => {
    await onSubmitReviewDecision(input);
    setJustUpdatedId(input.itemId);
    window.setTimeout(() => {
      setJustUpdatedId((curr) => (curr === input.itemId ? null : curr));
    }, 350);
  };

  return (
    <div className="retrace-tab-enter space-y-4">
      {/* Investigation Selector Bar (when multiple investigations exist) */}
      {investigations.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#DDE2DC] pb-3 text-xs">
          <span className="font-semibold text-[#555F58]">Active Investigation:</span>
          {investigations.map((inv) => {
            const active = inv.investigationId === investigation.investigationId;
            return (
              <button
                key={inv.investigationId}
                type="button"
                onClick={() => onSelectInvestigation(inv.investigationId)}
                className={`rounded-[4px] border px-3 py-1 font-mono-tabular font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'border-[#315B72] bg-[#315B72] text-white'
                    : 'border-[#C8D0C9] bg-[#FFFFFF] text-[#202521] hover:border-[#315B72] hover:bg-[#EAF1F4]'
                }`}
              >
                {inv.investigationId} · {inv.equipmentId}
                {inv.isDemoData ? ' (Demo)' : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* LEVEL 1 — Investigation Header & Segmented View Switcher */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#DDE2DC] pb-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <h1 className="font-display text-[clamp(24px,2.4vw,34px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#202521]">
              <span className="font-mono-tabular text-[#315B72]">
                {investigation.equipmentId}
              </span>{' '}
              <span>— Historical Calibration Impact</span>
            </h1>
            <span
              className={`font-mono-tabular inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase whitespace-nowrap ${invStatusMeta.textClass}`}
            >
              <span aria-hidden="true">{invStatusMeta.glyph}</span>
              <span>{invStatusMeta.label}</span>
            </span>
          </div>

          <p className="mt-1.5 max-w-[68ch] text-sm leading-[1.5] text-[#555F58]">
            Review potentially affected work, trace its source evidence, and document human disposition decisions for{' '}
            <span className="font-mono-tabular font-medium text-[#202521]">
              {investigation.investigationId}
            </span>
            .
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Investigation views"
          className="flex w-full sm:w-auto items-center gap-1 rounded-[4px] border border-[#DDE2DC] bg-[#EFF1EE] p-1 self-start lg:self-end shrink-0"
        >
          {(
            [
              ['graph', 'Visual Graph'],
              ['records', 'Investigation Records'],
              ['evidence', 'Evidence Timeline'],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={activeTab === tabKey}
              onClick={() => setActiveTab(tabKey)}
              className={`flex-1 sm:flex-none rounded-[3px] px-3 py-1.5 text-xs font-semibold text-center whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                activeTab === tabKey
                  ? 'bg-[#315B72] text-white'
                  : 'text-[#555F58] hover:text-[#202521]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* LEVEL 2A — Compact Equipment Identity Strip */}
      <section
        aria-label="Equipment information"
        className="flex flex-col justify-between gap-3.5 border-b border-[#DDE2DC] py-3 xl:flex-row xl:items-center"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <button
              type="button"
              onClick={() => onOpenEquipment(investigation.equipmentId)}
              className="font-mono-tabular text-sm font-semibold text-[#315B72] cursor-pointer hover:underline"
            >
              {investigation.equipmentId}
            </button>
            <span className="font-display text-[15px] font-semibold text-[#202521]">
              {eq?.name ?? 'Calibrated Instrument'}
            </span>
          </div>
          <div className="mt-0.5 text-xs text-[#555F58]">
            {eq?.location ?? calEvent?.location ?? 'Metrology Laboratory'}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 xl:flex xl:flex-wrap xl:items-center xl:divide-x xl:divide-[#DDE2DC] xl:gap-x-0">
          <div className="xl:pr-6">
            <dt className="text-[11px] text-[#778078]">Serial number</dt>
            <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#202521]">
              {eq?.serialNumber ?? '—'}
            </dd>
          </div>

          <div className="xl:px-6">
            <dt className="text-[11px] text-[#778078]">Calibration status</dt>
            <dd className={`mt-0.5 text-xs font-semibold ${eqStatusMeta.textClass}`}>
              <span className="whitespace-nowrap">
                {eqStatusMeta.glyph} {eqStatusMeta.label}
              </span>
              {calEvent && (
                <span className="font-mono-tabular ml-1.5 text-[11px] font-normal text-[#555F58]">
                  ({calEvent.measuredDeviation})
                </span>
              )}
            </dd>
          </div>

          <div className="xl:px-6">
            <dt className="text-[11px] text-[#778078]">Last calibration</dt>
            <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#202521]">
              {eq?.lastCalibrationDate ?? investigation.matchingCriteria.discoveryDate}
            </dd>
          </div>

          <div className="xl:pl-6">
            <dt className="text-[11px] text-[#778078]">Matching rule</dt>
            <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#202521]">
              Exact ID &amp; inclusive dates
            </dd>
          </div>
        </dl>
      </section>

      {/* LEVEL 2B — Compact Horizontal Impact Overview */}
      <section
        aria-label="Impact overview"
        className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]"
      >
        <div className="grid grid-cols-1 divide-y divide-[#DDE2DC] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
          <div className="px-5 py-3.5">
            <div className="font-mono-tabular text-2xl font-semibold tracking-[-0.02em] text-[#202521]">
              {investigation.matchingCriteria.matchedRecordCount}
            </div>
            <div className="mt-1 text-xs text-[#555F58]">
              Potentially affected records
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="font-mono-tabular text-lg font-semibold tracking-[-0.015em] text-[#A96C20] leading-8">
              {investigation.matchingCriteria.affectedPeriodStart} →{' '}
              {investigation.matchingCriteria.discoveryDate}
            </div>
            <div className="mt-1 text-xs text-[#555F58]">Affected date range</div>
          </div>

          <div className="px-5 py-3.5">
            <div className="font-mono-tabular text-2xl font-semibold tracking-[-0.02em] text-[#202521]">
              {connectedBatchesCount}
            </div>
            <div className="mt-1 text-xs text-[#555F58]">Connected production batches</div>
          </div>

          <div className="flex items-end justify-between gap-4 px-5 py-3.5">
            <div>
              <div className="font-mono-tabular text-2xl font-semibold tracking-[-0.02em] text-[#315B72]">
                {scopedEvidenceCount}
              </div>
              <div className="mt-1 text-xs text-[#555F58]">
                Registered evidence artifacts
              </div>
            </div>
            <div className="text-right font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-[#778078]">
              {investigation.incompleteItemIds.length > 0 && (
                <div className="text-[#A96C20] font-semibold">
                  {investigation.incompleteItemIds.length} incomplete evidence
                </div>
              )}
              {investigation.isDemoData && <div>Demo dataset</div>}
            </div>
          </div>
        </div>
      </section>

      {/* LEVEL 3 — Active Investigation View */}
      {activeTab === 'graph' && (
        <InvestigationGraphWorkspace
          investigationId={investigation.investigationId}
          equipmentId={investigation.equipmentId}
          defaultReviewer={defaultReviewer}
          records={investigation.graphNodes}
          edges={investigation.graphEdges}
          stage={stage}
          replayNonce={replayNonce}
          selectedId={selectedNode?.id ?? ''}
          focusedId={focusedId}
          hoveredId={hoveredId}
          statusFilter={statusFilter}
          justUpdatedId={justUpdatedId}
          reducedMotion={reducedMotion}
          onSelectNode={(id) => {
            setSelectedNodeId(id);
            setFocusedId(id);
          }}
          onClearFocus={() => setFocusedId(null)}
          onHoverNode={setHoveredId}
          onFilterChange={setStatusFilter}
          onReplay={runProgressiveReveal}
          onSubmitReviewDecision={handleDecision}
        />
      )}

      {activeTab === 'records' && (
        <InvestigationRecordsView
          investigationId={investigation.investigationId}
          defaultReviewer={defaultReviewer}
          items={investigation.items}
          selectedItemId={selectedNode?.linkedItemId ?? null}
          statusFilter={statusFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onFilterChange={setStatusFilter}
          onSelectItem={(itemId) => {
            setSelectedNodeId(itemId);
            setFocusedId(itemId);
          }}
          onSelectAndInspectGraph={(itemId) => {
            const matchingNode = investigation.graphNodes.find(
              (n) => n.id === itemId || n.linkedItemId === itemId
            );
            if (matchingNode) {
              setSelectedNodeId(matchingNode.id);
              setFocusedId(matchingNode.id);
            }
            setActiveTab('graph');
          }}
          onSubmitReviewDecision={handleDecision}
        />
      )}

      {activeTab === 'evidence' && (
        <InvestigationTimelineView
          investigation={investigation}
          equipment={eq}
          evidenceArtifacts={evidenceArtifacts}
          jiraLinks={jiraLinks}
          selectedMilestoneId={selectedMilestoneId}
          selectedNode={selectedNode}
          onSelectMilestone={setSelectedMilestoneId}
        />
      )}
    </div>
  );
}
