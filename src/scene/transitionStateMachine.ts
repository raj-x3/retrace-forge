export type TransitionPhase =
  | 'LABORATORY_TRAVEL'
  | 'WORKSTATION_APPROACH'
  | 'MONITOR_ALIGNMENT'
  | 'SCREEN_PUSH_IN'
  | 'BLACKOUT'
  | 'APPLICATION_REVEAL'
  | 'INVESTIGATION_ACTIVE';

export interface TransitionThresholds {
  workstationApproachStart: number; // e.g. 0.855
  monitorAlignmentStart: number;    // e.g. 0.915
  gatewayTrigger: number;           // e.g. 0.965
}

export const TRANSITION_THRESHOLDS: TransitionThresholds = {
  workstationApproachStart: 0.855,
  monitorAlignmentStart: 0.915,
  gatewayTrigger: 0.965,
};

export interface TransitionSnapshot {
  phase: TransitionPhase;
  direction: 'idle' | 'forward' | 'reverse';
  /** 0..1 progress along the final screen push-in (from d_align to d_push) */
  pushProgress: number;
  /** 0..1 opacity of the full-viewport black curtain */
  blackoutOpacity: number;
  /** Whether the 3D WebGL laboratory should be visually composited */
  labVisible: boolean;
  /** Whether the investigation application is mounted & rendered (opaque) */
  appMounted: boolean;
  /** Whether the investigation application accepts user interaction */
  appInteractive: boolean;
  /** 0..1 reveal progress of the investigation application typography & panels */
  appRevealProgress: number;
  /** Target scroll progress when returning to the 3D lab */
  returnProgress: number;
}

export const INITIAL_TRANSITION_SNAPSHOT: TransitionSnapshot = {
  phase: 'LABORATORY_TRAVEL',
  direction: 'idle',
  pushProgress: 0,
  blackoutOpacity: 0,
  labVisible: true,
  appMounted: false,
  appInteractive: false,
  appRevealProgress: 0,
  returnProgress: 0.91,
};

/**
 * Pure mapping from scroll progress [0..1] to the pre-gateway 3D travel phases.
 * Never activates BLACKOUT, APPLICATION_REVEAL, or INVESTIGATION_ACTIVE directly
 * without going through the GSAP-controlled gateway sequence.
 */
export function getScrollPhaseForProgress(
  progress: number,
  thresholds: TransitionThresholds = TRANSITION_THRESHOLDS
): Extract<
  TransitionPhase,
  'LABORATORY_TRAVEL' | 'WORKSTATION_APPROACH' | 'MONITOR_ALIGNMENT'
> {
  if (progress >= thresholds.monitorAlignmentStart) {
    return 'MONITOR_ALIGNMENT';
  }
  if (progress >= thresholds.workstationApproachStart) {
    return 'WORKSTATION_APPROACH';
  }
  return 'LABORATORY_TRAVEL';
}

/**
 * Computes normalized [0..1] blend within MONITOR_ALIGNMENT so the camera
 * smoothly aligns perpendicular to the monitor screen plane as scroll moves
 * from monitorAlignmentStart -> gatewayTrigger.
 */
export function getMonitorAlignmentBlend(
  progress: number,
  thresholds: TransitionThresholds = TRANSITION_THRESHOLDS
): number {
  const alignComplete = Math.min(thresholds.gatewayTrigger - 0.012, thresholds.monitorAlignmentStart + 0.036);
  const span = Math.max(1e-5, alignComplete - thresholds.monitorAlignmentStart);
  const t = (progress - thresholds.monitorAlignmentStart) / span;
  return Math.min(1, Math.max(0, t));
}

/**
 * Guards whether a forward gateway transition (SCREEN_PUSH_IN -> BLACKOUT ->
 * APPLICATION_REVEAL -> INVESTIGATION_ACTIVE) should start.
 */
export function canTriggerForwardGateway(
  current: TransitionSnapshot,
  progress: number,
  thresholds: TransitionThresholds = TRANSITION_THRESHOLDS
): boolean {
  if (current.direction !== 'idle') return false;
  if (
    current.phase === 'SCREEN_PUSH_IN' ||
    current.phase === 'BLACKOUT' ||
    current.phase === 'APPLICATION_REVEAL' ||
    current.phase === 'INVESTIGATION_ACTIVE'
  ) {
    return false;
  }
  return progress >= thresholds.gatewayTrigger;
}

/**
 * Guards whether a reverse transition (INVESTIGATION_ACTIVE -> BLACKOUT ->
 * SCREEN_PUSH_IN reverse -> MONITOR_ALIGNMENT) should start.
 */
export function canTriggerReverseGateway(current: TransitionSnapshot): boolean {
  if (current.direction !== 'idle') return false;
  return current.phase === 'INVESTIGATION_ACTIVE';
}

/**
 * Invariant check: ensures the investigation application is NEVER visibly
 * mounted or interactive prior to reaching a full BLACKOUT.
 */
export function assertTransitionInvariants(snapshot: TransitionSnapshot): void {
  if (
    snapshot.phase === 'LABORATORY_TRAVEL' ||
    snapshot.phase === 'WORKSTATION_APPROACH' ||
    snapshot.phase === 'MONITOR_ALIGNMENT' ||
    snapshot.phase === 'SCREEN_PUSH_IN'
  ) {
    if (snapshot.appMounted || snapshot.appInteractive) {
      throw new Error(
        `Invalid transition state: investigation app cannot be mounted during ${snapshot.phase}`
      );
    }
  }
  if (snapshot.appInteractive && snapshot.phase !== 'INVESTIGATION_ACTIVE') {
    throw new Error(
      `Invalid transition state: investigation app cannot be interactive during ${snapshot.phase}`
    );
  }
  if (snapshot.phase === 'INVESTIGATION_ACTIVE' && snapshot.labVisible) {
    throw new Error(
      'Invalid transition state: 3D laboratory must be detached/hidden while investigation app is active'
    );
  }
}
