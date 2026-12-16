import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Bell, FolderKanban, RotateCcw, User } from 'lucide-react';
import type { EquipmentRecord, InvestigationRecord, RuntimeContextInfo } from '../../domain/types';

export type AppSection =
  | 'overview'
  | 'equipment'
  | 'calibration-events'
  | 'investigations'
  | 'evidence';

interface AppShellProps {
  activeSection: AppSection;
  breadcrumbDetail?: string;
  runtime: RuntimeContextInfo;
  exceptions: EquipmentRecord[];
  openInvestigations: InvestigationRecord[];
  isStandaloneForge: boolean;
  onSelectSection: (section: AppSection) => void;
  onOpenInvestigation: (investigationId: string) => void;
  onOpenEquipment: (equipmentId: string) => void;
  onRequestResetDemo: () => void;
  onReturnToLab?: () => void;
  children: ReactNode;
}

const NAV_TABS: { key: AppSection; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'equipment', label: 'Equipment' },
  { key: 'calibration-events', label: 'Calibration Events' },
  { key: 'investigations', label: 'Investigations' },
  { key: 'evidence', label: 'Evidence' },
];

export function AppShell({
  activeSection,
  breadcrumbDetail,
  runtime,
  exceptions,
  openInvestigations,
  isStandaloneForge,
  onSelectSection,
  onOpenInvestigation,
  onOpenEquipment,
  onRequestResetDemo,
  onReturnToLab,
  children,
}: AppShellProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [notifOpen]);

  const activeSectionLabel =
    NAV_TABS.find((t) => t.key === activeSection)?.label ?? 'Overview';

  const pendingItemsCount = openInvestigations.reduce(
    (sum, inv) =>
      sum +
      inv.items.filter(
        (i) => i.status === 'pending_review' || i.status === 'retest_required'
      ).length,
    0
  );

  const alertCount = exceptions.length + (pendingItemsCount > 0 ? 1 : 0);

  return (
    <div className="min-h-full bg-[#F6F7F5] text-[#202521]">
      {/* Compact Primary Enterprise Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#DDE2DC] bg-[#FFFFFF]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 md:px-10">
          {/* Left: Brand + Breadcrumb */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectSection('overview')}
              className="font-display text-sm font-semibold tracking-[0.18em] text-[#202521] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72]"
            >
              RETRACE
            </button>

            <span className="hidden sm:inline text-[#C8D0C9]" aria-hidden="true">
              /
            </span>

            <nav
              aria-label="Breadcrumb"
              className="hidden sm:flex min-w-0 items-center gap-2 text-xs text-[#555F58]"
            >
              <button
                type="button"
                onClick={() => onSelectSection(activeSection)}
                className="truncate font-medium text-[#202521] cursor-pointer hover:text-[#315B72]"
              >
                {activeSectionLabel}
              </button>
              {breadcrumbDetail && (
                <>
                  <span className="text-[#C8D0C9]" aria-hidden="true">
                    /
                  </span>
                  <span className="font-mono-tabular truncate text-[#315B72] font-medium">
                    {breadcrumbDetail}
                  </span>
                </>
              )}
            </nav>
          </div>

          {/* Right: Project Context, Mode Disclosure, Notifications, User, Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden lg:flex items-center gap-2 border-r border-[#DDE2DC] pr-3 text-xs text-[#555F58]">
              <FolderKanban className="h-3.5 w-3.5 text-[#315B72] shrink-0" aria-hidden="true" />
              <span className="font-mono-tabular font-medium text-[#202521] whitespace-nowrap">
                {runtime.projectKey}
              </span>
              <span className="text-[#778078] whitespace-nowrap">
                {runtime.environment === 'forge'
                  ? 'Forge Jira Context'
                  : runtime.demoDatasetLoaded
                    ? 'Demo dataset · Preview adapter'
                    : 'Preview adapter'}
              </span>
            </div>

            {/* Notification Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Active exceptions and review notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative inline-flex items-center gap-1.5 rounded-[4px] border border-[#DDE2DC] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EFF1EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
              >
                <Bell className="h-3.5 w-3.5 text-[#555F58]" aria-hidden="true" />
                <span className="font-mono-tabular text-[11px] font-semibold text-[#A96C20]">
                  {alertCount}
                </span>
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Workspace alerts"
                  style={{ transformOrigin: 'top right' }}
                  className="retrace-popover-enter absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] shadow-lg z-50"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#DDE2DC] px-4 py-2.5">
                    <span className="text-xs font-semibold text-[#202521] truncate">
                      Exceptions &amp; Pending Reviews
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#778078] shrink-0">
                      {pendingItemsCount} {pendingItemsCount === 1 ? 'item' : 'items'} open
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#DDE2DC]">
                    {exceptions.map((eq) => (
                      <button
                        key={eq.equipmentId}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onOpenEquipment(eq.equipmentId);
                        }}
                        className="w-full px-4 py-3 text-left cursor-pointer transition-colors hover:bg-[#F3F5F2]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-semibold text-[#B83C35] truncate min-w-0">
                            ▲ {eq.equipmentId}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#778078] shrink-0">
                            {eq.lastCalibrationDate}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-[#202521] truncate" title={eq.name}>
                          {eq.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#555F58] truncate" title={eq.location}>
                          {eq.location}
                        </div>
                      </button>
                    ))}
                    {openInvestigations.map((inv) => (
                      <button
                        key={inv.investigationId}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onOpenInvestigation(inv.investigationId);
                        }}
                        className="w-full px-4 py-3 text-left cursor-pointer transition-colors hover:bg-[#F3F5F2]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-semibold text-[#315B72] truncate min-w-0">
                            {inv.investigationId}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#A96C20] shrink-0">
                            {inv.matchingCriteria.matchedRecordCount} matched
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-[#555F58] truncate" title={inv.title}>
                          {inv.title}
                        </div>
                      </button>
                    ))}
                    {exceptions.length === 0 && openInvestigations.length === 0 && (
                      <div className="px-4 py-6 text-center text-xs text-[#778078]">
                        No active calibration exceptions.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#555F58]">
              <User className="h-3.5 w-3.5 text-[#778078]" aria-hidden="true" />
              <span className="whitespace-nowrap">{runtime.userDisplayName}</span>
            </div>

            <button
              type="button"
              onClick={onRequestResetDemo}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset demo</span>
            </button>

            {!isStandaloneForge && onReturnToLab && (
              <button
                type="button"
                onClick={onReturnToLab}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8D0C9] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Return to 3D lab</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Horizontal Module Navigation Bar */}
        <div className="border-t border-[#DDE2DC] bg-[#FAFBF8]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 overflow-x-auto px-4 sm:px-6 md:px-10">
            <nav
              aria-label="ReTRACE Application Modules"
              className="flex items-center gap-1 sm:gap-2"
            >
              {NAV_TABS.map((tab) => {
                const active = activeSection === tab.key;
                const badgeCount =
                  tab.key === 'equipment'
                    ? exceptions.length
                    : tab.key === 'investigations'
                      ? pendingItemsCount
                      : 0;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    data-testid={`nav-tab-${tab.key}`}
                    onClick={() => onSelectSection(tab.key)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#315B72] ${
                      active
                        ? 'text-[#315B72]'
                        : 'text-[#555F58] hover:text-[#202521]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {badgeCount > 0 && (
                      <span
                        className={`font-mono-tabular rounded-[3px] px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
                          tab.key === 'equipment'
                            ? 'bg-[#FDF1F0] text-[#B83C35]'
                            : 'bg-[#FAF3E8] text-[#A96C20]'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1.5 bottom-0 left-1.5 h-[2px] bg-[#315B72]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {runtime.demoDatasetLoaded && (
              <span className="hidden md:inline font-mono-tabular text-[11px] text-[#778078] whitespace-nowrap shrink-0">
                Demonstration dataset loaded · Resettable
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full min-w-0 max-w-[1440px] px-4 py-6 sm:px-6 md:px-10 md:py-7">
        {children}
      </main>
    </div>
  );
}
