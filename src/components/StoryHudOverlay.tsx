import { ArrowRight } from 'lucide-react';
import { STORY_CHAPTERS } from '../data/retraceData';
import type { TransitionPhase } from '../scene/transitionStateMachine';

interface StoryHudOverlayProps {
  progress: number;
  transitionPhase: TransitionPhase;
  onNavigateLab: (targetProgress: number) => void;
  onLaunchApp: () => void;
}

export function StoryHudOverlay({
  progress,
  transitionPhase,
  onNavigateLab,
  onLaunchApp,
}: StoryHudOverlayProps) {
  // Hide narrative overlay once camera enters final monitor push-in, blackout, or dashboard
  const isPostAlignmentPhase =
    transitionPhase === 'SCREEN_PUSH_IN' ||
    transitionPhase === 'BLACKOUT' ||
    transitionPhase === 'APPLICATION_REVEAL' ||
    transitionPhase === 'INVESTIGATION_ACTIVE';

  const hudFade = isPostAlignmentPhase
    ? 0
    : progress < 0.875
      ? 1
      : Math.max(0, 1 - (progress - 0.875) / 0.03);

  const activeChapterIndex = (() => {
    for (let i = STORY_CHAPTERS.length - 1; i >= 0; i--) {
      if (progress >= STORY_CHAPTERS[i].rangeStart) return i;
    }
    return 0;
  })();

  const activeChapter = STORY_CHAPTERS[activeChapterIndex];
  const isHeroOpening = activeChapterIndex === 0;

  if (hudFade <= 0.01) return null;

  return (
    <div
      style={{ opacity: hudFade }}
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-20 pb-5 px-6 md:px-12"
    >
      {/* Minimal transparent scrim only for text contrast without milky haze */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-0 w-[min(620px,80vw)]"
        style={{
          background:
            'linear-gradient(90deg, rgba(215,224,226,0.18) 0%, rgba(215,224,226,0.06) 55%, rgba(215,224,226,0) 100%)',
        }}
      />

      {/* Liquid Glass Editorial Narrative Card */}
      <div className="retrace-liquid-glass relative z-10 mt-2 max-w-[600px] rounded-[12px] p-5 sm:p-7 md:mt-4">
        <div className="font-mono-tabular text-[11px] font-medium tracking-[0.15em] uppercase text-[#4B5550]">
          {isHeroOpening
            ? '00 / OVERVIEW'
            : `${activeChapter.index} — ${activeChapter.label.toUpperCase()}`}
        </div>

        <h1
          key={activeChapter.id}
          className={`font-display mt-3 font-semibold text-[#1E2524] [text-wrap:balance] transition-opacity duration-200 motion-reduce:transition-none ${
            isHeroOpening
              ? 'max-w-[540px] text-[clamp(30px,6.8vw,40px)] md:text-[clamp(38px,3.6vw,54px)] leading-[1.06] tracking-[-0.03em]'
              : 'max-w-[500px] text-[clamp(26px,5.6vw,34px)] md:text-[clamp(32px,2.8vw,44px)] leading-[1.08] tracking-[-0.025em]'
          }`}
        >
          {isHeroOpening ? (
            <>
              When equipment fails,
              <br />
              understand what it may
              <br />
              <span className="text-[#315B72]">have affected.</span>
            </>
          ) : (
            activeChapter.title
          )}
        </h1>

        <p className="mt-4 max-w-[440px] text-[15px] md:text-[17px] leading-[1.55] text-[#353E3A]">
          {activeChapter.subtitle}
        </p>

        {isHeroOpening && (
          <div className="pointer-events-auto mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigateLab(0.27)}
              className="group inline-flex items-center gap-2 rounded-[6px] bg-[#24323A] px-4 py-2 text-xs font-semibold text-[#F2F5F4] cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.97] hover:bg-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72]"
            >
              <span>Explore ReTRACE</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onLaunchApp}
              className="group inline-flex items-center gap-2 rounded-[6px] border border-[#202521]/18 bg-[#FFFFFF]/45 px-3.5 py-2 text-xs font-medium text-[#24323A] cursor-pointer transition-[background-color,color,transform] duration-150 active:scale-[0.97] hover:bg-[#FFFFFF]/70 hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72]"
            >
              <span>See the investigation</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>

      {/* Minimal Bottom Progress & Section Identifier Rail */}
      <div className="retrace-liquid-glass pointer-events-auto relative z-10 flex w-full items-center gap-5 rounded-[8px] px-4 py-2.5">
        <span className="font-mono-tabular text-[11px] font-medium tracking-[0.12em] uppercase text-[#202521] whitespace-nowrap shrink-0">
          {activeChapter.index} — {activeChapter.label}
        </span>

        <div className="relative h-[2px] flex-1 bg-[#C7CEC8]/75 overflow-hidden">
          <div
            style={{ width: `${Math.round(progress * 100)}%` }}
            className="h-full bg-[#315B72] transition-[width] duration-150"
          />
        </div>

        <nav
          aria-label="Chapter quick navigation"
          className="hidden sm:flex items-center gap-3 shrink-0"
        >
          {STORY_CHAPTERS.map((chap, idx) => {
            const isActive = idx === activeChapterIndex;
            const isFinalChapter = chap.id === 'workstation';
            return (
              <button
                key={chap.id}
                type="button"
                onClick={() =>
                  isFinalChapter ? onLaunchApp() : onNavigateLab(chap.targetProgress)
                }
                title={`${chap.index} — ${chap.label}`}
                className={`font-mono-tabular text-[11px] cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72] ${
                  isActive
                    ? 'font-semibold text-[#315B72] underline decoration-[#315B72] underline-offset-4'
                    : 'text-[#737D76] hover:text-[#202521]'
                }`}
              >
                {chap.index}
              </button>
            );
          })}
        </nav>

        <span className="font-mono-tabular text-[11px] font-medium text-[#515A55] w-8 text-right shrink-0">
          {Math.round(progress * 100)}%
        </span>
      </div>
    </div>
  );
}
