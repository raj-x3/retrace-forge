import { useEffect, useRef } from 'react';
import { gsap } from '../hooks/useGsapMotion';
import { retraceApi } from '../services/retraceApi';
import type { TransitionPhase } from '../scene/transitionStateMachine';
import { RetraceWorkspaceApp } from './app/RetraceWorkspaceApp';

interface ProductDashboardOverlayProps {
  mounted: boolean;
  phase: TransitionPhase;
  interactive: boolean;
  reducedMotion: boolean;
  onRequestExitToLab: (targetProgress?: number) => void;
}

export function ProductDashboardOverlay({
  mounted,
  phase,
  interactive,
  reducedMotion,
  onRequestExitToLab,
}: ProductDashboardOverlayProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const touchStartYRef = useRef<number | null>(null);
  const revealCtxRef = useRef<gsap.Context | null>(null);
  const hasPlayedRevealRef = useRef(false);

  useEffect(() => {
    if (!mounted) {
      hasPlayedRevealRef.current = false;
      revealCtxRef.current?.revert();
      revealCtxRef.current = null;
      return;
    }

    if (phase === 'APPLICATION_REVEAL' && !hasPlayedRevealRef.current) {
      hasPlayedRevealRef.current = true;
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      if (!reducedMotion && scrollContainerRef.current) {
        revealCtxRef.current?.revert();
        revealCtxRef.current = gsap.context(() => {
          gsap.fromTo(
            scrollContainerRef.current,
            { opacity: 0 },
            { opacity: 1, duration: 0.35, ease: 'power2.out', clearProps: 'opacity' }
          );
        }, scrollContainerRef);
      }
    }
  }, [mounted, phase, reducedMotion]);

  useEffect(() => {
    return () => {
      revealCtxRef.current?.revert();
      revealCtxRef.current = null;
    };
  }, []);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el || !interactive) return;
    if (e.deltaY < -3 && el.scrollTop <= 1) {
      onRequestExitToLab(0.91);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el || !interactive || touchStartYRef.current === null) return;
    const currentY = e.touches[0]?.clientY ?? touchStartYRef.current;
    const swipeDownDistance = currentY - touchStartYRef.current;
    if (swipeDownDistance > 42 && el.scrollTop <= 1) {
      touchStartYRef.current = null;
      onRequestExitToLab(0.91);
    }
  };

  if (!mounted) return null;

  return (
    <section
      ref={scrollContainerRef}
      data-testid="investigation-workspace"
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      aria-label="ReTRACE Investigation Application"
      className={`fixed inset-0 z-40 overflow-y-auto bg-[#F6F7F5] text-[#202521] ${
        interactive ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <RetraceWorkspaceApp
        isStandaloneForge={false}
        reducedMotion={reducedMotion}
        apiClient={retraceApi}
        onReturnToLab={() => onRequestExitToLab(0.91)}
      />
    </section>
  );
}
