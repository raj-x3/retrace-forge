import { useCallback, useEffect, useRef, useState } from 'react';
import { Navbar } from './components/Navbar';
import { LoadingOverlay } from './components/LoadingOverlay';
import { StoryHudOverlay } from './components/StoryHudOverlay';
import { ProductDashboardOverlay } from './components/ProductDashboardOverlay';
import { InvestigationErrorBoundary } from './components/InvestigationErrorBoundary';
import { AssetManifestDrawer } from './components/AssetManifestDrawer';
import { RetraceWorldCanvas } from './scene/RetraceWorldCanvas';
import { ScrollTrigger, usePrefersReducedMotion } from './hooks/useGsapMotion';
import { useCinematicTransition } from './hooks/useCinematicTransition';

export default function App() {
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<number>(0);

  const reducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState<number>(0);
  const [sceneReady, setSceneReady] = useState<boolean>(false);
  const [manifestOpen, setManifestOpen] = useState<boolean>(false);

  const {
    transitionRef,
    transitionState,
    blackoutCurtainRef,
    loadError,
    clearLoadError,
    handleScrollProgress,
    navigateToInvestigation,
    navigateToLabProgress,
    runReverseGateway,
    forceOpenInvestigationOnFallback,
  } = useCinematicTransition({
    progressRef,
    reducedMotion,
    onSyncProgressState: setProgress,
  });

  const handleScrollProgressRef = useRef(handleScrollProgress);
  handleScrollProgressRef.current = handleScrollProgress;

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('app') === '1') {
      setSceneReady(true);
      forceOpenInvestigationOnFallback();
      return;
    }
    const fallback = window.setTimeout(() => setSceneReady(true), 2500);
    return () => window.clearTimeout(fallback);
  }, [forceOpenInvestigationOnFallback]);

  // Single continuous GSAP ScrollTrigger mapping 0..1 across the 900vh architectural track
  useEffect(() => {
    if (!scrollTrackRef.current) return;

    const st = ScrollTrigger.create({
      trigger: scrollTrackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: reducedMotion ? false : 0.12,
      onUpdate: (self) => {
        handleScrollProgressRef.current(self.progress);
      },
    });

    if (transitionRef.current.phase !== 'INVESTIGATION_ACTIVE') {
      handleScrollProgressRef.current(st.progress);
    }

    return () => {
      st.kill();
    };
  }, [reducedMotion, transitionRef]);

  const inDashboard =
    transitionState.phase === 'APPLICATION_REVEAL' ||
    transitionState.phase === 'INVESTIGATION_ACTIVE';

  return (
    <div
      data-testid="retrace-app-root"
      data-transition-phase={transitionState.phase}
      data-lab-visible={String(transitionState.labVisible)}
      data-app-mounted={String(transitionState.appMounted)}
      className="relative bg-[#F7F7F4] text-[#202521]"
    >
      <LoadingOverlay visible={!sceneReady} />

      <Navbar
        progress={progress}
        inDashboard={inDashboard}
        transitionPhase={transitionState.phase}
        onNavigateLab={navigateToLabProgress}
        onLaunchApp={navigateToInvestigation}
        onOpenManifest={() => setManifestOpen(true)}
      />

      {/* Persistent Single Three.js WebGL World, cleanly detached once BLACKOUT completes */}
      <RetraceWorldCanvas
        progressRef={progressRef}
        transitionRef={transitionRef}
        labVisible={transitionState.labVisible}
        reducedMotion={reducedMotion}
        onSceneReady={handleSceneReady}
        onContextLostFallback={forceOpenInvestigationOnFallback}
      />

      {/* Unobtrusive Side Narrative & Minimal Bottom Chapter Rail */}
      <StoryHudOverlay
        progress={progress}
        transitionPhase={transitionState.phase}
        onNavigateLab={navigateToLabProgress}
        onLaunchApp={navigateToInvestigation}
      />

      {/* Completely Opaque ReTRACE Investigation Application — mounts ONLY after full BLACKOUT */}
      <InvestigationErrorBoundary
        externalError={loadError}
        onRetry={() => {
          clearLoadError();
          forceOpenInvestigationOnFallback();
        }}
        onReturnToLab={() => {
          clearLoadError();
          runReverseGateway(0.91);
        }}
      >
        <ProductDashboardOverlay
          mounted={transitionState.appMounted}
          phase={transitionState.phase}
          interactive={transitionState.appInteractive}
          reducedMotion={reducedMotion}
          onRequestExitToLab={runReverseGateway}
        />
      </InvestigationErrorBoundary>

      {/* Full-Viewport Cinematic Blackout Transition Curtain (above Navbar & 3D World) */}
      <div
        ref={blackoutCurtainRef}
        data-testid="cinematic-blackout-curtain"
        aria-hidden="true"
        style={{
          opacity: 0,
          visibility: 'hidden',
          pointerEvents: 'none',
        }}
        className="fixed inset-0 z-[60] bg-[#000000]"
      />

      {/* Continuous Scroll Track driving the 3D CatmullRomCurve3 camera spline */}
      <div
        ref={scrollTrackRef}
        aria-hidden="true"
        className="relative z-10 h-[900vh] w-full pointer-events-none"
      />

      <AssetManifestDrawer
        open={manifestOpen}
        onClose={() => setManifestOpen(false)}
      />
    </div>
  );
}
