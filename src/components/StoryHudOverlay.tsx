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
      {/* Subtle non-boxed gradient legibility veil behind the left editorial column */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-0 w-[min(740px,88vw)]"
        style={{
          background:
            'linear-gradient(90deg, rgba(247,247,244,0.88) 0%, rgba(247,247,244,0.62) 56%, rgba(247,247,244,0) 100%)',
        }}
      />

      {/* Editorial Typography Overlay — directly integrated over negative space */}
      <div className="relative z-10 max-w-[660px] pt-2 md:pt-6">
        <div className="font-mono-tabular text-[11px] font-medium tracking-[0.15em] uppercase text-[#515A55]">
          {isHeroOpening
            ? '00 / OVERVIEW'
            : `${activeChapter.index} — ${activeChapter.label.toUpperCase()}`}
        </div>

        <h1
          key={activeChapter.id}
          className={`font-display mt-3.5 font-semibold text-[#202521] [text-wrap:balance] transition-opacity duration-200 motion-reduce:transition-none ${
            isHeroOpening
              ? 'max-w-[640px] text-[clamp(34px,7.8vw,44px)] md:text-[clamp(44px,4.2vw,68px)] leading-[1.05] tracking-[-0.03em]'
              : 'max-w-[540px] text-[clamp(28px,6vw,36px)] md:text-[clamp(36px,3vw,48px)] leading-[1.08] tracking-[-0.025em]'
          }`}
        >
          {isHeroOpening ? (
            <>
              When equipment fails,
              <br />
              understand what it may
              <br />
              have affected.
            </>
          ) : (
            activeChapter.title
          )}
        </h1>

        <p className="mt-5 max-w-[460px] text-[16px] md:text-[18.5px] leading-[1.55] text-[#3B433E]">
          {activeChapter.subtitle}
        </p>

        {isHeroOpening && (
          <div className="pointer-events-auto mt-7 flex flex-col items-start gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateLab(0.27)}
              className="group inline-flex items-center gap-2.5 text-sm font-semibold text-[#202521] cursor-pointer transition-[color,transform] duration-150 active:scale-[0.97] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72]"
            >
              <span>Explore ReTRACE</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onLaunchApp}
              className="group inline-flex items-center gap-2.5 text-sm font-medium text-[#515A55] cursor-pointer transition-[color,transform] duration-150 active:scale-[0.97] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#315B72]"
            >
              <span>See the investigation</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>

      {/* Minimal Bottom Progress & Section Identifier Rail */}
      <div className="pointer-events-auto relative z-10 flex w-full items-center gap-5">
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
