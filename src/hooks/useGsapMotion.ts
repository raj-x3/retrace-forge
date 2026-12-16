import { useEffect, useState, type DependencyList, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
// Prevent GSAP from throttling timeline clocks during heavy WebGL frames
gsap.ticker.lagSmoothing(0);

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function useGsapScope(
  scopeRef: RefObject<HTMLElement | null>,
  setup: (ctx: gsap.Context, reducedMotion: boolean) => void,
  deps: DependencyList = []
) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!scopeRef.current) return;
    const ctx = gsap.context((self) => {
      setup(self, reducedMotion);
    }, scopeRef);

    return () => {
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, ...deps]);
}

export function scrollToProgress(targetProgress: number, instant = false) {
  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const clamped = Math.min(1, Math.max(0, targetProgress));
  window.scrollTo({
    top: clamped * maxScroll,
    behavior: instant ? 'auto' : 'smooth',
  });
}

export { gsap, ScrollTrigger };
