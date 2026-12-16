import { useMemo, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { REVIEW_STATUS_META } from '../domain/reconstructionEngine';
import type {
  InvestigationItem,
  ReviewStatus,
  SubmitReviewDecisionInput,
} from '../domain/types';
import { validateReviewDecisionInput } from '../domain/validators';

type SortField = 'code' | 'type' | 'date' | 'equipment' | 'status';
type SortDirection = 'asc' | 'desc';

interface InvestigationRecordsViewProps {
  investigationId: string;
  defaultReviewer: string;
  items: InvestigationItem[];
  selectedItemId: string | null;
  statusFilter: 'all' | ReviewStatus;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onFilterChange: (filter: 'all' | ReviewStatus) => void;
  onSelectAndInspectGraph: (itemId: string) => void;
  onSelectItem: (itemId: string) => void;
  onSubmitReviewDecision: (input: SubmitReviewDecisionInput) => Promise<void>;
}

const STATUS_RANK: Record<ReviewStatus, number> = {
  quarantined: 1,
  retest_required: 2,
  under_review: 3,
  pending_review: 4,
  cleared: 5,
};

const PAGE_SIZE = 10;

export function InvestigationRecordsView({
  investigationId,
  defaultReviewer,
  items,
  selectedItemId,
  statusFilter,
  searchQuery,
  onSearchChange,
  onFilterChange,
  onSelectAndInspectGraph,
  onSelectItem,
  onSubmitReviewDecision,
}: InvestigationRecordsViewProps) {
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  const [reviewItem, setReviewItem] = useState<InvestigationItem | null>(null);
  const [decision, setDecision] = useState<ReviewStatus>('under_review');
  const [reviewer, setReviewer] = useState(defaultReviewer);
  const [reason, setReason] = useState('');
  const [supportingEvidence, setSupportingEvidence] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'date' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const filteredAndSortedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = items.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.usageId.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.equipmentId.toLowerCase().includes(q) ||
        (r.jiraIssueKey?.toLowerCase().includes(q) ?? false) ||
        r.sourceReference.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') cmp = a.code.localeCompare(b.code);
      else if (sortField === 'type') cmp = a.categoryLabel.localeCompare(b.categoryLabel);
      else if (sortField === 'date') cmp = a.usedAt.localeCompare(b.usedAt);
      else if (sortField === 'equipment') cmp = a.equipmentId.localeCompare(b.equipmentId);
      else if (sortField === 'status') cmp = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [items, searchQuery, sortDir, sortField, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredAndSortedItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openReviewModal = (item: InvestigationItem) => {
    setReviewItem(item);
    setDecision(item.status);
    setReviewer(defaultReviewer);
    setSupportingEvidence(
      item.sourceReference !== 'Missing source reference' ? item.sourceReference : ''
    );
    setReason('');
    setErrors({});
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewItem) return;
    const payload: SubmitReviewDecisionInput = {
      investigationId,
      itemId: reviewItem.itemId,
      decision,
      reviewer,
      reason,
      supportingEvidence,
    };
    const validation = validateReviewDecisionInput(payload);
    if (!validation.valid || !validation.data) {
      setErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitReviewDecision(validation.data);
      setReviewItem(null);
    } catch (err) {
      setErrors({
        reason: err instanceof Error ? err.message : 'Unable to save review decision.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 text-[#778078]" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#315B72]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#315B72]" aria-hidden="true" />
    );
  };

  return (
    <div className="retrace-tab-enter mt-5 rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DDE2DC] px-5 py-4 lg:flex-row lg:items-center">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#778078]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setPage(1);
            }}
            placeholder="Filter record ID, Jira key, or source..."
            aria-label="Filter affected work records"
            className="w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] py-2 pl-9 pr-3 text-xs text-[#202521] placeholder:text-[#778078] focus:border-[#315B72] focus:outline-2 focus:outline-offset-0 focus:outline-[#315B72]/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-[4px] border border-[#DDE2DC] bg-[#EFF1EE] p-1">
          {(
            [
              ['all', 'All'],
              ['pending_review', 'Pending'],
              ['under_review', 'Under investigation'],
              ['quarantined', 'Quarantined'],
              ['retest_required', 'Retest'],
              ['cleared', 'Cleared'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                onFilterChange(key);
                setPage(1);
              }}
              className={`rounded-[3px] px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                statusFilter === key
                  ? 'bg-[#315B72] text-white'
                  : 'text-[#555F58] hover:text-[#202521]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#DDE2DC] bg-[#F6F7F5] text-[11px] font-semibold text-[#555F58]">
            <tr>
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('code')}
                  className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                >
                  <span>Record ID</span>
                  {renderSortIcon('code')}
                </button>
              </th>
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('type')}
                  className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                >
                  <span>Record type</span>
                  {renderSortIcon('type')}
                </button>
              </th>
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('equipment')}
                  className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                >
                  <span>Equipment</span>
                  {renderSortIcon('equipment')}
                </button>
              </th>
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('date')}
                  className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                >
                  <span>Usage date</span>
                  {renderSortIcon('date')}
                </button>
              </th>
              <th className="px-5 py-3">Linked Jira issue</th>
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('status')}
                  className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                >
                  <span>Review status</span>
                  {renderSortIcon('status')}
                </button>
              </th>
              <th className="px-5 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDE2DC]">
            {pagedItems.map((rec) => {
              const meta = REVIEW_STATUS_META[rec.status];
              const isSelected = rec.itemId === selectedItemId;
              return (
                <tr
                  key={rec.itemId}
                  onClick={() => onSelectItem(rec.itemId)}
                  className={`cursor-pointer transition-colors duration-150 ${
                    isSelected ? 'bg-[#EAF1F4]/65' : 'hover:bg-[#F3F5F2]'
                  }`}
                >
                  <td className="px-5 py-3.5 align-top">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAndInspectGraph(rec.itemId);
                        }}
                        className="font-mono-tabular font-semibold text-[#315B72] hover:underline cursor-pointer"
                      >
                        {rec.code}
                      </button>
                      <span className="font-mono-tabular text-[11px] text-[#778078]">
                        {rec.usageId}
                      </span>
                    </div>
                    <div className="mt-0.5 max-w-[320px] font-medium text-[#202521] line-clamp-2" title={rec.title}>
                      {rec.title}
                    </div>
                    {rec.incompleteData && (
                      <div className="mt-0.5 text-[11px] font-medium text-[#A96C20]">
                        ▲ Incomplete source evidence
                      </div>
                    )}
                    {rec.duplicateWarning && (
                      <div className="mt-0.5 text-[11px] font-medium text-[#A96C20]">
                        ▲ {rec.duplicateWarning}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 align-top text-[#555F58] whitespace-nowrap">
                    {rec.categoryLabel}
                  </td>
                  <td className="px-5 py-3.5 align-top font-mono-tabular text-[#202521] whitespace-nowrap">
                    {rec.equipmentId}
                  </td>
                  <td className="px-5 py-3.5 align-top font-mono-tabular text-[#555F58] whitespace-nowrap">
                    {rec.date}
                  </td>
                  <td className="px-5 py-3.5 align-top font-mono-tabular text-[#315B72] whitespace-nowrap">
                    {rec.jiraIssueKey || '—'}
                  </td>
                  <td className="px-5 py-3.5 align-top whitespace-nowrap">
                    <span className={`font-semibold ${meta.textClass}`}>
                      {meta.glyph} {meta.label}
                    </span>
                  </td>
                  <td
                    className="px-5 py-3.5 align-top whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openReviewModal(rec)}
                      className="rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#202521] cursor-pointer transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4] hover:text-[#315B72]"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              );
            })}
            {pagedItems.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-[#555F58]">
                  No investigation records match the current filter criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE2DC] bg-[#FAFBF8] px-5 py-3 text-xs text-[#555F58]">
        <span className="font-mono-tabular">
          Showing {filteredAndSortedItems.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
          {Math.min(safePage * PAGE_SIZE, filteredAndSortedItems.length)} of{' '}
          {filteredAndSortedItems.length} {filteredAndSortedItems.length === 1 ? 'record' : 'records'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-1 font-medium text-[#202521] cursor-pointer disabled:opacity-45 disabled:cursor-default"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Prev</span>
          </button>
          <span className="font-mono-tabular px-2">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-1 font-medium text-[#202521] cursor-pointer disabled:opacity-45 disabled:cursor-default"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Human Review Decision Modal */}
      {reviewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-review-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setReviewItem(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#202521]/40 p-4 backdrop-blur-[1px]"
        >
          <div className="retrace-modal-enter w-full max-w-md rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#DDE2DC] px-5 py-4">
              <div>
                <h3
                  id="record-review-title"
                  className="font-display text-base font-semibold text-[#202521]"
                >
                  Human Review — {reviewItem.code}
                </h3>
                <p className="mt-0.5 text-xs text-[#555F58]">{reviewItem.title}</p>
              </div>
              <button
                type="button"
                aria-label="Close review dialog"
                onClick={() => setReviewItem(null)}
                className="rounded-[4px] p-1 text-[#555F58] cursor-pointer hover:bg-[#EFF1EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4 p-5 text-xs">
              <div>
                <label htmlFor="rec-rev-decision" className="block font-semibold text-[#202521]">
                  Disposition decision
                </label>
                <select
                  id="rec-rev-decision"
                  value={decision}
                  onChange={(e) => setDecision(e.target.value as ReviewStatus)}
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-2 text-xs"
                >
                  <option value="pending_review">Pending review</option>
                  <option value="under_review">Under investigation</option>
                  <option value="quarantined">Quarantined</option>
                  <option value="retest_required">Requires retesting</option>
                  <option value="cleared">Verified and cleared</option>
                </select>
              </div>

              <div>
                <label htmlFor="rec-rev-name" className="block font-semibold text-[#202521]">
                  Reviewer identity
                </label>
                <input
                  id="rec-rev-name"
                  type="text"
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {errors.reviewer && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{errors.reviewer}</p>
                )}
              </div>

              <div>
                <label htmlFor="rec-rev-ev" className="block font-semibold text-[#202521]">
                  Supporting evidence reference
                </label>
                <input
                  id="rec-rev-ev"
                  type="text"
                  value={supportingEvidence}
                  onChange={(e) => setSupportingEvidence(e.target.value)}
                  placeholder="CMM_Export.csv or Calibration_Check.pdf"
                  className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {errors.supportingEvidence && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">
                    {errors.supportingEvidence}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="rec-rev-reason" className="block font-semibold text-[#202521]">
                  Engineering reason / notes
                </label>
                <textarea
                  id="rec-rev-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Document rationale for clearing, quarantining, or requiring retesting..."
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {errors.reason && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{errors.reason}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#DDE2DC] pt-4">
                <button
                  type="button"
                  onClick={() => setReviewItem(null)}
                  className="rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#202521] cursor-pointer hover:bg-[#EFF1EE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#254759] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
