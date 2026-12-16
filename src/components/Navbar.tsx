import type { TransitionPhase } from '../scene/transitionStateMachine';

interface NavbarProps {
  progress: number;
  inDashboard: boolean;
  transitionPhase: TransitionPhase;
  onNavigateLab: (targetProgress: number) => void;
  onLaunchApp: () => void;
  onOpenManifest: () => void;
}

export function Navbar({
  progress,
  inDashboard,
  transitionPhase,
  onNavigateLab,
  onLaunchApp,
  onOpenManifest,
}: NavbarProps) {
  if (inDashboard) {
    return null;
  }

  const isRevealing = transitionPhase === 'APPLICATION_REVEAL';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 h-14 border-b border-[#DDE1DC] bg-[#FFFFFF] text-[#202521] transition-opacity duration-300 ${
        isRevealing ? 'opacity-95' : 'opacity-100'
      }`}
    >
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-6 md:px-10">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateLab(0);
          }}
          className="font-display text-base font-semibold tracking-[0.18em] text-[#202521] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72]"
        >
          RETRACE
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#515A55]"
        >
          <button
            type="button"
            onClick={() => onNavigateLab(0.02)}
            className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors duration-150 hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72] ${
              !inDashboard && progress < 0.2
                ? 'text-[#202521] underline decoration-[#315B72] decoration-2 underline-offset-8'
                : ''
            }`}
          >
            Platform
          </button>
          <button
            type="button"
            onClick={() => onNavigateLab(0.48)}
            className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors duration-150 hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72] ${
              !inDashboard && progress >= 0.35 && progress < 0.7
                ? 'text-[#202521] underline decoration-[#315B72] decoration-2 underline-offset-8'
                : ''
            }`}
          >
            How it works
          </button>
          <button
            type="button"
            onClick={() => onNavigateLab(0.79)}
            className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors duration-150 hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72] ${
              !inDashboard && progress >= 0.7
                ? 'text-[#202521] underline decoration-[#315B72] decoration-2 underline-offset-8'
                : ''
            }`}
          >
            Applications
          </button>
          <button
            type="button"
            onClick={() => onNavigateLab(0.27)}
            className={`whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors duration-150 hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72] ${
              !inDashboard && progress >= 0.2 && progress < 0.35
                ? 'text-[#202521] underline decoration-[#315B72] decoration-2 underline-offset-8'
                : ''
            }`}
          >
            About
          </button>
          <button
            type="button"
            onClick={onOpenManifest}
            className="whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors duration-150 hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72]"
          >
            Documentation
          </button>
        </nav>

        {/* Zone 3: Contextual mode status & primary action */}
        <div className="flex items-center gap-4 shrink-0">
          {inDashboard ? (
            <>
              <span className="hidden lg:inline font-mono-tabular text-[11px] font-medium text-[#515A55]">
                INV-044 · CAL-014
              </span>
              <button
                type="button"
                onClick={() => onNavigateLab(0.91)}
                className="rounded-[4px] border border-[#C7CEC8] bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#202521] whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] hover:border-[#315B72] hover:bg-[#EAF1F4] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
              >
                Return to 3D lab
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onLaunchApp}
              disabled={transitionPhase === 'SCREEN_PUSH_IN' || transitionPhase === 'BLACKOUT'}
              className="rounded-[4px] bg-[#315B72] px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#254759] disabled:opacity-60 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
            >
              Launch application
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
