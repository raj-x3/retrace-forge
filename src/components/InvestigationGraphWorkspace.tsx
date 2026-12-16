import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { RotateCcw } from 'lucide-react';
import { REVIEW_STATUS_META } from '../domain/reconstructionEngine';
import type {
  InvestigationGraphEdgeSpec,
  InvestigationGraphNodeSpec,
  NodeCategory,
  ReviewStatus,
  SubmitReviewDecisionInput,
} from '../domain/types';
import { validateReviewDecisionInput } from '../domain/validators';

interface RetraceNodeData extends Record<string, unknown> {
  record: InvestigationGraphNodeSpec;
  revealed: boolean;
  isSelected: boolean;
  isRelated: boolean;
  dimmed: boolean;
  justUpdated: boolean;
}

interface RetraceEdgeData extends Record<string, unknown> {
  label: string;
  revealed: boolean;
  isHighlighted: boolean;
  dimmed: boolean;
  strokeColor: string;
  replayNonce: number;
  reducedMotion: boolean;
}

const CATEGORY_GLYPH: Record<NodeCategory, string> = {
  equipment: '◈',
  work_order: '□',
  batch: '◇',
  test_record: '△',
  evidence: '≡',
  decision: '≡',
};

function RetraceCustomNode({ data }: NodeProps<Node<RetraceNodeData>>) {
  const { record, revealed, isSelected, isRelated, dimmed, justUpdated } = data;
  const isEquipment = record.category === 'equipment';
  const meta = REVIEW_STATUS_META[record.status];

  return (
    <div
      data-testid={`graph-node-${record.id}`}
      className={`relative rounded-[4px] border transition-[opacity,transform,border-color,box-shadow] duration-200 motion-reduce:transition-none ${
        isEquipment
          ? 'w-[244px] border-t-2 border-t-[#315B72] bg-[#F2F6F8] text-[#202521]'
          : 'w-[228px] bg-[#FFFFFF] text-[#202521]'
      } ${
        isSelected
          ? 'border-[#315B72] shadow-[0_0_0_2px_rgba(49,91,114,0.2)]'
          : isRelated
            ? 'border-[#54798A]'
            : isEquipment
              ? 'border-[#315B72]/50 hover:border-[#315B72]'
              : 'border-[#DDE2DC] hover:border-[#315B72]'
      } ${
        !revealed
          ? 'opacity-0 translate-y-2 pointer-events-none'
          : dimmed
            ? 'opacity-35'
            : 'opacity-100 translate-y-0'
      } ${justUpdated ? 'scale-[1.015]' : ''}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border !border-[#FFFFFF] !bg-[#54798A]"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border !border-[#FFFFFF] !bg-[#54798A]"
      />

      <div className={isEquipment ? 'px-4 py-3.5' : 'px-3.5 py-3'}>
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span
            className={`font-mono-tabular text-[11px] font-semibold tracking-[0.02em] truncate min-w-0 ${
              isEquipment ? 'text-[#315B72]' : 'text-[#202521]'
            }`}
            title={record.code}
          >
            {record.code}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#778078] shrink-0 whitespace-nowrap">
            <span aria-hidden="true" className="text-[10px] text-[#54798A]">
              {CATEGORY_GLYPH[record.category]}
            </span>
            <span>{isEquipment ? 'Source Equipment' : record.categoryLabel}</span>
          </span>
        </div>

        <div
          className="font-display mt-1.5 text-[13.5px] font-semibold leading-[1.3] text-[#202521] line-clamp-2"
          title={record.title}
        >
          {record.title}
        </div>

        {record.measurementDelta && (
          <div
            className={`font-mono-tabular mt-1.5 text-[11px] ${
              isEquipment ? 'font-medium text-[#A96C20]' : 'text-[#555F58]'
            }`}
          >
            {record.measurementDelta}
          </div>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#DDE2DC] pt-2 text-[11px]">
          <span className={`font-semibold inline-flex items-center gap-1.5 ${meta.textClass}`}>
            <span aria-hidden="true">{meta.glyph}</span>
            <span>{meta.label}</span>
          </span>
          {record.jiraKey && (
            <span className="font-mono-tabular text-[#555F58]">{record.jiraKey}</span>
          )}
        </div>
      </div>
    </div>
  );
}

function RetraceRelationshipEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<Edge<RetraceEdgeData>>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.28,
  });

  const revealed = data?.revealed ?? true;
  const isHighlighted = data?.isHighlighted ?? false;
  const dimmed = data?.dimmed ?? false;
  const strokeColor = data?.strokeColor ?? '#54798A';
  const replayNonce = data?.replayNonce ?? 0;
  const reducedMotion = data?.reducedMotion ?? false;

  const strokeOpacity = !revealed ? 0 : dimmed ? 0.18 : isHighlighted ? 1 : 0.72;

  return (
    <>
      <path
        key={`${id}-${replayNonce}-${revealed ? 'on' : 'off'}`}
        id={id}
        d={edgePath}
        fill="none"
        pathLength={1}
        markerEnd={markerEnd}
        className={revealed && !reducedMotion ? 'retrace-edge-draw' : undefined}
        style={{
          stroke: strokeColor,
          strokeWidth: isHighlighted ? 2.1 : 1.35,
          strokeOpacity,
          transition:
            'stroke 180ms ease-out, stroke-opacity 200ms ease-out, stroke-width 180ms ease-out',
        }}
      />
      {revealed && data?.label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              opacity: dimmed ? 0.25 : 1,
              transition: 'opacity 180ms ease-out',
              pointerEvents: 'none',
            }}
            className={`font-mono-tabular rounded-[2px] border px-1.5 py-0.5 text-[9.5px] leading-none ${
              isHighlighted
                ? 'border-[#315B72]/35 bg-[#FFFFFF] font-medium text-[#202521]'
                : 'border-[#DDE2DC] bg-[#F6F7F5]/95 text-[#555F58]'
            }`}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = {
  retraceNode: RetraceCustomNode,
};

const edgeTypes = {
  retraceEdge: RetraceRelationshipEdge,
};

interface InvestigationGraphWorkspaceProps {
  investigationId: string;
  equipmentId: string;
  defaultReviewer: string;
  records: InvestigationGraphNodeSpec[];
  edges: InvestigationGraphEdgeSpec[];
  stage: number;
  replayNonce: number;
  selectedId: string;
  focusedId: string | null;
  hoveredId: string | null;
  statusFilter: 'all' | ReviewStatus;
  justUpdatedId: string | null;
  reducedMotion: boolean;
  onSelectNode: (id: string) => void;
  onClearFocus: () => void;
  onHoverNode: (id: string | null) => void;
  onFilterChange: (filter: 'all' | ReviewStatus) => void;
  onReplay: () => void;
  onSubmitReviewDecision: (input: SubmitReviewDecisionInput) => Promise<void>;
}

const FIT_VIEW_OPTIONS = { padding: 0.14 } as const;
const PRO_OPTIONS = { hideAttribution: true } as const;

export function InvestigationGraphWorkspace({
  investigationId,
  equipmentId,
  defaultReviewer,
  records,
  edges,
  stage,
  replayNonce,
  selectedId,
  focusedId,
  hoveredId,
  statusFilter,
  justUpdatedId,
  reducedMotion,
  onSelectNode,
  onClearFocus,
  onHoverNode,
  onFilterChange,
  onReplay,
  onSubmitReviewDecision,
}: InvestigationGraphWorkspaceProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | NodeCategory>('all');

  const activeFocusId = hoveredId ?? focusedId;

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? records[0],
    [records, selectedId]
  );

  // Human Review Form State synced to selected node
  const [decision, setDecision] = useState<ReviewStatus>(
    selectedRecord?.status ?? 'pending_review'
  );
  const [reviewer, setReviewer] = useState(defaultReviewer);
  const [reason, setReason] = useState('');
  const [supportingEvidence, setSupportingEvidence] = useState(
    selectedRecord?.sourceFile ?? ''
  );
  const [reviewErrors, setReviewErrors] = useState<Record<string, string>>({});
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedRecord) return;
    setDecision(selectedRecord.status);
    setSupportingEvidence(
      selectedRecord.sourceFile !== 'Missing source reference'
        ? selectedRecord.sourceFile
        : ''
    );
    setReason('');
    setReviewErrors({});
  }, [selectedRecord?.id]);

  const relatedNodeIds = useMemo(() => {
    if (!activeFocusId) return new Set<string>();
    const set = new Set<string>([activeFocusId]);
    for (const e of edges) {
      if (e.source === activeFocusId) set.add(e.target);
      if (e.target === activeFocusId) set.add(e.source);
    }
    return set;
  }, [activeFocusId, edges]);

  const visibleRecordIds = useMemo(() => {
    return new Set(
      records
        .filter((r) => {
          if (r.category === 'equipment') return true;
          const statusMatch = statusFilter === 'all' || r.status === statusFilter;
          const categoryMatch = categoryFilter === 'all' || r.category === categoryFilter;
          return statusMatch && categoryMatch;
        })
        .map((r) => r.id)
    );
  }, [categoryFilter, records, statusFilter]);

  const flowNodes: Node<RetraceNodeData>[] = useMemo(() => {
    return records
      .filter((r) => visibleRecordIds.has(r.id))
      .map((record) => ({
        id: record.id,
        type: 'retraceNode',
        position: record.position,
        data: {
          record,
          revealed: record.enterOrder <= stage,
          isSelected: record.id === selectedRecord?.id,
          isRelated: activeFocusId !== null && relatedNodeIds.has(record.id),
          dimmed: activeFocusId !== null && !relatedNodeIds.has(record.id),
          justUpdated: record.id === justUpdatedId,
        },
      }));
  }, [
    activeFocusId,
    justUpdatedId,
    records,
    relatedNodeIds,
    selectedRecord?.id,
    stage,
    visibleRecordIds,
  ]);

  const flowEdges: Edge<RetraceEdgeData>[] = useMemo(() => {
    return edges
      .filter((e) => visibleRecordIds.has(e.source) && visibleRecordIds.has(e.target))
      .map((edge) => {
        const revealed = edge.enterOrder <= stage;
        const touchesFocus =
          activeFocusId !== null &&
          (edge.source === activeFocusId || edge.target === activeFocusId);
        const touchesSelected =
          edge.source === selectedRecord?.id || edge.target === selectedRecord?.id;
        const isHighlighted = touchesFocus || (activeFocusId === null && touchesSelected);
        const dimmed = activeFocusId !== null && !touchesFocus;

        const strokeColor = touchesFocus || isHighlighted ? '#315B72' : '#54798A';

        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: 'retraceEdge',
          data: {
            label: edge.label,
            revealed,
            isHighlighted,
            dimmed,
            strokeColor,
            replayNonce,
            reducedMotion,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
            width: 13,
            height: 13,
          },
        };
      });
  }, [
    activeFocusId,
    edges,
    reducedMotion,
    replayNonce,
    selectedRecord?.id,
    stage,
    visibleRecordIds,
  ]);

  const canReviewSelected = Boolean(selectedRecord?.linkedItemId);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRecord?.linkedItemId) return;

    const payload: SubmitReviewDecisionInput = {
      investigationId,
      itemId: selectedRecord.linkedItemId,
      decision,
      reviewer,
      reason,
      supportingEvidence,
    };

    const validation = validateReviewDecisionInput(payload);
    if (!validation.valid || !validation.data) {
      setReviewErrors(validation.errors);
      return;
    }

    setReviewErrors({});
    setReviewSubmitting(true);
    try {
      await onSubmitReviewDecision(validation.data);
      setReason('');
    } catch (err) {
      setReviewErrors({
        reason: err instanceof Error ? err.message : 'Unable to record disposition.',
      });
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (!selectedRecord) return null;

  return (
    <div className="retrace-tab-enter mt-4">
      {/* Compact Workspace Controls Row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter graph records by status"
            className="flex flex-wrap items-center gap-1 rounded-[4px] border border-[#DDE2DC] bg-[#EFF1EE] p-1"
          >
            {(
              [
                ['all', 'All nodes'],
                ['pending_review', 'Pending review'],
                ['quarantined', 'Quarantined'],
                ['retest_required', 'Requires retest'],
                ['cleared', 'Cleared'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onFilterChange(key)}
                className={`rounded-[3px] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
                  statusFilter === key
                    ? 'bg-[#315B72] text-white'
                    : 'text-[#555F58] hover:text-[#202521]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Filter graph records by type"
            className="flex flex-wrap items-center gap-1 rounded-[4px] border border-[#DDE2DC] bg-[#EFF1EE] p-1"
          >
            {(
              [
                ['all', 'All types'],
                ['work_order', 'Work orders'],
                ['batch', 'Batches'],
                ['test_record', 'Tests'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`rounded-[3px] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
                  categoryFilter === key
                    ? 'bg-[#202521] text-white'
                    : 'text-[#555F58] hover:text-[#202521]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {focusedId && (
            <button
              type="button"
              onClick={onClearFocus}
              className="text-xs font-medium text-[#315B72] underline decoration-[#315B72]/40 underline-offset-4 cursor-pointer hover:text-[#202521]"
            >
              Show all connections
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onReplay}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Replay reconstruction</span>
        </button>
      </div>

      {/* Main Split Workspace: 67% Relationship Graph + 33% Contextual Evidence & Decision Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        <div
          data-reveal-block="graph"
          aria-label="Calibration impact relationship graph"
          className="retrace-flow flex min-w-0 w-full flex-col h-[440px] lg:h-[600px] overflow-hidden rounded-[4px] border border-[#DDE2DC] bg-[#F4F5F1] lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE2DC] bg-[#FAFBF8] px-4 py-2 text-[11px] text-[#555F58] shrink-0">
            <span className="font-mono-tabular font-medium text-[#315B72]">
              {equipmentId} Lineage Graph · {investigationId}
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#347253]" aria-hidden="true">
                  ●
                </span>{' '}
                Cleared
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#A96C20]" aria-hidden="true">
                  ○
                </span>{' '}
                Pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#315B72]" aria-hidden="true">
                  ◇
                </span>{' '}
                Retest
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#B83C35]" aria-hidden="true">
                  ■
                </span>{' '}
                Quarantined
              </span>
            </div>
          </div>

          <div className="relative flex-1 min-h-0 w-full">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodeClick={(_event, node) => onSelectNode(node.id)}
              onNodeMouseEnter={(_event, node) => onHoverNode(node.id)}
              onNodeMouseLeave={() => onHoverNode(null)}
              onPaneClick={onClearFocus}
              fitView
              fitViewOptions={FIT_VIEW_OPTIONS}
              nodesDraggable
              nodesConnectable={false}
              proOptions={PRO_OPTIONS}
            >
              <Background
                variant={BackgroundVariant.Lines}
                color="#E4E7E1"
                gap={32}
                lineWidth={1}
              />
              <Controls showInteractive={false} />
              <MiniMap
                pannable
                zoomable
                style={{
                  backgroundColor: '#FAFBF8',
                  border: '1px solid #C7CEC8',
                  borderRadius: 4,
                  width: 132,
                  height: 84,
                }}
                maskColor="rgba(247, 247, 244, 0.72)"
                nodeColor={(node) => {
                  const rec = (node.data as RetraceNodeData | undefined)?.record;
                  if (!rec) return '#C7CEC8';
                  if (rec.category === 'equipment') return '#315B72';
                  if (rec.status === 'quarantined') return '#B83C35';
                  if (rec.status === 'cleared') return '#347253';
                  if (rec.status === 'retest_required') return '#315B72';
                  return '#A96C20';
                }}
              />
            </ReactFlow>
          </div>
        </div>

        {/* Contextual Evidence & Human Decision Inspector */}
        <aside
          data-reveal-block="inspector"
          aria-label="Evidence panel"
          className="flex min-w-0 flex-col justify-between rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] p-5 lg:col-span-4"
        >
          <div key={selectedRecord.id} className="retrace-inspector-swap">
            <div className="border-b border-[#DDE2DC] pb-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.08em] text-[#555F58]">
                  {selectedRecord.categoryLabel}
                </span>
                <span className="font-mono-tabular text-[11px] font-medium text-[#778078]">
                  {selectedRecord.code}
                </span>
              </div>
              <h3 className="font-display mt-1.5 text-base font-semibold leading-snug text-[#202521]">
                {selectedRecord.title}
              </h3>
            </div>

            {(selectedRecord.incompleteData || selectedRecord.duplicateWarning) && (
              <div className="mt-3 space-y-1.5 rounded-[4px] border border-[#A96C20]/40 bg-[#A96C20]/8 px-3 py-2 text-[11px] text-[#202521]">
                {selectedRecord.duplicateWarning && (
                  <div className="font-semibold text-[#A96C20]">
                    ▲ {selectedRecord.duplicateWarning}
                  </div>
                )}
                {selectedRecord.missingEvidenceFlags.map((flag, i) => (
                  <div key={i} className="text-[#A96C20]">
                    ▲ {flag}
                  </div>
                ))}
              </div>
            )}

            <dl className="mt-2 divide-y divide-[#DDE2DC] text-xs">
              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-[#778078]">Review status</dt>
                <dd
                  className={`font-semibold inline-flex items-center gap-1.5 ${
                    REVIEW_STATUS_META[selectedRecord.status].textClass
                  }`}
                >
                  <span aria-hidden="true">
                    {REVIEW_STATUS_META[selectedRecord.status].glyph}
                  </span>
                  <span>{REVIEW_STATUS_META[selectedRecord.status].label}</span>
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-[#778078]">Source evidence</dt>
                <dd className="font-mono-tabular font-medium text-[#202521] truncate max-w-[200px]">
                  {selectedRecord.sourceFile}
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-[#778078]">Timestamp</dt>
                <dd className="font-mono-tabular text-[#202521]">
                  {selectedRecord.timestamp}
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-[#778078]">Equipment</dt>
                <dd className="font-mono-tabular text-[#202521]">
                  {selectedRecord.equipment}
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-[#778078]">Linked Jira issue</dt>
                <dd className="font-mono-tabular font-semibold text-[#315B72]">
                  {selectedRecord.jiraKey ?? 'None'}
                </dd>
              </div>
            </dl>

            <div className="mt-3 border-t border-[#DDE2DC] pt-3">
              <div className="text-xs font-semibold text-[#202521]">Evidence summary</div>
              <p className="mt-1 text-xs leading-[1.5] text-[#555F58]">
                {selectedRecord.summary}
              </p>
            </div>

            <div className="mt-3 border-t border-[#DDE2DC] pt-3">
              <div className="text-xs font-semibold text-[#202521]">
                Audit trail ({selectedRecord.reviewHistory.length})
              </div>
              <ul className="mt-2 max-h-28 overflow-y-auto space-y-2 text-xs pr-1">
                {selectedRecord.reviewHistory.map((entry, idx) => (
                  <li
                    key={entry.id ?? idx}
                    className="border-b border-[#EFF1EE] pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] text-[#778078]">
                      <span>{entry.reviewer}</span>
                      <span>{entry.timestamp}</span>
                    </div>
                    <div className="mt-0.5 font-medium text-[#202521]">{entry.action}</div>
                    {entry.reason && (
                      <div className="mt-0.5 text-[11px] text-[#555F58]">{entry.reason}</div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Human Review Workflow Form */}
          <div className="mt-4 border-t border-[#DDE2DC] pt-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#202521]">
                Human Review Decision
              </span>
              <span className="font-mono-tabular text-[10px] text-[#778078]">
                Manual sign-off required
              </span>
            </div>

            {canReviewSelected ? (
              <form onSubmit={handleReviewSubmit} className="mt-2.5 space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label htmlFor="graph-rev-status" className="sr-only">
                      Review classification
                    </label>
                    <select
                      id="graph-rev-status"
                      value={decision}
                      onChange={(e) => setDecision(e.target.value as ReviewStatus)}
                      className="w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#202521]"
                    >
                      <option value="pending_review">Pending review</option>
                      <option value="under_review">Under investigation</option>
                      <option value="quarantined">Quarantined</option>
                      <option value="retest_required">Requires retesting</option>
                      <option value="cleared">Verified and cleared</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="graph-rev-name" className="sr-only">
                      Reviewer identity
                    </label>
                    <input
                      id="graph-rev-name"
                      type="text"
                      value={reviewer}
                      onChange={(e) => setReviewer(e.target.value)}
                      placeholder="Reviewer name"
                      className="w-full rounded-[4px] border border-[#C8D0C9] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="graph-rev-evidence" className="sr-only">
                    Supporting evidence reference
                  </label>
                  <input
                    id="graph-rev-evidence"
                    type="text"
                    value={supportingEvidence}
                    onChange={(e) => setSupportingEvidence(e.target.value)}
                    placeholder="Supporting evidence ref (e.g. CMM_Export.csv)"
                    className="font-mono-tabular w-full rounded-[4px] border border-[#C8D0C9] px-2.5 py-1.5 text-xs"
                  />
                  {reviewErrors.supportingEvidence && (
                    <p className="mt-0.5 text-[11px] text-[#B83C35]">
                      {reviewErrors.supportingEvidence}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="graph-rev-reason" className="sr-only">
                    Disposition reason
                  </label>
                  <input
                    id="graph-rev-reason"
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Document engineering disposition reason..."
                    className="w-full rounded-[4px] border border-[#C8D0C9] px-2.5 py-1.5 text-xs"
                  />
                  {(reviewErrors.reason || reviewErrors.reviewer) && (
                    <p className="mt-0.5 text-[11px] text-[#B83C35]">
                      {reviewErrors.reason || reviewErrors.reviewer}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="w-full rounded-[4px] bg-[#315B72] px-3 py-2 text-xs font-semibold text-white cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#254759] disabled:opacity-60"
                >
                  {reviewSubmitting ? 'Recording decision...' : 'Record human review decision'}
                </button>
              </form>
            ) : (
              <p className="mt-2 text-[11px] text-[#555F58]">
                Select a work order, production batch, or test record node in the graph to submit an audited human disposition.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
