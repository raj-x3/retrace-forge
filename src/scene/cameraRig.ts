import * as THREE from 'three';
import {
  solveMonitorTransitionPose,
  type CameraPose,
  type MonitorScreenFrame,
} from './monitorTransitionMath';
import { getMonitorAlignmentBlend } from './transitionStateMachine';

/**
 * Physically verified continuous camera choreography through the existing laboratory:
 *  0.00 - 0.16 : Shot 01 — Enter the laboratory (exterior establishing -> smooth dolly through sliding glass doors)
 *  0.16 - 0.34 : Shot 02 & 03 — Approach CMM-03 granite table closely, lower viewpoint, push in onto ruby probe & rotary fixture
 *  0.34 - 0.42 : Shot 04 — Travel cleanly through the open left half of CMM-03's bridge gantry frame (local X=-0.35, Y=1.38)
 *  0.42 - 0.65 : Shot 05 — Continue down main aisle to Bay 02 Master Plate -> close macro on CAL-014, dial & reference analyzer
 *  0.65 - 0.855: Shot 06 — Track Bay 03 historical staging carts -> optical comparator
 *  0.855 - 0.915: Shot One — Approach Bay 04 computer workstation through glass partition
 *  0.915 - 0.965: Shot Two — Align perpendicular to WorkstationMonitorScreen world transform & dolly in with bezel visible
 *  0.965+ (GSAP): Shot Three — Push into screen surface beyond bezel edges -> Blackout -> Reveal Investigation App
 */
export const CAMERA_POSITION_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(2.2, 2.05, 22.8), // 0.00 - Exterior establishing composition
    new THREE.Vector3(0.45, 1.66, 15.8), // 0.07 - Dolly toward sliding glass airlock doors
    new THREE.Vector3(0.12, 1.56, 11.4), // 0.14 - Passing through outer entrance vestibule
    new THREE.Vector3(1.15, 1.48, 7.6), // 0.21 - Inside cleanroom hall, banking toward CMM-03
    new THREE.Vector3(2.58, 1.32, 4.45), // 0.27 - Lowered inspection viewpoint approaching CMM-03
    new THREE.Vector3(3.18, 1.26, 3.08), // 0.32 - Close push-in at CMM-03 front apron (probe & impeller)
    new THREE.Vector3(3.32, 1.38, 2.34), // 0.36 - Passing cleanly through open CMM-03 bridge gantry arch
    new THREE.Vector3(3.45, 1.42, 1.15), // 0.40 - Exiting behind CMM-03 gantry into laboratory aisle
    new THREE.Vector3(1.55, 1.48, -1.65), // 0.45 - Smooth aisle turn toward Bay 02 master granite table
    new THREE.Vector3(0.28, 1.34, -3.45), // 0.50 - Direct dolly making Bay 02 bench the main subject
    new THREE.Vector3(0.18, 1.22, -4.35), // 0.56 - Close inspection on CAL-014 micrometer & ring gauge
    new THREE.Vector3(-0.54, 1.22, -4.82), // 0.63 - Lateral slide to Reference Analyzer (+0.018 mm alert)
    new THREE.Vector3(-1.65, 1.68, -6.75), // 0.69 - Rising past Bay 02 plate revealing Bay 03 trace links
    new THREE.Vector3(-1.28, 1.38, -8.08), // 0.74 - Close tracking shot at WO-4812 turbine cart
    new THREE.Vector3(0.58, 1.46, -8.72), // 0.80 - Cross-aisle dolly to LOT-209A quarantine bench
    new THREE.Vector3(0.56, 1.42, -10.96), // 0.86 - Medium close-up at Optical Profile Comparator cart
    new THREE.Vector3(-0.25, 1.44, -12.48), // 0.91 - Centering into glass partition doorway framing workstation
    new THREE.Vector3(-0.25, 1.32, -13.15), // 0.95 - Approaching walnut workstation desk
    new THREE.Vector3(-0.25, 1.24, -13.65), // 1.00 - Alignment handoff in front of 32-inch MRB monitor
  ],
  false,
  'centripetal',
  0.45
);

export const CAMERA_TARGET_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(0.0, 1.85, 11.0), // 0.00 - Framing sunlit entrance curtain wall
    new THREE.Vector3(0.15, 1.58, 7.0), // 0.07 - Looking down cleanroom entry vestibule
    new THREE.Vector3(0.85, 1.44, 4.2), // 0.14 - Looking into main laboratory hall
    new THREE.Vector3(3.05, 1.24, 2.45), // 0.21 - Centering CMM-03 coordinate table clear of left headline
    new THREE.Vector3(3.28, 1.18, 2.22), // 0.27 - Framing CMM-03 bridge, impeller & probe head right-of-center
    new THREE.Vector3(3.58, 1.24, 2.24), // 0.32 - Close detail framing of probe stylus & granite bed
    new THREE.Vector3(3.25, 1.32, 0.25), // 0.36 - Looking straight through CMM-03 open bridge arch
    new THREE.Vector3(1.35, 1.2, -3.2), // 0.40 - Turning down aisle toward Bay 02 bench
    new THREE.Vector3(-0.22, 1.12, -5.65), // 0.45 - Centering Bay 02 Master Granite Plate clear of headline
    new THREE.Vector3(-0.28, 1.08, -5.75), // 0.50 - Framing Bay 02 cleanly on right away from left copy
    new THREE.Vector3(-0.20, 1.06, -5.75), // 0.56 - Macro focus on CAL-014 bore micrometer
    new THREE.Vector3(-0.28, 1.05, -5.85), // 0.63 - Framing Reference Analyzer & warning beacon
    new THREE.Vector3(-0.45, 1.02, -9.15), // 0.69 - Looking down Bay 03 optical trace fibers
    new THREE.Vector3(-2.3, 0.96, -9.2), // 0.74 - Locked on WO-4812 turbine cart
    new THREE.Vector3(2.06, 0.98, -9.7), // 0.80 - Locked on LOT-209A quarantine sleeves
    new THREE.Vector3(1.98, 1.14, -12.08), // 0.86 - Locked on Optical Comparator & servo collars
    new THREE.Vector3(-0.25, 1.24, -14.848), // 0.91 - Looking through glass doorway to MRB monitor
    new THREE.Vector3(-0.25, 1.22, -14.848), // 0.95 - Framing workstation monitor & desk
    new THREE.Vector3(-0.25, 1.24, -14.848), // 1.00 - Centered on physical monitor screen
  ],
  false,
  'centripetal',
  0.45
);

/**
 * Exact chapter progress timestamps corresponding 1:1 to the 19 control points above.
 * Mapping progress through these knots avoids arc-length drift from the exterior approach.
 */
export const KNOT_PROGRESS = [
  0.0, 0.07, 0.14, 0.21, 0.27, 0.32, 0.36, 0.4, 0.45, 0.5, 0.56, 0.63, 0.69, 0.74, 0.8, 0.86, 0.91,
  0.95, 1.0,
] as const;

export function progressToCurveParam(progress: number): number {
  const clamped = THREE.MathUtils.clamp(progress, 0, 1);
  const lastIdx = KNOT_PROGRESS.length - 1;
  if (clamped <= KNOT_PROGRESS[0]) return 0;
  if (clamped >= KNOT_PROGRESS[lastIdx]) return 1;
  for (let i = 0; i < lastIdx; i++) {
    const a = KNOT_PROGRESS[i];
    const b = KNOT_PROGRESS[i + 1];
    if (clamped <= b) {
      const localT = (clamped - a) / Math.max(1e-6, b - a);
      return (i + localT) / lastIdx;
    }
  }
  return 1;
}

export function sampleCameraRigAtProgress(
  progress: number,
  outPos: THREE.Vector3,
  outTarget?: THREE.Vector3
): void {
  const u = progressToCurveParam(progress);
  CAMERA_POSITION_CURVE.getPoint(u, outPos);
  if (outTarget) {
    CAMERA_TARGET_CURVE.getPoint(u, outTarget);
  }
}

// Reusable pre-allocated vectors to ensure zero GC inside useFrame
export const _desiredPos = new THREE.Vector3();
export const _desiredTarget = new THREE.Vector3();
export const _currentTarget = new THREE.Vector3(0.0, 1.85, 11.0);
export const _nextDesiredPos = new THREE.Vector3();
export const _tangentVec = new THREE.Vector3();
export const _toTargetVec = new THREE.Vector3();

const _screenWorldPos = new THREE.Vector3();
const _screenWorldQuat = new THREE.Quaternion();
const _screenWorldScale = new THREE.Vector3();
const _screenNormal = new THREE.Vector3();

const _splinePose: CameraPose = {
  position: { x: 0, y: 0, z: 0 },
  target: { x: 0, y: 0, z: 0 },
};

const _monitorFrame: MonitorScreenFrame = {
  center: { x: -0.25, y: 1.24, z: -14.848 },
  normal: { x: 0, y: 0, z: 1 },
  width: 1.12,
  height: 0.63,
};

/**
 * Reads the actual physical monitor screen mesh's world position, orientation normal,
 * and bounding-box dimensions without allocating per-frame garbage.
 */
export function readMonitorScreenFrame(screenObj: THREE.Object3D | null): MonitorScreenFrame {
  if (!screenObj) {
    _monitorFrame.center.x = -0.25;
    _monitorFrame.center.y = 1.24;
    _monitorFrame.center.z = -14.848;
    _monitorFrame.normal.x = 0;
    _monitorFrame.normal.y = 0;
    _monitorFrame.normal.z = 1;
    _monitorFrame.width = 1.12;
    _monitorFrame.height = 0.63;
    return _monitorFrame;
  }

  screenObj.updateWorldMatrix(true, false);
  screenObj.getWorldPosition(_screenWorldPos);
  screenObj.getWorldQuaternion(_screenWorldQuat);
  screenObj.getWorldScale(_screenWorldScale);

  _screenNormal.set(0, 0, 1).applyQuaternion(_screenWorldQuat).normalize();

  let width = 1.12;
  let height = 0.63;
  if (screenObj instanceof THREE.Mesh && screenObj.geometry) {
    if (!screenObj.geometry.boundingBox) {
      screenObj.geometry.computeBoundingBox();
    }
    const bb = screenObj.geometry.boundingBox;
    if (bb) {
      width = (bb.max.x - bb.min.x) * _screenWorldScale.x;
      height = (bb.max.y - bb.min.y) * _screenWorldScale.y;
    }
  }

  _monitorFrame.center.x = _screenWorldPos.x;
  _monitorFrame.center.y = _screenWorldPos.y;
  _monitorFrame.center.z = _screenWorldPos.z;
  _monitorFrame.normal.x = _screenNormal.x;
  _monitorFrame.normal.y = _screenNormal.y;
  _monitorFrame.normal.z = _screenNormal.z;
  _monitorFrame.width = width;
  _monitorFrame.height = height;

  return _monitorFrame;
}

/**
 * Applies MONITOR_ALIGNMENT and SCREEN_PUSH_IN over the spline endpoints using
 * the live monitor mesh's world transform.
 */
export function applyMonitorCameraSolve(params: {
  progress: number;
  pushProgress: number;
  fovDeg: number;
  aspect: number;
  screenObj: THREE.Object3D | null;
  outPos: THREE.Vector3;
  outTarget: THREE.Vector3;
}): void {
  const { progress, pushProgress, fovDeg, aspect, screenObj, outPos, outTarget } = params;
  const alignBlend = getMonitorAlignmentBlend(progress);
  if (alignBlend <= 0 && pushProgress <= 0) return;

  const frame = readMonitorScreenFrame(screenObj);
  _splinePose.position.x = outPos.x;
  _splinePose.position.y = outPos.y;
  _splinePose.position.z = outPos.z;
  _splinePose.target.x = outTarget.x;
  _splinePose.target.y = outTarget.y;
  _splinePose.target.z = outTarget.z;

  const solved = solveMonitorTransitionPose({
    splinePose: _splinePose,
    monitorFrame: frame,
    fovDeg,
    aspect,
    alignmentBlend: pushProgress > 0 ? 1 : alignBlend,
    pushProgress,
  });

  outPos.set(solved.position.x, solved.position.y, solved.position.z);
  outTarget.set(solved.target.x, solved.target.y, solved.target.z);
}

/**
 * Subtle cinema focal length modulation aligned to close table inspections
 * without jarring wide-angle distortion.
 */
export function computeResponsiveFov(aspect: number, progress: number): number {
  const narrowBoost = aspect < 1.1 ? THREE.MathUtils.clamp((1.1 - aspect) * 20, 0, 12) : 0;

  const cmmPulse = Math.exp(-Math.pow((progress - 0.31) / 0.055, 2)) * 4.5;
  const bay02Pulse = Math.exp(-Math.pow((progress - 0.56) / 0.08, 2)) * 6.5;
  const bay03Pulse = Math.exp(-Math.pow((progress - 0.8) / 0.08, 2)) * 5.0;
  const monitorTighten = THREE.MathUtils.smoothstep(progress, 0.89, 0.965) * 6.0;

  const base = 44.5 - cmmPulse - bay02Pulse - bay03Pulse - monitorTighten;
  return THREE.MathUtils.clamp(base + narrowBoost, 33, 56);
}
