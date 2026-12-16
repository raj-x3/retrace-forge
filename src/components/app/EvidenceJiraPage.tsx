import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Search,
} from 'lucide-react';
import type {
  CreateJiraIssueInput,
  EquipmentRecord,
  EvidenceArtifact,
  InvestigationRecord,
  JiraIssueLink,
  JiraOperationResult,
  RuntimeContextInfo,
} from '../../domain/types';

interface EvidenceJiraPageProps {
  runtime: RuntimeContextInfo;
  evidenceArtifacts: EvidenceArtifact[];
  investigations: InvestigationRecord[];
  equipment: EquipmentRecord[];
  jiraLinks: JiraIssueLink[];
  onSearchJira: (query: string, projectKey: string) => Promise<JiraOperationResult>;
  onLinkJiraIssue: (params: {
    issueKey: string;
    investigationId: string;
    recordCode?: string;
  }) => Promise<JiraOperationResult>;
  onCreateJiraIssue: (input: CreateJiraIssueInput) => Promise<JiraOperationResult>;
  onOpenInvestigation: (investigationId: string) => void;
}

export function EvidenceJiraPage({
  runtime,
  evidenceArtifacts,
  investigations,
  equipment,
  jiraLinks,
  onSearchJira,
  onLinkJiraIssue,
  onCreateJiraIssue,
  onOpenInvestigation,
}: EvidenceJiraPageProps) {
  const activeInv = investigations[0];
  const [selectedInvestigationId, setSelectedInvestigationId] = useState<string>(
    activeInv?.investigationId ?? ''
  );

  // Jira Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchProject, setSearchProject] = useState(runtime.projectKey);
  const [searchResults, setSearchResults] = useState<JiraIssueLink[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Link Issue
  const [linkKey, setLinkKey] = useState('');
  const [linkRecordCode, setLinkRecordCode] = useState('');

  // Create Issue
  const [createProjectKey, setCreateProjectKey] = useState(runtime.projectKey);
  const [createIssueType, setCreateIssueType] = useState('Task');
  const [createSummary, setCreateSummary] = useState(
    activeInv
      ? `${activeInv.equipmentId} calibration drift impact investigation (${activeInv.investigationId})`
      : 'Calibration drift impact investigation'
  );
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [jiraFeedback, setJiraFeedback] = useState<JiraOperationResult | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const currentInvestigation =
    investigations.find((i) => i.investigationId === selectedInvestigationId) ??
    investigations[0];

  const incompleteRecords = investigations.flatMap((inv) =>
    inv.items
      .filter((item) => item.incompleteData)
      .map((item) => ({ investigationId: inv.investigationId, item }))
  );

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setJiraFeedback(null);
    const res = await onSearchJira(searchQuery, searchProject);
    setSearching(false);
    if (res.ok && res.issues) {
      setSearchResults(res.issues);
    } else {
      setJiraFeedback(res);
    }
  };

  const handleLinkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentInvestigation) return;
    setBusyAction(true);
    setJiraFeedback(null);
    const res = await onLinkJiraIssue({
      issueKey: linkKey,
      investigationId: currentInvestigation.investigationId,
      recordCode: linkRecordCode || undefined,
    });
    setBusyAction(false);
    setJiraFeedback(res);
    if (res.ok) {
      setLinkKey('');
      setLinkRecordCode('');
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentInvestigation) return;
    setBusyAction(true);
    setJiraFeedback(null);
    const res = await onCreateJiraIssue({
      investigationId: currentInvestigation.investigationId,
      projectKey: createProjectKey,
      issueType: createIssueType,
      summary: createSummary,
      selectedItemIds,
    });
    setBusyAction(false);
    setJiraFeedback(res);
  };

  const toggleItemSelection = (itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  return (
    <div className="retrace-tab-enter space-y-6">
      <div className="border-b border-[#DDE2DC] pb-5">
        <h1 className="font-display text-[clamp(24px,2.4vw,32px)] font-semibold leading-[1.15] tracking-[-0.02em] text-[#202521]">
          Evidence &amp; Jira Traceability
        </h1>
        <p className="mt-1.5 max-w-[68ch] text-sm leading-[1.5] text-[#555F58]">
          Verify source calibration artifacts, audit incomplete evidence gaps, and coordinate corrective work via Atlassian Jira.
        </p>
      </div>

      {/* Explicit Environment Disclosure Banner */}
      {runtime.environment === 'preview' ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-[4px] border border-[#A96C20]/40 bg-[#A96C20]/8 px-4 py-3 text-xs text-[#202521] sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <span className="font-semibold text-[#A96C20]">
              Preview Adapter Mode:
            </span>{' '}
            Jira REST API calls execute through the local preview adapter here and do not create live issues on an Atlassian Jira site until deployed with{' '}
            <span className="font-mono-tabular font-medium">forge deploy</span> and installed onto Jira.
          </div>
          <span className="font-mono-tabular text-[11px] text-[#555F58] whitespace-nowrap shrink-0">
            Live API: @forge/api v3
          </span>
        </div>
      ) : (
        <div
          role="status"
          className="rounded-[4px] border border-[#347253]/40 bg-[#347253]/8 px-4 py-3 text-xs text-[#202521]"
        >
          <span className="font-semibold text-[#347253]">Connected Forge Jira Context:</span>{' '}
          Authenticated via Atlassian Forge user context for project{' '}
          <span className="font-mono-tabular font-semibold">{runtime.projectKey}</span>.
        </div>
      )}

      {jiraFeedback && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-[4px] border px-4 py-3 text-xs ${
            !jiraFeedback.ok
              ? 'border-[#B83C35]/45 bg-[#B83C35]/10 text-[#B83C35]'
              : jiraFeedback.verified
                ? 'border-[#347253]/45 bg-[#347253]/10 text-[#202521]'
                : 'border-[#A96C20]/45 bg-[#A96C20]/10 text-[#202521]'
          }`}
        >
          {!jiraFeedback.ok ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B83C35]" />
          ) : (
            <CheckCircle2
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                jiraFeedback.verified ? 'text-[#347253]' : 'text-[#A96C20]'
              }`}
            />
          )}
          <div>
            {!jiraFeedback.ok ? (
              <span className="font-semibold">{jiraFeedback.error}</span>
            ) : jiraFeedback.verified ? (
              <span>
                Verified Jira issue <strong className="font-mono-tabular">{jiraFeedback.issue?.key}</strong> via Forge Jira REST API v3.
              </span>
            ) : (
              <span>
                <strong>Preview Adapter Only:</strong> Recorded draft link{' '}
                <strong className="font-mono-tabular">{jiraFeedback.issue?.key}</strong> locally. Real Jira issue creation requires running inside an installed Jira Forge project page.
              </span>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Evidence Artifacts & Incomplete Source Warnings */}
        <div className="space-y-6 lg:col-span-6">
          <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]">
            <div className="flex items-center justify-between border-b border-[#DDE2DC] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#315B72]" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-[#202521]">
                  Registered Evidence Artifacts ({evidenceArtifacts.length})
                </h2>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#778078]">
                Verified provenance
              </span>
            </div>

            <div className="divide-y divide-[#DDE2DC]">
              {evidenceArtifacts.map((artifact) => {
                const eq = equipment.find((e) => e.equipmentId === artifact.equipmentId);
                return (
                  <div key={artifact.evidenceId} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold text-[#315B72]">
                        {artifact.fileName}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#778078]">
                        {artifact.size}
                      </span>
                    </div>
                    <div className="mt-1 font-medium text-[#202521]">{artifact.title}</div>
                    <div className="mt-0.5 text-[#555F58]">
                      {artifact.equipmentId} {eq ? `(${eq.name})` : ''} · {artifact.role} ·{' '}
                      {artifact.sourceSystem}
                    </div>
                    <div className="mt-1 font-mono-tabular text-[11px] text-[#778078]">
                      Recorded {artifact.uploadedAt} ·{' '}
                      {artifact.isDemoData ? 'Demo seed' : 'Live record'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]">
            <div className="flex items-center justify-between border-b border-[#DDE2DC] px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-[#202521]">
                Incomplete Source Evidence Audit ({incompleteRecords.length})
              </h2>
              <span className="font-mono-tabular text-[11px] text-[#A96C20]">
                Flagged automatically
              </span>
            </div>
            <div className="divide-y divide-[#DDE2DC]">
              {incompleteRecords.map(({ investigationId, item }) => (
                <div key={item.itemId} className="px-5 py-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-[#202521]">
                      {item.code} ({item.usageId})
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenInvestigation(investigationId)}
                      className="font-mono-tabular font-semibold text-[#315B72] cursor-pointer hover:underline"
                    >
                      Open {investigationId}
                    </button>
                  </div>
                  <ul className="mt-1.5 space-y-0.5 text-[#A96C20]">
                    {item.missingEvidenceFlags.map((flag, i) => (
                      <li key={i}>▲ {flag}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {incompleteRecords.length === 0 && (
                <div className="px-5 py-6 text-center text-xs text-[#555F58]">
                  All matched investigation records carry source and evidence references.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Jira Integration Panel */}
        <div className="space-y-6 lg:col-span-6">
          {/* Linked Jira Issues */}
          <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]">
            <div className="flex items-center justify-between border-b border-[#DDE2DC] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#315B72]" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-[#202521]">
                  Linked Jira Issues ({jiraLinks.length})
                </h2>
              </div>
              <select
                aria-label="Target investigation for Jira actions"
                value={selectedInvestigationId}
                onChange={(e) => setSelectedInvestigationId(e.target.value)}
                className="font-mono-tabular rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-1 text-xs"
              >
                {investigations.map((inv) => (
                  <option key={inv.investigationId} value={inv.investigationId}>
                    {inv.investigationId} ({inv.equipmentId})
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-[#DDE2DC]">
              {jiraLinks.map((link) => (
                <div key={`${link.key}-${link.recordCode ?? 'inv'}`} className="px-5 py-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-[#315B72]">
                        {link.key}
                      </span>
                      {link.recordCode && (
                        <span className="font-mono-tabular text-[11px] text-[#555F58]">
                          · {link.recordCode}
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        link.mode === 'forge_jira_api'
                          ? 'text-[#347253]'
                          : 'text-[#A96C20]'
                      }`}
                    >
                      {link.mode === 'forge_jira_api'
                        ? '● Verified Jira'
                        : link.isDemoData
                          ? '○ Demo seed'
                          : '○ Preview adapter'}
                    </span>
                  </div>
                  <div className="mt-1 font-medium text-[#202521]">{link.summary}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#778078]">
                    <span>
                      {link.issueType} · {link.status} · {link.linkedBy}
                    </span>
                    <span className="font-mono-tabular">{link.linkedAt}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Search & Link Existing Jira Issue */}
          <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] p-5 text-xs space-y-4">
            <h3 className="font-display text-sm font-semibold text-[#202521]">
              Search &amp; Link Existing Jira Issue
            </h3>

            <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={searchProject}
                onChange={(e) => setSearchProject(e.target.value.toUpperCase())}
                placeholder="Project (QA)"
                aria-label="Jira project key filter"
                className="font-mono-tabular w-24 rounded-[4px] border border-[#C8D0C9] px-2.5 py-2 text-xs"
              />
              <div className="relative flex-1 min-w-[160px]">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#778078]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Jira key or summary..."
                  aria-label="Search Jira issues"
                  className="w-full rounded-[4px] border border-[#C8D0C9] py-2 pl-8 pr-3 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#202521] cursor-pointer hover:border-[#315B72] hover:bg-[#EAF1F4]"
              >
                {searching ? 'Searching...' : 'Search Jira'}
              </button>
            </form>

            {searchResults && (
              <div className="divide-y divide-[#DDE2DC] rounded-[4px] border border-[#DDE2DC] bg-[#F6F7F5]">
                {searchResults.map((res) => (
                  <div
                    key={res.key}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-tabular font-semibold text-[#315B72]">
                        {res.key}
                      </span>{' '}
                      <span className="text-[#202521]">{res.summary}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLinkKey(res.key)}
                      className="shrink-0 font-semibold text-[#315B72] cursor-pointer hover:underline"
                    >
                      Select
                    </button>
                  </div>
                ))}
                {searchResults.length === 0 && (
                  <div className="px-3 py-3 text-center text-[#555F58]">
                    No matching issues returned.
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={handleLinkSubmit}
              className="grid grid-cols-1 gap-3 border-t border-[#DDE2DC] pt-4 sm:grid-cols-3"
            >
              <div>
                <label htmlFor="jira-link-key" className="block font-semibold text-[#202521]">
                  Jira issue key
                </label>
                <input
                  id="jira-link-key"
                  type="text"
                  value={linkKey}
                  onChange={(e) => setLinkKey(e.target.value.toUpperCase())}
                  placeholder="QA-1408"
                  className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="jira-link-rec" className="block font-semibold text-[#202521]">
                  Work record (optional)
                </label>
                <input
                  id="jira-link-rec"
                  type="text"
                  value={linkRecordCode}
                  onChange={(e) => setLinkRecordCode(e.target.value.toUpperCase())}
                  placeholder="WO-4839"
                  className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-2.5 py-2 text-xs"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busyAction || !linkKey.trim()}
                  className="w-full rounded-[4px] bg-[#315B72] px-3 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#254759] disabled:opacity-50"
                >
                  Link to investigation
                </button>
              </div>
            </form>
          </section>

          {/* Create Jira Investigation Issue */}
          <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] p-5 text-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#202521]">
                Create Jira Investigation Issue
              </h3>
              <ExternalLink className="h-3.5 w-3.5 text-[#778078]" aria-hidden="true" />
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="cj-proj" className="block font-semibold text-[#202521]">
                    Project key
                  </label>
                  <input
                    id="cj-proj"
                    type="text"
                    value={createProjectKey}
                    onChange={(e) => setCreateProjectKey(e.target.value.toUpperCase())}
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="cj-type" className="block font-semibold text-[#202521]">
                    Issue type
                  </label>
                  <select
                    id="cj-type"
                    value={createIssueType}
                    onChange={(e) => setCreateIssueType(e.target.value)}
                    className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-2 text-xs"
                  >
                    <option value="Task">Task</option>
                    <option value="Bug">Bug</option>
                    <option value="Story">Story</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cj-sum" className="block font-semibold text-[#202521]">
                  Issue summary
                </label>
                <input
                  id="cj-sum"
                  type="text"
                  value={createSummary}
                  onChange={(e) => setCreateSummary(e.target.value)}
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-2.5 py-2 text-xs"
                />
              </div>

              {currentInvestigation && currentInvestigation.items.length > 0 && (
                <div>
                  <div className="font-semibold text-[#202521]">
                    Include affected records in Jira issue description (
                    {selectedItemIds.length || 'top 12'})
                  </div>
                  <div className="mt-1.5 max-h-32 overflow-y-auto rounded-[4px] border border-[#DDE2DC] bg-[#F6F7F5] p-2 space-y-1">
                    {currentInvestigation.items.slice(0, 12).map((item) => (
                      <label
                        key={item.itemId}
                        className="flex items-center gap-2 cursor-pointer text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={selectedItemIds.includes(item.itemId)}
                          onChange={() => toggleItemSelection(item.itemId)}
                        />
                        <span className="font-mono-tabular font-semibold text-[#315B72]">
                          {item.code}
                        </span>
                        <span className="truncate text-[#555F58]">{item.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busyAction}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#254759] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {runtime.environment === 'forge'
                    ? 'Create Jira issue'
                    : 'Create preview Jira draft'}
                </span>
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
