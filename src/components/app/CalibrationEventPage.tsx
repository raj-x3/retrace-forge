import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import type {
  CalibrationFailureEvent,
  CreateCalibrationFailureInput,
  EquipmentRecord,
  InvestigationRecord,
  UsageRecord,
} from '../../domain/types';
import { validateCalibrationEventInput } from '../../domain/validators';

interface CalibrationEventPageProps {
  equipment: EquipmentRecord[];
  usageRecords: UsageRecord[];
  calibrationEvents: CalibrationFailureEvent[];
  investigations: InvestigationRecord[];
  initialEquipmentId?: string | null;
  defaultActorName: string;
  onCreateCalibrationEvent: (
    input: CreateCalibrationFailureInput
  ) => Promise<{ event: CalibrationFailureEvent; investigation: InvestigationRecord }>;
  onOpenInvestigation: (investigationId: string) => void;
}

export function CalibrationEventPage({
  equipment,
  usageRecords,
  calibrationEvents,
  investigations,
  initialEquipmentId,
  defaultActorName,
  onCreateCalibrationEvent,
  onOpenInvestigation,
}: CalibrationEventPageProps) {
  const defaultEqId = initialEquipmentId || equipment[0]?.equipmentId || 'CAL-014';

  const [equipmentId, setEquipmentId] = useState(defaultEqId);
  const [discoveryDate, setDiscoveryDate] = useState('2026-12-12');
  const [affectedPeriodStart, setAffectedPeriodStart] = useState('2026-11-18');
  const [measuredDeviation, setMeasuredDeviation] = useState('');
  const [permittedDeviation, setPermittedDeviation] = useState('±0.005 mm');
  const [description, setDescription] = useState('');
  const [certificateRef, setCertificateRef] = useState('');
  const [inspectionDocRef, setInspectionDocRef] = useState('');
  const [additionalRefsText, setAdditionalRefsText] = useState('');
  const [createdBy, setCreatedBy] = useState(defaultActorName);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedEquipment = useMemo(
    () => equipment.find((e) => e.equipmentId === equipmentId) ?? equipment[0],
    [equipment, equipmentId]
  );

  // Live deterministic window match count preview so engineer sees matching scope before confirming
  const previewMatchCount = useMemo(() => {
    const startMs = Date.parse(`${affectedPeriodStart}T00:00:00.000Z`);
    const endMs = Date.parse(`${discoveryDate}T23:59:59.999Z`);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs > endMs) {
      return null;
    }
    return usageRecords.filter((u) => {
      if (u.equipmentId !== equipmentId) return false;
      const usedMs = Date.parse(
        /^\d{4}-\d{2}-\d{2}$/.test(u.usedAt) ? `${u.usedAt}T12:00:00.000Z` : u.usedAt
      );
      return Number.isFinite(usedMs) && usedMs >= startMs && usedMs <= endMs;
    }).length;
  }, [affectedPeriodStart, discoveryDate, equipmentId, usageRecords]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const additionalRefs = additionalRefsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Partial<CreateCalibrationFailureInput> = {
      equipmentId,
      discoveryDate,
      affectedPeriodStart,
      measuredDeviation,
      permittedDeviation,
      certificateRef,
      inspectionDocRef: inspectionDocRef || undefined,
      additionalRefs,
      description,
      createdBy,
    };

    const validation = validateCalibrationEventInput(payload);
    if (!validation.valid || !validation.data) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      const { investigation } = await onCreateCalibrationEvent(validation.data);
      onOpenInvestigation(investigation.investigationId);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to record calibration failure event.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="retrace-tab-enter space-y-6">
      <div className="border-b border-[#DDE2DC] pb-5">
        <h1 className="font-display text-[clamp(24px,2.4vw,32px)] font-semibold leading-[1.15] tracking-[-0.02em] text-[#202521]">
          Calibration Failure Events
        </h1>
        <p className="mt-1.5 max-w-[68ch] text-sm leading-[1.5] text-[#555F58]">
          Record an out-of-tolerance verification to deterministically reconstruct affected historical equipment usage and initiate human quality review.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Structured 3-Group Calibration Failure Event Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] lg:col-span-7"
        >
          <div className="border-b border-[#DDE2DC] px-6 py-4">
            <h2 className="font-display text-base font-semibold text-[#202521]">
              Record Calibration Failure Event
            </h2>
            <p className="mt-0.5 text-xs text-[#555F58]">
              ReTRACE will match persisted usage records exclusively for the selected instrument within the specified date window.
            </p>
          </div>

          {submitError && (
            <div className="mx-6 mt-4 rounded-[4px] border border-[#B83C35]/40 bg-[#B83C35]/10 px-4 py-3 text-xs font-medium text-[#B83C35]">
              {submitError}
            </div>
          )}

          <div className="divide-y divide-[#DDE2DC] text-xs">
            {/* Group 1: Equipment Identification */}
            <fieldset className="space-y-4 p-6">
              <legend className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[#315B72]">
                1. Equipment Identification
              </legend>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cf-eq" className="block font-semibold text-[#202521]">
                    Equipment ID
                  </label>
                  <select
                    id="cf-eq"
                    value={equipmentId}
                    onChange={(e) => setEquipmentId(e.target.value)}
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3 py-2 text-xs text-[#202521]"
                  >
                    {equipment.map((eq) => (
                      <option key={eq.equipmentId} value={eq.equipmentId}>
                        {eq.equipmentId} — {eq.name}
                      </option>
                    ))}
                  </select>
                  {errors.equipmentId && (
                    <p className="mt-1 text-[11px] text-[#B83C35]">{errors.equipmentId}</p>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-[#202521]">
                    Equipment name
                  </label>
                  <div className="mt-1 rounded-[4px] border border-[#DDE2DC] bg-[#F6F7F5] px-3 py-2 text-xs text-[#202521]">
                    {selectedEquipment?.name ?? '—'}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#202521]">
                  Assigned laboratory location
                </label>
                <div className="mt-1 rounded-[4px] border border-[#DDE2DC] bg-[#F6F7F5] px-3 py-2 text-xs text-[#555F58]">
                  {selectedEquipment?.location ?? '—'} (S/N{' '}
                  <span className="font-mono-tabular">
                    {selectedEquipment?.serialNumber ?? '—'}
                  </span>
                  )
                </div>
              </div>
            </fieldset>

            {/* Group 2: Failure Details */}
            <fieldset className="space-y-4 p-6">
              <legend className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[#315B72]">
                2. Failure Details &amp; Exposure Window
              </legend>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cf-start" className="block font-semibold text-[#202521]">
                    Suspected affected-period start
                  </label>
                  <input
                    id="cf-start"
                    type="date"
                    value={affectedPeriodStart}
                    onChange={(e) => setAffectedPeriodStart(e.target.value)}
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                  {errors.affectedPeriodStart && (
                    <p className="mt-1 text-[11px] text-[#B83C35]">
                      {errors.affectedPeriodStart}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cf-disc" className="block font-semibold text-[#202521]">
                    Failure discovery date
                  </label>
                  <input
                    id="cf-disc"
                    type="date"
                    value={discoveryDate}
                    onChange={(e) => setDiscoveryDate(e.target.value)}
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                  {errors.discoveryDate && (
                    <p className="mt-1 text-[11px] text-[#B83C35]">
                      {errors.discoveryDate}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cf-meas" className="block font-semibold text-[#202521]">
                    Measured deviation
                  </label>
                  <input
                    id="cf-meas"
                    type="text"
                    value={measuredDeviation}
                    onChange={(e) => setMeasuredDeviation(e.target.value)}
                    placeholder="+0.014 mm linear bias"
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                  {errors.measuredDeviation && (
                    <p className="mt-1 text-[11px] text-[#B83C35]">
                      {errors.measuredDeviation}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cf-perm" className="block font-semibold text-[#202521]">
                    Permitted deviation / limit
                  </label>
                  <input
                    id="cf-perm"
                    type="text"
                    value={permittedDeviation}
                    onChange={(e) => setPermittedDeviation(e.target.value)}
                    placeholder="±0.005 mm (ISO-3611)"
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                  {errors.permittedDeviation && (
                    <p className="mt-1 text-[11px] text-[#B83C35]">
                      {errors.permittedDeviation}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="cf-desc" className="block font-semibold text-[#202521]">
                  Failure description
                </label>
                <textarea
                  id="cf-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the out-of-tolerance verification finding and physical inspection conditions..."
                  className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                />
                {errors.description && (
                  <p className="mt-1 text-[11px] text-[#B83C35]">{errors.description}</p>
                )}
              </div>
            </fieldset>

            {/* Group 3: Supporting Evidence */}
            <fieldset className="space-y-4 p-6">
              <legend className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[#315B72]">
                3. Supporting Evidence
              </legend>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cf-cert" className="block font-semibold text-[#202521]">
                    Calibration certificate reference
                  </label>
                  <input
                    id="cf-cert"
                    type="text"
                    value={certificateRef}
                    onChange={(e) => setCertificateRef(e.target.value)}
                    placeholder="AsFound_Cert_Dec12.pdf"
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                  {errors.certificateRef && (
                    <p className="mt-1 text-[11px] text-[#B83C35]">
                      {errors.certificateRef}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cf-insp" className="block font-semibold text-[#202521]">
                    Prior inspection document
                  </label>
                  <input
                    id="cf-insp"
                    type="text"
                    value={inspectionDocRef}
                    onChange={(e) => setInspectionDocRef(e.target.value)}
                    placeholder="Prior_Check_Nov18.csv"
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cf-add" className="block font-semibold text-[#202521]">
                    Additional references (comma-separated)
                  </label>
                  <input
                    id="cf-add"
                    type="text"
                    value={additionalRefsText}
                    onChange={(e) => setAdditionalRefsText(e.target.value)}
                    placeholder="BenchLog.csv, GaugePhoto_01.jpg"
                    className="font-mono-tabular mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="cf-by" className="block font-semibold text-[#202521]">
                    Recorded by
                  </label>
                  <input
                    id="cf-by"
                    type="text"
                    value={createdBy}
                    onChange={(e) => setCreatedBy(e.target.value)}
                    className="mt-1 w-full rounded-[4px] border border-[#C8D0C9] px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DDE2DC] bg-[#F6F7F5] px-6 py-4">
            <div className="text-xs text-[#555F58]">
              {previewMatchCount === null ? (
                <span className="text-[#B83C35]">Invalid affected-period date range</span>
              ) : (
                <span>
                  Deterministic pre-check:{' '}
                  <span className="font-mono-tabular font-semibold text-[#202521]">
                    {previewMatchCount}
                  </span>{' '}
                  logged usage record(s) match {equipmentId} in this period.
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#254759] disabled:opacity-60"
            >
              {submitting
                ? 'Reconstructing...'
                : 'Record failure & reconstruct impact'}
            </button>
          </div>
        </form>

        {/* Recorded Calibration Failure Events History */}
        <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#DDE2DC] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#B83C35]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#202521]">
                Recorded Failure Events ({calibrationEvents.length})
              </h2>
            </div>
          </div>

          <div className="divide-y divide-[#DDE2DC]">
            {calibrationEvents.map((evt) => {
              const linkedInv = investigations.find((i) => i.eventId === evt.eventId);
              return (
                <div key={evt.eventId} className="p-5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-[#315B72]">
                      {evt.eventId} · {evt.equipmentId}
                    </span>
                    <span className="font-mono-tabular text-[#B83C35] font-semibold">
                      {evt.measuredDeviation}
                    </span>
                  </div>
                  <div className="mt-1 font-medium text-[#202521]">{evt.equipmentName}</div>
                  <div className="mt-1 font-mono-tabular text-[11px] text-[#778078]">
                    Window: {evt.affectedPeriodStart} to {evt.discoveryDate} · Limit{' '}
                    {evt.permittedDeviation}
                  </div>
                  <p className="mt-2 leading-relaxed text-[#555F58]">{evt.description}</p>
                  <div className="mt-2 font-mono-tabular text-[11px] text-[#555F58]">
                    Certificate: {evt.certificateRef} ·{' '}
                    <span className="text-[#778078]">
                      {evt.isDemoData ? 'Demo seed' : 'Live record'}
                    </span>
                  </div>
                  {linkedInv && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => onOpenInvestigation(linkedInv.investigationId)}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#315B72] cursor-pointer hover:underline"
                      >
                        <span>
                          Open {linkedInv.investigationId} ({linkedInv.matchingCriteria.matchedRecordCount}{' '}
                          matched)
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
