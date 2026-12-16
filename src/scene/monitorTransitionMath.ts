export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface MonitorScreenFrame {
  /** World-space center of the physical monitor screen plane */
  center: Vec3Like;
  /** Unit normal pointing straight out of the front of the monitor screen */
  normal: Vec3Like;
  /** Physical width of the visible screen surface in world meters */
  width: number;
  /** Physical height of the visible screen surface in world meters */
  height: number;
}

export interface MonitorDistances {
  /** Distance where the full monitor screen + bezel are comfortably framed */
  alignDistance: number;
  /** Exact distance where the screen touches the tighter viewport edge (bezel begins exiting) */
  coverDistance: number;
  /** Deep push-in distance where screen fills 100% of viewport and bezel is well outside edges */
  pushInDistance: number;
}

export interface CameraPose {
  position: Vec3Like;
  target: Vec3Like;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Computes perpendicular camera distances from the physical monitor screen plane
 * based on actual world screen dimensions, camera vertical FOV, and viewport aspect ratio.
 */
export function computeMonitorDistances(
  screenWidth: number,
  screenHeight: number,
  fovDeg: number,
  aspect: number
): MonitorDistances {
  const safeAspect = Math.max(0.35, aspect);
  const halfFovRad = (clamp(fovDeg, 20, 80) * Math.PI) / 360;
  const tanHalfV = Math.tan(halfFovRad);
  const tanHalfH = tanHalfV * safeAspect;

  const dFitHeight = (screenHeight * 0.5) / tanHalfV;
  const dFitWidth = (screenWidth * 0.5) / tanHalfH;

  // Contain: full screen + bezel visible in viewport
  const dContain = Math.max(dFitHeight, dFitWidth);
  // Cover: screen surface fills both width and height of viewport
  const dCover = Math.min(dFitHeight, dFitWidth);

  // Align distance keeps ~24-30% margin so bezel, lightbar & workstation desk remain cleanly framed,
  // while capping on ultra-tall mobile screens so camera stays inside the glass doorway (z=-13.2 -> max ~1.95m).
  const alignDistance = clamp(dContain * 1.32, 1.12, 1.95);

  // Push-in distance pushes well inside dCover so bezel & task lightbar are completely beyond all viewport edges,
  // while staying comfortably outside the camera near plane (0.08m).
  const pushInDistance = clamp(dCover * 0.54, 0.24, Math.max(0.26, dCover * 0.72));

  return {
    alignDistance,
    coverDistance: dCover,
    pushInDistance,
  };
}

/**
 * Places the camera along the monitor screen's world normal at distance `d`
 * looking straight into the center of the physical monitor screen.
 */
export function computePerpendicularMonitorPose(
  frame: MonitorScreenFrame,
  distance: number
): CameraPose {
  return {
    position: {
      x: frame.center.x + frame.normal.x * distance,
      y: frame.center.y + frame.normal.y * distance,
      z: frame.center.z + frame.normal.z * distance,
    },
    target: {
      x: frame.center.x,
      y: frame.center.y,
      z: frame.center.z,
    },
  };
}

/**
 * Computes visible world dimensions at distance `d` from the camera.
 * Useful for verifying whether the monitor bezel has moved beyond viewport edges.
 */
export function computeVisibleBoundsAtDistance(
  distance: number,
  fovDeg: number,
  aspect: number
): { visibleWidth: number; visibleHeight: number } {
  const halfFovRad = (fovDeg * Math.PI) / 360;
  const visibleHeight = 2 * distance * Math.tan(halfFovRad);
  const visibleWidth = visibleHeight * Math.max(0.35, aspect);
  return { visibleWidth, visibleHeight };
}

/**
 * Blends smoothly from the spline camera pose into the perpendicular monitor alignment pose
 * during MONITOR_ALIGNMENT, then executes the final push-in along the monitor normal during SCREEN_PUSH_IN.
 */
export function solveMonitorTransitionPose(params: {
  splinePose: CameraPose;
  monitorFrame: MonitorScreenFrame;
  fovDeg: number;
  aspect: number;
  alignmentBlend: number;
  pushProgress: number;
}): CameraPose {
  const { splinePose, monitorFrame, fovDeg, aspect, alignmentBlend, pushProgress } = params;
  const distances = computeMonitorDistances(
    monitorFrame.width,
    monitorFrame.height,
    fovDeg,
    aspect
  );

  const alignT = smoothstep01(alignmentBlend);
  const pushT = clamp(pushProgress, 0, 1);

  // During MONITOR_ALIGNMENT (pushT === 0), move from splinePose -> perpendicular alignDistance
  // During SCREEN_PUSH_IN (pushT > 0), dolly straight from alignDistance -> pushInDistance
  const activeDistance = lerp(distances.alignDistance, distances.pushInDistance, pushT);
  const monitorPose = computePerpendicularMonitorPose(monitorFrame, activeDistance);

  // Once pushT > 0, alignmentBlend is 1.0, so camera stays strictly perpendicular along screen normal
  const effectiveAlign = pushT > 0 ? 1 : alignT;

  return {
    position: {
      x: lerp(splinePose.position.x, monitorPose.position.x, effectiveAlign),
      y: lerp(splinePose.position.y, monitorPose.position.y, effectiveAlign),
      z: lerp(splinePose.position.z, monitorPose.position.z, effectiveAlign),
    },
    target: {
      x: lerp(splinePose.target.x, monitorPose.target.x, effectiveAlign),
      y: lerp(splinePose.target.y, monitorPose.target.y, effectiveAlign),
      z: lerp(splinePose.target.z, monitorPose.target.z, effectiveAlign),
    },
  };
}
