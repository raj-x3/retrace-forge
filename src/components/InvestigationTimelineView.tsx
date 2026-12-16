import type {
  EquipmentRecord,
  EvidenceArtifact,
  InvestigationGraphNodeSpec,
  InvestigationRecord,
  InvestigationTimelineEvent,
  JiraIssueLink,
} from '../domain/types';

interface InvestigationTimelineViewProps {
  investigation: InvestigationRecord;
  equipment?: EquipmentRecord;
  evidenceArtifacts: EvidenceArtifact[];
  jiraLinks: JiraIssueLink[];
  selectedMilestoneId: string;
  selectedNode?: InvestigationGraphNodeSpec;
  onSelectMilestone: (id: string) => void;
}

const TONE_INDICATOR: Record<
  InvestigationTimelineEvent['tone'],
  { border: string; fill: string; text: string }
> = {
  nominal: {
    border: 'border-[#347253]',
    fill: 'bg-[#347253]',
    text: 'text-[#347253]',
  },
  boundary: {
    border: 'border-[#315B72]',
    fill: 'bg-[#315B72]',
    text: 'text-[#315B72]',
  },
  exposure: {
    border: 'border-[#B83C35]',
    fill: 'bg-[#B83C35]',
    text: 'text-[#B83C35]',
  },
  discovery: {
    border: 'border-[#A96C20]',
    fill: 'bg-[#A96C20]',
    text: 'text-[#A96C20]',
  },
  review: {
    border: 'border-[#315B72]',
    fill: 'bg-[#315B72]',
    text: 'text-[#315B72]',
  },
};

export function InvestigationTimelineView({
  investigation,
  equipment,
  evidenceArtifacts,
  jiraLinks,
  selectedMilestoneId,
  selectedNode,
  onSelectMilestone,
}: InvestigationTimelineViewProps) {
  const milestones = investigation.timeline;
  const activeMilestone =
    milestones.find((m) => m.id === selectedMilestoneId) ??
    milestones[milestones.length - 1];

  const scopedArtifacts = evidenceArtifacts.filter(
    (a) =>
      a.equipmentId === investigation.equipmentId ||
      a.investigationId === investigation.investigationId
  );

  const scopedJira = jiraLinks.filter(
    (j) =>
      j.investigationId === investigation.investigationId ||
      investigation.linkedJiraKeys.includes(j.key)
  );

  if (!activeMilestone) {
    return (
      <div className="mt-5 rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] p-8 text-center text-xs text-[#555F58]">
        No chronological timeline events recorded for {investigation.investigationId}.
      </div>
    );
  }

  return (
    <div className="retrace-tab-enter mt-5 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-7">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-xs font-semibold text-[#202521]">
            Historical Calibration &amp; Usage Timeline
          </div>
          <span className="text-xs text-[#778078]">
            Select event to inspect source provenance
          </span>
        </div>

        <div className="relative rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] px-6 py-5">
          <div
            aria-hidden="true"
            className="retrace-timeline-line absolute top-8 bottom-8 left-[33px] w-px bg-[#DDE2DC]"
          />

          <ol className="relative space-y-1">
            {milestones.map((item, idx) => {
              const isSelected = item.id === activeMilestone.id;
              const tone = TONE_INDICATOR[item.tone];
              const eventCode = `EVT-${String(idx + 1).padStart(2, '0')}`;

              return (
                <li
                  key={item.id}
                  style={{ animationDelay: `${idx * 55}ms` }}
                  className="retrace-timeline-item relative pl-8"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-[5px] top-[18px] flex h-3 w-3 items-center justify-center rounded-full border bg-[#FFFFFF] transition-transform duration-150 ${
                      tone.border
                    } ${isSelected ? 'scale-125' : ''}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${tone.fill}`} />
                  </span>

                  <button
                    type="button"
                    onClick={() => onSelectMilestone(item.id)}
                    className={`w-full rounded-[4px] border p-3.5 text-left cursor-pointer transition-[background-color,border-color] duration-150 ${
                      isSelected
                        ? 'border-[#315B72]/45 bg-[#EAF1F4]/70'
                        : 'border-transparent bg-transparent hover:border-[#DDE2DC] hover:bg-[#F6F7F5]'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className={`font-mono-tabular text-[11px] font-semibold ${tone.text}`}>
                          {eventCode}
                        </span>
                        <span className="font-mono-tabular text-xs font-medium text-[#202521]">
                          {item.date} · {item.time}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[11px] font-medium text-[#315B72]">
                        {item.reference}
                      </span>
                    </div>

                    <h4 className="font-display mt-1.5 text-sm font-semibold text-[#202521]">
                      {item.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#555F58]">
                      {item.detail}
                    </p>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Contextual Evidence & Provenance Dossier */}
      <aside className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] p-6 lg:col-span-5">
        <div key={activeMilestone.id} className="retrace-inspector-swap">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#DDE2DC] pb-4">
            <div>
              <div className="font-mono-tabular text-[11px] font-medium text-[#555F58]">
                Investigation Dossier · {investigation.investigationId}
              </div>
              <h3 className="font-display mt-1 text-lg font-semibold text-[#202521]">
                Evidence &amp; Audit Provenance
              </h3>
            </div>
            <span className="text-xs font-semibold text-[#A96C20]">
              ▲ Human review active
            </span>
          </div>

          <dl className="mt-3 divide-y divide-[#DDE2DC] text-xs">
            <div className="py-3">
              <dt className="text-[#778078]">Selected event source</dt>
              <dd className="font-mono-tabular mt-1 text-[13px] font-medium text-[#202521]">
                {activeMilestone.reference}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-[#778078]">Relevant timestamp</dt>
              <dd className="font-mono-tabular mt-1 text-[13px] text-[#202521]">
                {activeMilestone.date} · {activeMilestone.time}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-[#778078]">Related equipment</dt>
              <dd className="font-mono-tabular mt-1 text-[13px] text-[#202521]">
                {investigation.equipmentId}
                {equipment ? ` · ${equipment.name} · S/N ${equipment.serialNumber}` : ''}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-[#778078]">Linked Jira issues ({scopedJira.length})</dt>
              <dd className="mt-2 divide-y divide-[#DDE2DC] rounded-[4px] border border-[#DDE2DC]">
                {scopedJira.map((ticket) => {
                  const highlighted = activeMilestone.linkedJira === ticket.key;
                  return (
                    <div
                      key={`${ticket.key}-${ticket.recordCode ?? 'inv'}`}
                      className={`flex items-center justify-between gap-4 px-3 py-2 text-xs transition-colors ${
                        highlighted ? 'bg-[#EAF1F4]' : 'bg-[#FFFFFF]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-tabular font-semibold text-[#315B72] shrink-0">
                          {ticket.key}
                        </span>
                        <span className="truncate text-[#202521]">{ticket.summary}</span>
                      </div>
                      <span className="font-mono-tabular text-[#555F58] shrink-0">
                        {ticket.status}
                      </span>
                    </div>
                  );
                })}
                {scopedJira.length === 0 && (
                  <div className="px-3 py-2 text-[#778078]">No Jira issues linked yet.</div>
                )}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-[#778078]">
                Registered evidence artifacts ({scopedArtifacts.length})
              </dt>
              <dd className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {scopedArtifacts.map((file) => {
                  const isFocused = activeMilestone.reference === file.fileName;
                  return (
                    <div
                      key={file.evidenceId}
                      className={`rounded-[4px] border px-3 py-2 text-xs transition-colors ${
                        isFocused
                          ? 'border-[#315B72] bg-[#EAF1F4]'
                          : 'border-[#DDE2DC] bg-[#F6F7F5]'
                      }`}
                    >
                      <div className="font-mono-tabular font-semibold text-[#202521] truncate">
                        {file.fileName}
                      </div>
                      <div className="mt-0.5 text-[#555F58]">
                        {file.role} · {file.size}
                      </div>
                    </div>
                  );
                })}
              </dd>
            </div>

            {selectedNode && (
              <div className="py-3">
                <dt className="text-[#778078]">
                  Review history ({selectedNode.code})
                </dt>
                <dd className="mt-2 space-y-2 text-xs">
                  {selectedNode.reviewHistory.map((entry, idx) => (
                    <div
                      key={entry.id ?? idx}
                      className="flex items-baseline justify-between gap-4"
                    >
                      <span className="text-[#202521]">
                        <span className="font-semibold">{entry.reviewer}:</span>{' '}
                        {entry.action}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#778078] shrink-0">
                        {entry.timestamp}
                      </span>
                    </div>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </aside>
    </div>
  );
}
