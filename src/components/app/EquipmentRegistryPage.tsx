import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Edit3,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  CALIBRATION_STATUS_META,
  INVESTIGATION_STATUS_META,
} from '../../domain/reconstructionEngine';
import type {
  CalibrationStatus,
  CreateUsageRecordInput,
  EquipmentRecord,
  InvestigationRecord,
  RegisterEquipmentInput,
  UsageRecord,
  UsageRecordType,
} from '../../domain/types';
import {
  validateEquipmentInput,
  validateUsageRecordInput,
} from '../../domain/validators';

interface EquipmentRegistryPageProps {
  equipment: EquipmentRecord[];
  usageRecords: UsageRecord[];
  investigations: InvestigationRecord[];
  selectedEquipmentId: string | null;
  onSelectEquipment: (equipmentId: string | null) => void;
  onRegisterEquipment: (input: RegisterEquipmentInput) => Promise<void>;
  onUpdateEquipment: (input: RegisterEquipmentInput) => Promise<void>;
  onRecordUsage: (input: CreateUsageRecordInput) => Promise<{
    duplicateDetected: boolean;
    missingEvidence: boolean;
  }>;
  onOpenInvestigation: (investigationId: string) => void;
  onStartFailureEvent: (equipmentId: string) => void;
}

type EqSortField = 'id' | 'name' | 'lastCal' | 'nextCal' | 'status';

export function EquipmentRegistryPage({
  equipment,
  usageRecords,
  investigations,
  selectedEquipmentId,
  onSelectEquipment,
  onRegisterEquipment,
  onUpdateEquipment,
  onRecordUsage,
  onOpenInvestigation,
  onStartFailureEvent,
}: EquipmentRegistryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CalibrationStatus>('all');
  const [sortField, setSortField] = useState<EqSortField>('id');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [modalMode, setModalMode] = useState<'closed' | 'register' | 'edit'>('closed');
  const [formState, setFormState] = useState<RegisterEquipmentInput>({
    equipmentId: '',
    name: '',
    type: '',
    manufacturer: '',
    serialNumber: '',
    location: '',
    calibrationStatus: 'verified',
    lastCalibrationDate: '2026-12-01',
    nextCalibrationDate: '2027-06-01',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Usage Record Modal State
  const [usageModalOpen, setUsageModalOpen] = useState(false);
  const [usageForm, setUsageForm] = useState<{
    recordType: UsageRecordType;
    usedAt: string;
    workOrderId: string;
    batchId: string;
    jiraIssueKey: string;
    sourceReference: string;
    evidenceReferencesText: string;
    operator: string;
    measurementValue: string;
    unitCount: string;
    description: string;
  }>({
    recordType: 'work_order',
    usedAt: '2026-12-01T10:30:00Z',
    workOrderId: '',
    batchId: '',
    jiraIssueKey: '',
    sourceReference: '',
    evidenceReferencesText: '',
    operator: '',
    measurementValue: '',
    unitCount: '',
    description: '',
  });
  const [usageErrors, setUsageErrors] = useState<Record<string, string>>({});
  const [usageBanner, setUsageBanner] = useState<string | null>(null);

  const selectedEquipment = useMemo(
    () => equipment.find((e) => e.equipmentId === selectedEquipmentId) ?? null,
    [equipment, selectedEquipmentId]
  );

  const toggleSort = (field: EqSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const filteredEquipment = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows = equipment.filter((e) => {
      if (statusFilter !== 'all' && e.calibrationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        e.equipmentId.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.type.toLowerCase().includes(q) ||
        e.serialNumber.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q)
      );
    });

    return [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'id') cmp = a.equipmentId.localeCompare(b.equipmentId);
      else if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'lastCal')
        cmp = a.lastCalibrationDate.localeCompare(b.lastCalibrationDate);
      else if (sortField === 'nextCal')
        cmp = a.nextCalibrationDate.localeCompare(b.nextCalibrationDate);
      else if (sortField === 'status')
        cmp = a.calibrationStatus.localeCompare(b.calibrationStatus);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [equipment, searchQuery, sortDir, sortField, statusFilter]);

  const openRegisterModal = () => {
    setFormState({
      equipmentId: '',
      name: '',
      type: '',
      manufacturer: '',
      serialNumber: '',
      location: '',
      calibrationStatus: 'verified',
      lastCalibrationDate: '2026-12-01',
      nextCalibrationDate: '2027-06-01',
    });
    setFormErrors({});
    setSubmitError(null);
    setModalMode('register');
  };

  const openEditModal = (eq: EquipmentRecord) => {
    setFormState({
      equipmentId: eq.equipmentId,
      name: eq.name,
      type: eq.type,
      manufacturer: eq.manufacturer,
      serialNumber: eq.serialNumber,
      location: eq.location,
      calibrationStatus: eq.calibrationStatus,
      lastCalibrationDate: eq.lastCalibrationDate,
      nextCalibrationDate: eq.nextCalibrationDate,
    });
    setFormErrors({});
    setSubmitError(null);
    setModalMode('edit');
  };

  const handleEquipmentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateEquipmentInput(formState);
    if (!validation.valid || !validation.data) {
      setFormErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      if (modalMode === 'register') {
        await onRegisterEquipment(validation.data);
      } else {
        await onUpdateEquipment(validation.data);
      }
      setModalMode('closed');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save equipment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUsageSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEquipment) return;

    const evidenceRefs = usageForm.evidenceReferencesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Partial<CreateUsageRecordInput> = {
      equipmentId: selectedEquipment.equipmentId,
      recordType: usageForm.recordType,
      usedAt: usageForm.usedAt,
      workOrderId: usageForm.workOrderId || undefined,
      batchId: usageForm.batchId || undefined,
      jiraIssueKey: usageForm.jiraIssueKey || undefined,
      sourceReference: usageForm.sourceReference,
      evidenceReferences: evidenceRefs,
      operator: usageForm.operator || undefined,
      measurementValue: usageForm.measurementValue || undefined,
      unitCount: usageForm.unitCount || undefined,
      description: usageForm.description,
    };

    const validation = validateUsageRecordInput(payload);
    if (!validation.valid || !validation.data) {
      setUsageErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    setUsageBanner(null);
    try {
      const res = await onRecordUsage(validation.data);
      const flags: string[] = [];
      if (res.duplicateDetected) flags.push('potential duplicate work/date entry flagged');
      if (res.missingEvidence) flags.push('missing source or evidence reference flagged');
      setUsageBanner(
        flags.length > 0
          ? `Usage record persisted (${flags.join('; ')}).`
          : 'Usage record persisted to equipment log.'
      );
      setUsageModalOpen(false);
      setUsageErrors({});
      setUsageForm({
        recordType: 'work_order',
        usedAt: '2026-12-01T10:30:00Z',
        workOrderId: '',
        batchId: '',
        jiraIssueKey: '',
        sourceReference: '',
        evidenceReferencesText: '',
        operator: '',
        measurementValue: '',
        unitCount: '',
        description: '',
      });
    } catch (err) {
      setUsageErrors({
        description: err instanceof Error ? err.message : 'Unable to save usage record.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderSortIcon = (field: EqSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 text-[#778078]" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#315B72]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#315B72]" aria-hidden="true" />
    );
  };

  // EQUIPMENT DETAIL VIEW
  if (selectedEquipment) {
    const statusMeta = CALIBRATION_STATUS_META[selectedEquipment.calibrationStatus];
    const linkedUsage = usageRecords
      .filter((u) => u.equipmentId === selectedEquipment.equipmentId)
      .sort((a, b) => b.usedAt.localeCompare(a.usedAt));
    const linkedInvestigations = investigations.filter(
      (i) => i.equipmentId === selectedEquipment.equipmentId
    );

    return (
      <div className="retrace-tab-enter space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DDE2DC] pb-5 md:flex-row md:items-end">
          <div>
            <button
              type="button"
              onClick={() => {
                setUsageBanner(null);
                onSelectEquipment(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315B72] cursor-pointer hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to equipment registry</span>
            </button>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <h1 className="font-display text-2xl font-semibold text-[#202521]">
                <span className="font-mono-tabular text-[#315B72]">
                  {selectedEquipment.equipmentId}
                </span>{' '}
                {selectedEquipment.name}
              </h1>
              <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
                {statusMeta.glyph} {statusMeta.label}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#555F58]">
              {selectedEquipment.type} · {selectedEquipment.manufacturer} · S/N{' '}
              <span className="font-mono-tabular">{selectedEquipment.serialNumber}</span>
              {selectedEquipment.isDemoData && (
                <span className="font-mono-tabular ml-2 text-[10.5px] uppercase tracking-[0.06em] text-[#778078]">
                  · Demo seed
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openEditModal(selectedEquipment)}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4]"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit equipment</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setUsageErrors({});
                setUsageModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log usage record</span>
            </button>
            <button
              type="button"
              onClick={() => onStartFailureEvent(selectedEquipment.equipmentId)}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#315B72] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#254759]"
            >
              <span>Record calibration failure</span>
            </button>
          </div>
        </div>

        {usageBanner && (
          <div className="rounded-[4px] border border-[#315B72]/35 bg-[#EAF1F4] px-4 py-3 text-xs font-medium text-[#202521]">
            {usageBanner}
          </div>
        )}

        {/* Identity Metadata Strip */}
        <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] px-5 py-4">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <dt className="text-[11px] text-[#778078]">Location</dt>
              <dd className="mt-0.5 text-xs font-medium text-[#202521]">
                {selectedEquipment.location}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#778078]">Serial number</dt>
              <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#202521]">
                {selectedEquipment.serialNumber}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#778078]">Manufacturer</dt>
              <dd className="mt-0.5 text-xs font-medium text-[#202521]">
                {selectedEquipment.manufacturer}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#778078]">Last calibration</dt>
              <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#202521]">
                {selectedEquipment.lastCalibrationDate}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#778078]">Next scheduled calibration</dt>
              <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#202521]">
                {selectedEquipment.nextCalibrationDate}
              </dd>
            </div>
          </dl>
        </section>

        {/* Calibration History + Linked Investigations */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] lg:col-span-7">
            <div className="border-b border-[#DDE2DC] px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-[#202521]">
                Calibration History
              </h2>
            </div>
            <div className="divide-y divide-[#DDE2DC]">
              {selectedEquipment.calibrationHistory.map((entry) => (
                <div key={entry.id} className="px-5 py-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-[#202521]">
                      {entry.date}
                    </span>
                    <span
                      className={`font-semibold ${
                        entry.result === 'out_of_tolerance'
                          ? 'text-[#B83C35]'
                          : entry.result === 'intermediate_check'
                            ? 'text-[#315B72]'
                            : 'text-[#347253]'
                      }`}
                    >
                      {entry.result === 'out_of_tolerance'
                        ? '▲ Out of tolerance'
                        : entry.result === 'intermediate_check'
                          ? '◇ Intermediate verification'
                          : '● Pass'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono-tabular text-[#555F58]">
                    Observed: {entry.observedDeviation} · Limit: {entry.permittedTolerance} · Ref:{' '}
                    {entry.certificateRef}
                  </div>
                  <p className="mt-1 text-[#555F58]">{entry.notes}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] lg:col-span-5">
            <div className="border-b border-[#DDE2DC] px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-[#202521]">
                Associated Investigations ({linkedInvestigations.length})
              </h2>
            </div>
            <div className="divide-y divide-[#DDE2DC]">
              {linkedInvestigations.map((inv) => {
                const meta = INVESTIGATION_STATUS_META[inv.status];
                return (
                  <div key={inv.investigationId} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenInvestigation(inv.investigationId)}
                        className="font-mono-tabular font-semibold text-[#315B72] cursor-pointer hover:underline"
                      >
                        {inv.investigationId}
                      </button>
                      <span className={`font-semibold ${meta.textClass}`}>
                        {meta.glyph} {meta.label}
                      </span>
                    </div>
                    <div className="mt-1 text-[#202521] font-medium">{inv.title}</div>
                    <div className="mt-1 font-mono-tabular text-[#555F58]">
                      Window: {inv.matchingCriteria.affectedPeriodStart} to{' '}
                      {inv.matchingCriteria.discoveryDate} ·{' '}
                      {inv.matchingCriteria.matchedRecordCount} matched records
                    </div>
                  </div>
                );
              })}
              {linkedInvestigations.length === 0 && (
                <div className="px-5 py-6 text-center text-xs text-[#555F58]">
                  No calibration failure investigations linked to {selectedEquipment.equipmentId}.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Linked Operational Usage Records */}
        <section className="min-w-0 overflow-hidden rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]">
          <div className="flex items-center justify-between gap-3 border-b border-[#DDE2DC] px-5 py-3.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#202521]">
                Equipment Usage Records ({linkedUsage.length})
              </h2>
              <p className="mt-0.5 text-xs text-[#555F58]">
                Persistent operational work orders, batches, and test logs referencing{' '}
                {selectedEquipment.equipmentId}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUsageModalOpen(true)}
              className="rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#202521] whitespace-nowrap cursor-pointer hover:border-[#315B72] hover:bg-[#EAF1F4]"
            >
              + Log usage
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DDE2DC] bg-[#F6F7F5] text-[11px] font-semibold text-[#555F58]">
                <tr>
                  <th className="px-5 py-3">Usage ID</th>
                  <th className="px-5 py-3">Type / Reference</th>
                  <th className="px-5 py-3">Used at</th>
                  <th className="px-5 py-3">Jira</th>
                  <th className="px-5 py-3">Source &amp; Evidence</th>
                  <th className="px-5 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DC]">
                {linkedUsage.map((u) => {
                  const missing = !u.sourceReference.trim() || u.evidenceReferences.length === 0;
                  return (
                    <tr key={u.usageId} className="hover:bg-[#F3F5F2]">
                      <td className="px-5 py-3 font-mono-tabular font-semibold text-[#315B72] whitespace-nowrap">
                        <div>{u.usageId}</div>
                        <div className="mt-0.5 text-[10px] font-normal uppercase tracking-[0.05em] text-[#778078]">
                          {u.isDemoData ? 'Demo seed' : 'Live record'}
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="font-mono-tabular font-medium text-[#202521]">
                          {u.workOrderId || u.batchId || 'Log entry'}
                        </div>
                        <div className="text-[11px] text-[#778078]">{u.recordType}</div>
                      </td>
                      <td className="px-5 py-3 font-mono-tabular text-[#555F58] whitespace-nowrap">
                        {u.usedAt.slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="px-5 py-3 font-mono-tabular text-[#315B72] whitespace-nowrap">
                        {u.jiraIssueKey || '—'}
                      </td>
                      <td className="px-5 py-3 font-mono-tabular">
                        {missing ? (
                          <span className="text-[#A96C20] font-semibold">
                            ▲ Incomplete evidence
                          </span>
                        ) : (
                          <span className="text-[#555F58]">{u.sourceReference}</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-[#202521] max-w-md">{u.description}</td>
                    </tr>
                  );
                })}
                {linkedUsage.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-[#555F58]">
                      No operational usage records logged for {selectedEquipment.equipmentId} yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Log Usage Record Modal */}
        {usageModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="log-usage-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !submitting) setUsageModalOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#202521]/40 p-4 backdrop-blur-[1px]"
          >
            <div className="retrace-modal-enter w-full max-w-lg rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] shadow-xl">
              <div className="flex items-center justify-between border-b border-[#DDE2DC] px-5 py-4">
                <h2 id="log-usage-title" className="font-display text-base font-semibold text-[#202521]">
                  Log Equipment Usage — {selectedEquipment.equipmentId}
                </h2>
                <button
                  type="button"
                  aria-label="Close usage dialog"
                  onClick={() => setUsageModalOpen(false)}
                  className="rounded-[4px] p-1 text-[#555F58] cursor-pointer hover:bg-[#EFF1EE]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleUsageSubmit} className="space-y-4 p-5 text-xs">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="usage-type" className="block font-semibold text-[#202521]">
                      Record type
                    </label>
                    <select
                      id="usage-type"
                      value={usageForm.recordType}
                      onChange={(e) =>
                        setUsageForm((p) => ({
                          ...p,
                          recordType: e.target.value as UsageRecordType,
                        }))
                      }
                      className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-2 text-xs text-[#202521]"
                    >
                      <option value="work_order">Work order</option>
                      <option value="batch">Production batch</option>
                      <option value="test_record">Test record</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="usage-usedAt" className="block font-semibold text-[#202521]">
                      Usage timestamp (ISO)
                    </label>
                    <input
                      id="usage-usedAt"
                      type="text"
                      value={usageForm.usedAt}
                      onChange={(e) =>
                        setUsageForm((p) => ({ ...p, usedAt: e.target.value }))
                      }
                      className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                      placeholder="2026-12-01T10:30:00Z"
                    />
                    {usageErrors.usedAt && (
                      <p className="mt-1 text-[11px] text-[#B83C35]">{usageErrors.usedAt}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="usage-wo" className="block font-semibold text-[#202521]">
                      Work order ID
                    </label>
                    <input
                      id="usage-wo"
                      type="text"
                      value={usageForm.workOrderId}
                      onChange={(e) =>
                        setUsageForm((p) => ({ ...p, workOrderId: e.target.value }))
                      }
                      placeholder="WO-4895"
                      className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                    />
                    {usageErrors.workOrderId && (
                      <p className="mt-1 text-[11px] text-[#B83C35]">
                        {usageErrors.workOrderId}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="usage-batch" className="block font-semibold text-[#202521]">
                      Batch ID
                    </label>
                    <input
                      id="usage-batch"
                      type="text"
                      value={usageForm.batchId}
                      onChange={(e) =>
                        setUsageForm((p) => ({ ...p, batchId: e.target.value }))
                      }
                      placeholder="LOT-220A"
                      className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="usage-jira" className="block font-semibold text-[#202521]">
                      Jira issue key
                    </label>
                    <input
                      id="usage-jira"
                      type="text"
                      value={usageForm.jiraIssueKey}
                      onChange={(e) =>
                        setUsageForm((p) => ({ ...p, jiraIssueKey: e.target.value }))
                      }
                      placeholder="QA-1410"
                      className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                    />
                    {usageErrors.jiraIssueKey && (
                      <p className="mt-1 text-[11px] text-[#B83C35]">
                        {usageErrors.jiraIssueKey}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="usage-source" className="block font-semibold text-[#202521]">
                      Source reference
                    </label>
                    <input
                      id="usage-source"
                      type="text"
                      value={usageForm.sourceReference}
                      onChange={(e) =>
                        setUsageForm((p) => ({ ...p, sourceReference: e.target.value }))
                      }
                      placeholder="Traveler_WO4895.pdf"
                      className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="usage-ev" className="block font-semibold text-[#202521]">
                      Evidence references (comma-separated)
                    </label>
                    <input
                      id="usage-ev"
                      type="text"
                      value={usageForm.evidenceReferencesText}
                      onChange={(e) =>
                        setUsageForm((p) => ({
                          ...p,
                          evidenceReferencesText: e.target.value,
                        }))
                      }
                      placeholder="ShiftLog.csv, CMM_Export.csv"
                      className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="usage-desc" className="block font-semibold text-[#202521]">
                    Operational description
                  </label>
                  <textarea
                    id="usage-desc"
                    rows={3}
                    value={usageForm.description}
                    onChange={(e) =>
                      setUsageForm((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Dimensional inspection performed on manifold bore assembly..."
                    className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                  {usageErrors.description && (
                    <p className="mt-1 text-[11px] text-[#B83C35]">
                      {usageErrors.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-[#DDE2DC] pt-4">
                  <button
                    type="button"
                    onClick={() => setUsageModalOpen(false)}
                    className="rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#202521] cursor-pointer hover:bg-[#EFF1EE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#254759] disabled:opacity-60"
                  >
                    {submitting ? 'Saving...' : 'Save usage record'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Reuse Edit Modal inside Detail View */}
        {modalMode !== 'closed' && renderEquipmentModal()}
      </div>
    );
  }

  function renderEquipmentModal() {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="eq-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget && !submitting) setModalMode('closed');
        }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#202521]/40 p-4 backdrop-blur-[1px]"
      >
        <div className="retrace-modal-enter w-full max-w-lg rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] shadow-xl">
          <div className="flex items-center justify-between border-b border-[#DDE2DC] px-5 py-4">
            <h2 id="eq-modal-title" className="font-display text-base font-semibold text-[#202521]">
              {modalMode === 'register'
                ? 'Register Calibration Equipment'
                : `Edit Equipment — ${formState.equipmentId}`}
            </h2>
            <button
              type="button"
              aria-label="Close equipment dialog"
              onClick={() => setModalMode('closed')}
              className="rounded-[4px] p-1 text-[#555F58] cursor-pointer hover:bg-[#EFF1EE]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleEquipmentSubmit} className="space-y-4 p-5 text-xs">
            {submitError && (
              <div className="rounded-[4px] border border-[#B83C35]/40 bg-[#B83C35]/10 px-3 py-2 text-[#B83C35] font-medium">
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="eq-id" className="block font-semibold text-[#202521]">
                  Equipment ID
                </label>
                <input
                  id="eq-id"
                  type="text"
                  disabled={modalMode === 'edit'}
                  value={formState.equipmentId}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      equipmentId: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="CAL-021"
                  className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs disabled:bg-[#EFF1EE]"
                />
                {formErrors.equipmentId && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{formErrors.equipmentId}</p>
                )}
              </div>

              <div>
                <label htmlFor="eq-serial" className="block font-semibold text-[#202521]">
                  Serial number
                </label>
                <input
                  id="eq-serial"
                  type="text"
                  value={formState.serialNumber}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, serialNumber: e.target.value }))
                  }
                  placeholder="SN-90412"
                  className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {formErrors.serialNumber && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{formErrors.serialNumber}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="eq-name" className="block font-semibold text-[#202521]">
                Equipment name
              </label>
              <input
                id="eq-name"
                type="text"
                value={formState.name}
                onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
                placeholder="Precision Laser Bore Gauge (10–25 mm)"
                className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
              />
              {formErrors.name && (
                <p className="mt-1 text-[11px] text-[#B83C35]">{formErrors.name}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="eq-type" className="block font-semibold text-[#202521]">
                  Instrument type
                </label>
                <input
                  id="eq-type"
                  type="text"
                  value={formState.type}
                  onChange={(e) => setFormState((p) => ({ ...p, type: e.target.value }))}
                  placeholder="Laser Bore Gauge"
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {formErrors.type && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{formErrors.type}</p>
                )}
              </div>

              <div>
                <label htmlFor="eq-mfg" className="block font-semibold text-[#202521]">
                  Manufacturer
                </label>
                <input
                  id="eq-mfg"
                  type="text"
                  value={formState.manufacturer}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, manufacturer: e.target.value }))
                  }
                  placeholder="Mitutoyo"
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {formErrors.manufacturer && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{formErrors.manufacturer}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="eq-loc" className="block font-semibold text-[#202521]">
                  Location
                </label>
                <input
                  id="eq-loc"
                  type="text"
                  value={formState.location}
                  onChange={(e) => setFormState((p) => ({ ...p, location: e.target.value }))}
                  placeholder="Bay 02 · Metrology Cell"
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {formErrors.location && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{formErrors.location}</p>
                )}
              </div>

              <div>
                <label htmlFor="eq-status" className="block font-semibold text-[#202521]">
                  Calibration status
                </label>
                <select
                  id="eq-status"
                  value={formState.calibrationStatus}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      calibrationStatus: e.target.value as CalibrationStatus,
                    }))
                  }
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-2 text-xs"
                >
                  <option value="verified">Verified active</option>
                  <option value="due_soon">Calibration due soon</option>
                  <option value="outside_tolerance">Outside tolerance</option>
                  <option value="locked_out">Locked out</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="eq-lastCal" className="block font-semibold text-[#202521]">
                  Last calibration (YYYY-MM-DD)
                </label>
                <input
                  id="eq-lastCal"
                  type="date"
                  value={formState.lastCalibrationDate}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, lastCalibrationDate: e.target.value }))
                  }
                  className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {formErrors.lastCalibrationDate && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">
                    {formErrors.lastCalibrationDate}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="eq-nextCal" className="block font-semibold text-[#202521]">
                  Next scheduled calibration
                </label>
                <input
                  id="eq-nextCal"
                  type="date"
                  value={formState.nextCalibrationDate}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, nextCalibrationDate: e.target.value }))
                  }
                  className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {formErrors.nextCalibrationDate && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">
                    {formErrors.nextCalibrationDate}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#DDE2DC] pt-4">
              <button
                type="button"
                onClick={() => setModalMode('closed')}
                className="rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#202521] cursor-pointer hover:bg-[#EFF1EE]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#254759] disabled:opacity-60"
              >
                {submitting
                  ? 'Saving...'
                  : modalMode === 'register'
                    ? 'Register equipment'
                    : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // EQUIPMENT REGISTRY TABLE VIEW
  return (
    <div className="retrace-tab-enter space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DDE2DC] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-[clamp(24px,2.4vw,32px)] font-semibold leading-[1.15] tracking-[-0.02em] text-[#202521]">
            Equipment Registry
          </h1>
          <p className="mt-1.5 text-sm text-[#555F58]">
            Manage calibrated inspection instruments, serial numbers, locations, and operational usage history.
          </p>
        </div>

        <button
          type="button"
          onClick={openRegisterModal}
          className="inline-flex items-center gap-1.5 self-start md:self-auto rounded-[4px] bg-[#315B72] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#254759]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Register equipment</span>
        </button>
      </div>

      <section className="min-w-0 overflow-hidden rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]">
        {/* Search & Calibration Status Filter */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#DDE2DC] px-5 py-4 md:flex-row md:items-center">
          <div className="relative w-full max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#778078]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, name, serial, or location..."
              aria-label="Search registered equipment"
              className="w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] py-2 pl-9 pr-3 text-xs text-[#202521] placeholder:text-[#778078] focus:border-[#315B72] focus:outline-2 focus:outline-offset-0 focus:outline-[#315B72]/25"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-[4px] border border-[#DDE2DC] bg-[#EFF1EE] p-1">
            {(
              [
                ['all', 'All'],
                ['verified', 'Verified'],
                ['due_soon', 'Due soon'],
                ['outside_tolerance', 'Outside tolerance'],
                ['locked_out', 'Locked out'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-[3px] px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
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

        {/* Registry Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DDE2DC] bg-[#F6F7F5] text-[11px] font-semibold text-[#555F58]">
              <tr>
                <th className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('id')}
                    className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                  >
                    <span>Equipment ID</span>
                    {renderSortIcon('id')}
                  </button>
                </th>
                <th className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                  >
                    <span>Equipment name</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('lastCal')}
                    className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                  >
                    <span>Last calibration</span>
                    {renderSortIcon('lastCal')}
                  </button>
                </th>
                <th className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('nextCal')}
                    className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                  >
                    <span>Next calibration</span>
                    {renderSortIcon('nextCal')}
                  </button>
                </th>
                <th className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#202521]"
                  >
                    <span>Current status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2DC]">
              {filteredEquipment.map((eq) => {
                const meta = CALIBRATION_STATUS_META[eq.calibrationStatus];
                return (
                  <tr
                    key={eq.equipmentId}
                    onClick={() => onSelectEquipment(eq.equipmentId)}
                    className="cursor-pointer transition-colors hover:bg-[#F3F5F2]"
                  >
                    <td className="px-5 py-3.5 align-top font-mono-tabular font-semibold text-[#315B72] whitespace-nowrap">
                      <div>{eq.equipmentId}</div>
                      <div className="mt-0.5 text-[10px] font-normal uppercase tracking-[0.05em] text-[#778078]">
                        {eq.isDemoData ? 'Demo seed' : 'Live record'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 align-top max-w-[260px]">
                      <div className="font-medium text-[#202521] truncate" title={eq.name}>
                        {eq.name}
                      </div>
                      <div
                        className="mt-0.5 font-mono-tabular text-[11px] text-[#778078] truncate"
                        title={`S/N ${eq.serialNumber} · ${eq.manufacturer}`}
                      >
                        S/N {eq.serialNumber} · {eq.manufacturer}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 align-top text-[#555F58] whitespace-nowrap">
                      {eq.type}
                    </td>
                    <td className="px-5 py-3.5 align-top text-[#555F58] max-w-[200px] truncate" title={eq.location}>
                      {eq.location}
                    </td>
                    <td className="px-5 py-3.5 align-top font-mono-tabular text-[#555F58] whitespace-nowrap">
                      {eq.lastCalibrationDate}
                    </td>
                    <td className="px-5 py-3.5 align-top font-mono-tabular text-[#555F58] whitespace-nowrap">
                      {eq.nextCalibrationDate}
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
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectEquipment(eq.equipmentId)}
                          className="font-semibold text-[#315B72] cursor-pointer hover:underline"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(eq)}
                          className="font-medium text-[#555F58] cursor-pointer hover:text-[#202521] hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredEquipment.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-[#555F58]">
                    No equipment matches your filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalMode !== 'closed' && renderEquipmentModal()}
    </div>
  );
}
