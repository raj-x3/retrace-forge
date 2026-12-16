import { useEffect, useRef, useState } from 'react';
import { ArrowRight, AlertTriangle, Plus } from 'lucide-react';
import {
  CALIBRATION_STATUS_META,
  INVESTIGATION_STATUS_META,
} from '../../domain/reconstructionEngine';
import type {
  EquipmentRecord,
  InvestigationRecord,
  OverviewMetrics,
  RuntimeContextInfo,
} from '../../domain/types';

interface OverviewPageProps {
  metrics: OverviewMetrics;
  investigations: InvestigationRecord[];
  equipment: EquipmentRecord[];
  runtime: RuntimeContextInfo;
  reducedMotion: boolean;
  onOpenInvestigation: (investigationId: string) => void;
  onOpenEquipment: (equipmentId: string) => void;
  onRecordCalibrationFailure: () => void;
  onNavigateEquipment: () => void;
}

export function OverviewPage({
  metrics,
  investigations,
  equipment,
  runtime,
  reducedMotion,
  onOpenInvestigation,
  onOpenEquipment,
  onRecordCalibrationFailure,
  onNavigateEquipment,
}: OverviewPageProps) {
  const [animatedMetrics, setAnimatedMetrics] = useState<OverviewMetrics>(metrics);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion || hasAnimatedRef.current) {
      setAnimatedMetrics(metrics);
      hasAnimatedRef.current = true;
      return;
    }
    hasAnimatedRef.current = true;
    const durationMs = 650;
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedMetrics({
        registeredEquipment: Math.round(metrics.registeredEquipment * eased),
        activeCalibrationExceptions: Math.round(metrics.activeCalibrationExceptions * eased),
        openInvestigations: Math.round(metrics.openInvestigations * eased),
        recordsAwaitingReview: Math.round(metrics.recordsAwaitingReview * eased),
      });
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [metrics, reducedMotion]);

  const exceptions = equipment.filter(
    (e) =>
      e.calibrationStatus === 'outside_tolerance' ||
      e.calibrationStatus === 'locked_out' ||
      e.calibrationStatus === 'due_soon'
  );

  return (
    <div className="retrace-tab-enter space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#DDE2DC] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-[clamp(24px,2.4vw,34px)] font-semibold leading-[1.15] tracking-[-0.02em] text-[#202521]">
            Investigation Overview
          </h1>
          <p className="mt-1.5 max-w-[65ch] text-sm leading-[1.5] text-[#555F58]">
            Monitor equipment exceptions and review potentially affected operational records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onNavigateEquipment}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
          >
            <span>Equipment registry</span>
          </button>
          <button
            type="button"
            onClick={onRecordCalibrationFailure}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#315B72] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#254759] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Record calibration failure</span>
          </button>
        </div>
      </div>

      {/* Compact Horizontal Key Metrics Strip (Hairline Divided) */}
      <section
        aria-label="Operational calibration summary"
        className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF]"
      >
        <div className="grid grid-cols-1 divide-y divide-[#DDE2DC] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
          <div className="px-5 py-4">
            <div className="font-mono-tabular text-2xl font-semibold tracking-[-0.02em] text-[#202521]">
              {animatedMetrics.registeredEquipment}
            </div>
            <div className="mt-1 text-xs text-[#555F58]">Registered equipment</div>
          </div>

          <div className="px-5 py-4">
            <div className="font-mono-tabular text-2xl font-semibold tracking-[-0.02em] text-[#B83C35]">
              {animatedMetrics.activeCalibrationExceptions}
            </div>
            <div className="mt-1 text-xs text-[#555F58]">Active calibration exceptions</div>
          </div>

          <div className="px-5 py-4">
            <div className="font-mono-tabular text-2xl font-semibold tracking-[-0.02em] text-[#315B72]">
              {animatedMetrics.openInvestigations}
            </div>
            <div className="mt-1 text-xs text-[#555F58]">Open investigations</div>
          </div>

          <div className="flex items-end justify-between gap-3 px-5 py-4">
            <div>
              <div className="font-mono-tabular text-2xl font-semibold tracking-[-0.02em] text-[#A96C20]">
                {animatedMetrics.recordsAwaitingReview}
              </div>
              <div className="mt-1 text-xs text-[#555F58]">Records awaiting review</div>
            </div>
            {runtime.demoDatasetLoaded && (
              <span className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-[#778078] whitespace-nowrap">
                Demo dataset
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Primary Section: Recent Investigations Table + Equipment Exceptions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Recent Investigations Table */}
        <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-[#DDE2DC] px-5 py-3.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#202521]">
                Recent Investigations
              </h2>
              <p className="mt-0.5 text-xs text-[#555F58]">
                Click an investigation to inspect affected records and evidence lineage.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[#778078] whitespace-nowrap">
              {investigations.length} total
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DDE2DC] bg-[#F6F7F5] text-[11px] font-semibold text-[#555F58]">
                <tr>
                  <th className="px-5 py-3">Investigation ID</th>
                  <th className="px-5 py-3">Equipment</th>
                  <th className="px-5 py-3">Failure discovered</th>
                  <th className="px-5 py-3">Potentially affected records</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Last updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DC]">
                {investigations.map((inv) => {
                  const statusMeta = INVESTIGATION_STATUS_META[inv.status];
                  const eq = equipment.find((e) => e.equipmentId === inv.equipmentId);
                  return (
                    <tr
                      key={inv.investigationId}
                      onClick={() => onOpenInvestigation(inv.investigationId)}
                      className="cursor-pointer transition-colors hover:bg-[#F3F5F2]"
                    >
                      <td className="px-5 py-3.5 align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenInvestigation(inv.investigationId);
                          }}
                          className="font-mono-tabular font-semibold text-[#315B72] hover:underline cursor-pointer"
                        >
                          {inv.investigationId}
                        </button>
                        <div className="mt-0.5 font-mono-tabular text-[10px] uppercase tracking-[0.05em] text-[#778078]">
                          {inv.isDemoData ? 'Demo seed' : 'Live record'}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 align-top">
                        <div className="font-mono-tabular font-medium text-[#202521]">
                          {inv.equipmentId}
                        </div>
                        <div className="mt-0.5 text-[#555F58]">
                          {eq?.name ?? 'Registered equipment'}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 align-top font-mono-tabular text-[#555F58] whitespace-nowrap">
                        {inv.matchingCriteria.discoveryDate}
                      </td>
                      <td className="px-5 py-3.5 align-top font-mono-tabular text-[#202521]">
                        <span>{inv.matchingCriteria.matchedRecordCount} matched</span>
                        {inv.incompleteItemIds.length > 0 && (
                          <div className="mt-0.5 text-[11px] text-[#A96C20]">
                            {inv.incompleteItemIds.length} incomplete evidence
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 align-top whitespace-nowrap">
                        <span className={`font-semibold ${statusMeta.textClass}`}>
                          {statusMeta.glyph} {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-top font-mono-tabular text-[#778078] whitespace-nowrap">
                        {inv.updatedAt.slice(0, 10)}
                      </td>
                    </tr>
                  );
                })}
                {investigations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-[#555F58]">
                      No investigations recorded. Log a calibration failure event to run historical reconstruction.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Equipment Exceptions Panel */}
        <section className="rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] lg:col-span-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#DDE2DC] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#A96C20]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[#202521]">
                Equipment Exceptions
              </h2>
            </div>
            <span className="font-mono-tabular text-xs text-[#778078]">
              {exceptions.length} flagged
            </span>
          </div>

          <div className="divide-y divide-[#DDE2DC]">
            {exceptions.map((eq) => {
              const meta = CALIBRATION_STATUS_META[eq.calibrationStatus];
              const relatedInv = investigations.find(
                (i) => i.equipmentId === eq.equipmentId
              );
              return (
                <div key={eq.equipmentId} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[#315B72]">
                      {eq.equipmentId}
                    </span>
                    <span className={`text-xs font-semibold ${meta.textClass}`}>
                      {meta.glyph} {meta.label}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-[#202521]">{eq.name}</div>
                  <div className="mt-0.5 text-xs text-[#555F58]">{eq.location}</div>
                  <div className="mt-2 font-mono-tabular text-[11px] text-[#778078]">
                    S/N {eq.serialNumber} · Last verified {eq.lastCalibrationDate} ·{' '}
                    {eq.isDemoData ? 'Demo seed' : 'Live record'}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenEquipment(eq.equipmentId)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#315B72] cursor-pointer hover:underline"
                    >
                      <span>Equipment details</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                    {relatedInv && (
                      <button
                        type="button"
                        onClick={() => onOpenInvestigation(relatedInv.investigationId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#202521] cursor-pointer hover:text-[#315B72] hover:underline"
                      >
                        <span>Open {relatedInv.investigationId}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {exceptions.length === 0 && (
              <div className="px-5 py-8 text-center text-xs text-[#555F58]">
                All registered instruments are within calibration tolerance.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
