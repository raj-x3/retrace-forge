import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, scrollToProgress } from './useGsapMotion';
import {
  INITIAL_TRANSITION_SNAPSHOT,
  TRANSITION_THRESHOLDS,
  assertTransitionInvariants,
  canTriggerForwardGateway,
  canTriggerReverseGateway,
  getScrollPhaseForProgress,
  type TransitionSnapshot,
} from '../scene/transitionStateMachine';

interface UseCinematicTransitionOptions {
  progressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
  onSyncProgressState: (p: number) => void;
}

export function useCinematicTransition({
  progressRef,
  reducedMotion,
  onSyncProgressState,
}: UseCinematicTransitionOptions) {
  const transitionRef = useRef<TransitionSnapshot>({ ...INITIAL_TRANSITION_SNAPSHOT });
  const [transitionState, setTransitionState] = useState<TransitionSnapshot>(
    INITIAL_TRANSITION_SNAPSHOT
  );

  const blackoutCurtainRef = useRef<HTMLDivElement>(null);
  const activeTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const scrollTweenRef = useRef<gsap.core.Tween | null>(null);
  const loadErrorTimerRef = useRef<number | null>(null);
  const programmaticScrollRef = useRef<boolean>(false);

  const [loadError, setLoadError] = useState<string | null>(null);

  const commitSnapshot = useCallback((patch: Partial<TransitionSnapshot>) => {
    const next: TransitionSnapshot = {
      ...transitionRef.current,
      ...patch,
    };
    assertTransitionInvariants(next);
    transitionRef.current = next;
    setTransitionState(next);
  }, []);

  const setBlackoutVisualOpacity = useCallback((opacity: number) => {
    transitionRef.current.blackoutOpacity = opacity;
    if (blackoutCurtainRef.current) {
      blackoutCurtainRef.current.style.opacity = String(opacity);
      blackoutCurtainRef.current.style.pointerEvents = opacity > 0.02 ? 'auto' : 'none';
      blackoutCurtainRef.current.style.visibility = opacity > 0.005 ? 'visible' : 'hidden';
    }
  }, []);

  const wakeWebglRender = useCallback(() => {
    window.dispatchEvent(new Event('retrace:render'));
  }, []);

  const killActiveAnimations = useCallback(() => {
    if (activeTimelineRef.current) {
      activeTimelineRef.current.kill();
      activeTimelineRef.current = null;
    }
    if (scrollTweenRef.current) {
      scrollTweenRef.current.kill();
      scrollTweenRef.current = null;
    }
    if (loadErrorTimerRef.current !== null) {
      window.clearTimeout(loadErrorTimerRef.current);
      loadErrorTimerRef.current = null;
    }
    programmaticScrollRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      killActiveAnimations();
    };
  }, [killActiveAnimations]);

  /**
   * Executes Shot Three -> Shot Four:
   *  SCREEN_PUSH_IN (1.20s) -> progressive black fade (0.55s) -> BLACKOUT hold (0.20s)
   *  -> detach 3D lab & mount Investigation App -> APPLICATION_REVEAL (0.55s) -> INVESTIGATION_ACTIVE
   */
  const runForwardGateway = useCallback(() => {
    const gatewayMin = TRANSITION_THRESHOLDS.gatewayTrigger;
    const effectiveP = Math.max(progressRef.current, gatewayMin);
    if (!canTriggerForwardGateway(transitionRef.current, effectiveP)) return;

    killActiveAnimations();
    setLoadError(null);

    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );

    if (reducedMotion) {
      const proxy = { blackout: 0 };
      commitSnapshot({
        phase: 'BLACKOUT',
        direction: 'forward',
        pushProgress: 1,
        labVisible: true,
        appMounted: false,
        appInteractive: false,
        appRevealProgress: 0,
      });

      const tl = gsap.timeline({
        onComplete: () => {
          activeTimelineRef.current = null;
          setBlackoutVisualOpacity(0);
          commitSnapshot({
            phase: 'INVESTIGATION_ACTIVE',
            direction: 'idle',
            blackoutOpacity: 0,
            labVisible: false,
            appMounted: true,
            appInteractive: true,
            appRevealProgress: 1,
          });
        },
      });

      tl.to(proxy, {
        blackout: 1,
        duration: 0.22,
        ease: 'power2.inOut',
        onUpdate: () => setBlackoutVisualOpacity(proxy.blackout),
      })
        .call(() => {
          window.scrollTo({ top: maxScroll, behavior: 'auto' });
          progressRef.current = 1;
          onSyncProgressState(1);
          commitSnapshot({
            phase: 'BLACKOUT',
            labVisible: false,
            appMounted: true,
            appInteractive: false,
            appRevealProgress: 1,
          });
        })
        .to(proxy, {
          blackout: 0,
          duration: 0.25,
          delay: 0.12,
          ease: 'power2.out',
          onUpdate: () => setBlackoutVisualOpacity(proxy.blackout),
        });

      activeTimelineRef.current = tl;
      return;
    }

    const proxy = {
      push: 0,
      blackout: 0,
      reveal: 0,
    };

    commitSnapshot({
      phase: 'SCREEN_PUSH_IN',
      direction: 'forward',
      pushProgress: 0,
      blackoutOpacity: 0,
      labVisible: true,
      appMounted: false,
      appInteractive: false,
      appRevealProgress: 0,
    });

    // Safety guard: if reveal stalls unexpectedly, recover cleanly instead of hanging on black
    loadErrorTimerRef.current = window.setTimeout(() => {
      if (transitionRef.current.phase === 'BLACKOUT') {
        setBlackoutVisualOpacity(0);
        setLoadError('Investigation workspace timed out while initializing.');
        commitSnapshot({
          phase: 'INVESTIGATION_ACTIVE',
          direction: 'idle',
          blackoutOpacity: 0,
          labVisible: false,
          appMounted: true,
          appInteractive: true,
          appRevealProgress: 1,
        });
      }
    }, 9000);

    const tl = gsap.timeline({
      onComplete: () => {
        activeTimelineRef.current = null;
        if (loadErrorTimerRef.current !== null) {
          window.clearTimeout(loadErrorTimerRef.current);
          loadErrorTimerRef.current = null;
        }
        setBlackoutVisualOpacity(0);
        commitSnapshot({
          phase: 'INVESTIGATION_ACTIVE',
          direction: 'idle',
          pushProgress: 1,
          blackoutOpacity: 0,
          labVisible: false,
          appMounted: true,
          appInteractive: true,
          appRevealProgress: 1,
        });
      },
    });

    // 1. Final controlled push-in into physical monitor screen (1.25s)
    //    Monitor bezel exits all 4 viewport edges cleanly around push ~ 0.50..0.72 (T ~ 0.62..0.78s)
    wakeWebglRender();
    tl.to(
      proxy,
      {
        push: 1,
        duration: 1.25,
        ease: 'power2.inOut',
        onUpdate: () => {
          transitionRef.current.pushProgress = proxy.push;
          wakeWebglRender();
        },
      },
      0
    );

    // 2. Progressive black fade starting only after monitor surface fills viewport (0.56s -> full black at 1.36s)
    tl.to(
      proxy,
      {
        blackout: 1,
        duration: 0.56,
        ease: 'power2.in',
        onUpdate: () => {
          setBlackoutVisualOpacity(proxy.blackout);
        },
      },
      0.8
    );

    // 3. Full BLACKOUT reached (T = 1.37s): detach 3D laboratory, park scroll cleanly at 1.0
    tl.call(
      () => {
        setBlackoutVisualOpacity(1);
        window.scrollTo({ top: maxScroll, behavior: 'auto' });
        progressRef.current = 1;
        onSyncProgressState(1);
        commitSnapshot({
          phase: 'BLACKOUT',
          direction: 'forward',
          pushProgress: 1,
          blackoutOpacity: 1,
          labVisible: false,
          appMounted: false,
          appInteractive: false,
          appRevealProgress: 0,
        });
      },
      [],
      1.37
    );

    // 4. Mid-blackout hold: mount opaque investigation app beneath black curtain
    tl.call(
      () => {
        commitSnapshot({
          phase: 'BLACKOUT',
          direction: 'forward',
          pushProgress: 1,
          blackoutOpacity: 1,
          labVisible: false,
          appMounted: true,
          appInteractive: false,
          appRevealProgress: 0,
        });
      },
      [],
      1.46
    );

    // 5. APPLICATION_REVEAL (T = 1.59s -> 2.13s, 0.22s full black hold completed):
    //    Lift black curtain smoothly as the investigation interface animates in
    tl.call(
      () => {
        if (loadErrorTimerRef.current !== null) {
          window.clearTimeout(loadErrorTimerRef.current);
          loadErrorTimerRef.current = null;
        }
        commitSnapshot({
          phase: 'APPLICATION_REVEAL',
          direction: 'forward',
          pushProgress: 1,
          blackoutOpacity: 1,
          labVisible: false,
          appMounted: true,
          appInteractive: false,
          appRevealProgress: 0.05,
        });
      },
      [],
      1.59
    );

    tl.to(
      proxy,
      {
        blackout: 0,
        reveal: 1,
        duration: 0.54,
        ease: 'power2.out',
        onUpdate: () => {
          setBlackoutVisualOpacity(proxy.blackout);
          transitionRef.current.appRevealProgress = proxy.reveal;
        },
      },
      1.59
    );

    activeTimelineRef.current = tl;
  }, [commitSnapshot, killActiveAnimations, onSyncProgressState, progressRef, reducedMotion, setBlackoutVisualOpacity]);

  /**
   * Reverse Transition:
   *  INVESTIGATION_ACTIVE -> black fade (0.40s) -> BLACKOUT hold (0.16s, unmount app, restore lab at push=1)
   *  -> lift black & reverse push-in out of monitor (0.95s) -> return to lab travel path
   */
  const runReverseGateway = useCallback(
    (targetLabProgress = 0.91) => {
      if (!canTriggerReverseGateway(transitionRef.current)) return;

      killActiveAnimations();
      setLoadError(null);

      const clampedTarget = Math.min(
        TRANSITION_THRESHOLDS.monitorAlignmentStart - 0.005,
        Math.max(0, targetLabProgress)
      );
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const parkProgress = TRANSITION_THRESHOLDS.gatewayTrigger - 0.008; // 0.957, just before gateway

      if (reducedMotion) {
        const proxy = { blackout: 0 };
        commitSnapshot({
          phase: 'BLACKOUT',
          direction: 'reverse',
          appInteractive: false,
        });

        const tl = gsap.timeline({
          onComplete: () => {
            activeTimelineRef.current = null;
            setBlackoutVisualOpacity(0);
            commitSnapshot({
              phase: getScrollPhaseForProgress(clampedTarget),
              direction: 'idle',
              pushProgress: 0,
              blackoutOpacity: 0,
              labVisible: true,
              appMounted: false,
              appInteractive: false,
              appRevealProgress: 0,
            });
          },
        });

        tl.to(proxy, {
          blackout: 1,
          duration: 0.2,
          ease: 'power2.inOut',
          onUpdate: () => setBlackoutVisualOpacity(proxy.blackout),
        })
          .call(() => {
            progressRef.current = clampedTarget;
            onSyncProgressState(clampedTarget);
            window.scrollTo({ top: clampedTarget * maxScroll, behavior: 'auto' });
            ScrollTrigger.update();
            commitSnapshot({
              phase: 'BLACKOUT',
              direction: 'reverse',
              pushProgress: 0,
              labVisible: true,
              appMounted: false,
              appInteractive: false,
            });
          })
          .to(proxy, {
            blackout: 0,
            duration: 0.25,
            delay: 0.1,
            ease: 'power2.out',
            onUpdate: () => setBlackoutVisualOpacity(proxy.blackout),
          });

        activeTimelineRef.current = tl;
        return;
      }

      const proxy = {
        blackout: 0,
        push: 1,
        scrollY: parkProgress * maxScroll,
      };

      commitSnapshot({
        phase: 'BLACKOUT',
        direction: 'reverse',
        pushProgress: 1,
        blackoutOpacity: 0,
        labVisible: false,
        appMounted: true,
        appInteractive: false,
        appRevealProgress: 1,
      });

      const tl = gsap.timeline({
        onComplete: () => {
          activeTimelineRef.current = null;
          setBlackoutVisualOpacity(0);
          ScrollTrigger.refresh();
          const finalP = progressRef.current;
          commitSnapshot({
            phase: getScrollPhaseForProgress(finalP),
            direction: 'idle',
            pushProgress: 0,
            blackoutOpacity: 0,
            labVisible: true,
            appMounted: false,
            appInteractive: false,
            appRevealProgress: 0,
          });
        },
      });

      // 1. Fade investigation interface into pure black (0.40s)
      tl.to(
        proxy,
        {
          blackout: 1,
          duration: 0.4,
          ease: 'power2.inOut',
          onUpdate: () => {
            setBlackoutVisualOpacity(proxy.blackout);
          },
        },
        0
      );

      // 2. Full BLACKOUT (T = 0.40s): unmount investigation app, restore 3D lab at push=1 (camera inside screen)
      tl.call(
        () => {
          setBlackoutVisualOpacity(1);
          progressRef.current = parkProgress;
          onSyncProgressState(parkProgress);
          window.scrollTo({ top: parkProgress * maxScroll, behavior: 'auto' });
          ScrollTrigger.update();

          commitSnapshot({
            phase: 'BLACKOUT',
            direction: 'reverse',
            pushProgress: 1,
            blackoutOpacity: 1,
            labVisible: true,
            appMounted: false,
            appInteractive: false,
            appRevealProgress: 0,
          });
          wakeWebglRender();
        },
        [],
        0.42
      );

      // 3. After 0.16s full black hold, lift black curtain & dolly backwards out of the monitor screen
      tl.call(
        () => {
          commitSnapshot({
            phase: 'SCREEN_PUSH_IN',
            direction: 'reverse',
            pushProgress: 1,
            blackoutOpacity: 1,
            labVisible: true,
            appMounted: false,
            appInteractive: false,
            appRevealProgress: 0,
          });
          wakeWebglRender();
        },
        [],
        0.58
      );

      tl.to(
        proxy,
        {
          blackout: 0,
          duration: 0.45,
          ease: 'power2.out',
          onUpdate: () => {
            setBlackoutVisualOpacity(proxy.blackout);
          },
        },
        0.58
      );

      tl.to(
        proxy,
        {
          push: 0,
          duration: 0.92,
          ease: 'power2.inOut',
          onUpdate: () => {
            transitionRef.current.pushProgress = proxy.push;
            wakeWebglRender();
          },
        },
        0.58
      );

      // 4. Smoothly glide camera back from monitor alignment onto workstation/target progress
      const targetScrollY = clampedTarget * maxScroll;
      tl.to(
        proxy,
        {
          scrollY: targetScrollY,
          duration: clampedTarget < 0.7 ? 1.15 : 0.72,
          ease: 'power2.inOut',
          onUpdate: () => {
            window.scrollTo({ top: proxy.scrollY, behavior: 'auto' });
            const p = proxy.scrollY / maxScroll;
            progressRef.current = p;
            onSyncProgressState(p);
          },
        },
        0.95
      );

      activeTimelineRef.current = tl;
    },
    [commitSnapshot, killActiveAnimations, onSyncProgressState, progressRef, reducedMotion, setBlackoutVisualOpacity]
  );

  /**
   * Triggered by "Launch application" / "See the investigation" / Chapter 05 buttons.
   * If already near the workstation, enters SCREEN_PUSH_IN directly; otherwise glides cleanly
   * along the laboratory curve into MONITOR_ALIGNMENT and hands off to the gateway.
   */
  const navigateToInvestigation = useCallback(() => {
    if (
      transitionRef.current.direction !== 'idle' ||
      transitionRef.current.phase === 'INVESTIGATION_ACTIVE' ||
      programmaticScrollRef.current
    ) {
      return;
    }

    const currentP = progressRef.current;
    if (currentP >= TRANSITION_THRESHOLDS.gatewayTrigger - 0.005) {
      runForwardGateway();
      return;
    }

    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );

    if (reducedMotion) {
      progressRef.current = TRANSITION_THRESHOLDS.gatewayTrigger;
      onSyncProgressState(TRANSITION_THRESHOLDS.gatewayTrigger);
      window.scrollTo({
        top: TRANSITION_THRESHOLDS.gatewayTrigger * maxScroll,
        behavior: 'auto',
      });
      ScrollTrigger.update();
      runForwardGateway();
      return;
    }

    killActiveAnimations();
    programmaticScrollRef.current = true;

    // If user is far back in the facility, advance cleanly to Workstation Approach before pushing in
    const startP = currentP < 0.84 ? 0.855 : currentP;
    if (currentP < 0.84) {
      window.scrollTo({ top: startP * maxScroll, behavior: 'auto' });
      progressRef.current = startP;
      onSyncProgressState(startP);
      wakeWebglRender();
    }

    const scrollProxy = { y: startP * maxScroll };
    const destY = (TRANSITION_THRESHOLDS.gatewayTrigger + 0.002) * maxScroll;
    const travelDuration = currentP < 0.84 ? 0.85 : 0.5;

    scrollTweenRef.current = gsap.to(scrollProxy, {
      y: destY,
      duration: travelDuration,
      ease: 'power2.inOut',
      onUpdate: () => {
        window.scrollTo({ top: scrollProxy.y, behavior: 'auto' });
        const p = scrollProxy.y / maxScroll;
        progressRef.current = p;
        onSyncProgressState(p);
        wakeWebglRender();
        const phase = getScrollPhaseForProgress(p);
        if (transitionRef.current.phase !== phase && transitionRef.current.direction === 'idle') {
          commitSnapshot({ phase });
        }
      },
      onComplete: () => {
        scrollTweenRef.current = null;
        programmaticScrollRef.current = false;
        ScrollTrigger.update();
        runForwardGateway();
      },
    });
  }, [commitSnapshot, killActiveAnimations, onSyncProgressState, progressRef, reducedMotion, runForwardGateway, wakeWebglRender]);

  /**
   * Unified navigation helper for Navbar & Chapter links:
   * handles navigating inside the 3D lab OR reversing cleanly out of the investigation app.
   */
  const navigateToLabProgress = useCallback(
    (targetProgress: number) => {
      if (transitionRef.current.phase === 'INVESTIGATION_ACTIVE') {
        runReverseGateway(targetProgress);
        return;
      }
      if (transitionRef.current.direction !== 'idle') return;
      killActiveAnimations();
      scrollToProgress(targetProgress, reducedMotion);
    },
    [killActiveAnimations, reducedMotion, runReverseGateway]
  );

  /**
   * Called by App's ScrollTrigger onUpdate to keep pre-gateway phases & reverse scrollbar drags synced.
   */
  const handleScrollProgress = useCallback(
    (p: number) => {
      const snap = transitionRef.current;

      // Never fight an active GSAP gateway timeline or programmatic navigation tween
      if (snap.direction !== 'idle' || programmaticScrollRef.current) return;

      // If user drags the outer window scrollbar up while investigation is active, trigger reverse transition
      if (snap.phase === 'INVESTIGATION_ACTIVE') {
        if (p < TRANSITION_THRESHOLDS.gatewayTrigger - 0.03) {
          runReverseGateway(Math.min(0.91, p));
        }
        return;
      }

      progressRef.current = p;
      onSyncProgressState(p);
      wakeWebglRender();

      if (canTriggerForwardGateway(snap, p)) {
        runForwardGateway();
        return;
      }

      const nextPhase = getScrollPhaseForProgress(p);
      if (snap.phase !== nextPhase) {
        commitSnapshot({ phase: nextPhase });
      }
    },
    [commitSnapshot, onSyncProgressState, progressRef, runForwardGateway, runReverseGateway, wakeWebglRender]
  );

  /**
   * Emergency / WebGL context-loss direct fallback to Investigation Workspace.
   */
  const forceOpenInvestigationOnFallback = useCallback(() => {
    killActiveAnimations();
    setBlackoutVisualOpacity(0);
    setLoadError(null);
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    window.scrollTo({ top: maxScroll, behavior: 'auto' });
    progressRef.current = 1;
    onSyncProgressState(1);
    commitSnapshot({
      phase: 'INVESTIGATION_ACTIVE',
      direction: 'idle',
      pushProgress: 1,
      blackoutOpacity: 0,
      labVisible: false,
      appMounted: true,
      appInteractive: true,
      appRevealProgress: 1,
    });
  }, [commitSnapshot, killActiveAnimations, onSyncProgressState, progressRef, setBlackoutVisualOpacity]);

  return {
    transitionRef,
    transitionState,
    blackoutCurtainRef,
    loadError,
    clearLoadError: () => setLoadError(null),
    handleScrollProgress,
    navigateToInvestigation,
    navigateToLabProgress,
    runReverseGateway,
    forceOpenInvestigationOnFallback,
  };
}
