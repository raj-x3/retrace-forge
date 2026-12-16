import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMonitorDistances,
  computeVisibleBoundsAtDistance,
  solveMonitorTransitionPose,
  type MonitorScreenFrame,
} from './monitorTransitionMath';

const WORKSTATION_MONITOR: MonitorScreenFrame = {
  center: { x: -0.25, y: 1.24, z: -14.848 },
  normal: { x: 0, y: 0, z: 1 },
  width: 1.12,
  height: 0.63,
};

test('monitor push-in distance pushes bezel beyond viewport edges across desktop and mobile aspects', () => {
  const cases = [
    { name: '1440x900 desktop', aspect: 1440 / 900, fov: 38.5 },
    { name: '1920x1080 widescreen', aspect: 16 / 9, fov: 38.5 },
    { name: '2560x1080 ultrawide', aspect: 2560 / 1080, fov: 38.5 },
    { name: '390x844 mobile portrait', aspect: 390 / 844, fov: 50 },
  ];

  for (const c of cases) {
    const dist = computeMonitorDistances(
      WORKSTATION_MONITOR.width,
      WORKSTATION_MONITOR.height,
      c.fov,
      c.aspect
    );

    assert.ok(
      dist.alignDistance > dist.pushInDistance,
      `${c.name}: alignDistance (${dist.alignDistance}) should exceed pushInDistance (${dist.pushInDistance})`
    );
    assert.ok(
      dist.pushInDistance >= 0.2,
      `${c.name}: pushInDistance (${dist.pushInDistance}) must stay well clear of near clip plane`
    );

    const visibleAtPush = computeVisibleBoundsAtDistance(dist.pushInDistance, c.fov, c.aspect);
    assert.ok(
      visibleAtPush.visibleWidth < WORKSTATION_MONITOR.width,
      `${c.name}: visibleWidth (${visibleAtPush.visibleWidth.toFixed(3)}) must be smaller than screen width (${WORKSTATION_MONITOR.width}) so bezel exits viewport`
    );
    assert.ok(
      visibleAtPush.visibleHeight < WORKSTATION_MONITOR.height,
      `${c.name}: visibleHeight (${visibleAtPush.visibleHeight.toFixed(3)}) must be smaller than screen height (${WORKSTATION_MONITOR.height}) so bezel exits viewport`
    );
  }
});

test('solveMonitorTransitionPose aligns perpendicularly and dollies monotonically into screen', () => {
  const splinePose = {
    position: { x: -0.25, y: 1.44, z: -12.6 },
    target: { x: -0.25, y: 1.24, z: -14.85 },
  };

  const atAlignStart = solveMonitorTransitionPose({
    splinePose,
    monitorFrame: WORKSTATION_MONITOR,
    fovDeg: 38.5,
    aspect: 1440 / 900,
    alignmentBlend: 0,
    pushProgress: 0,
  });
  assert.deepEqual(atAlignStart.position, splinePose.position);

  const atAlignEnd = solveMonitorTransitionPose({
    splinePose,
    monitorFrame: WORKSTATION_MONITOR,
    fovDeg: 38.5,
    aspect: 1440 / 900,
    alignmentBlend: 1,
    pushProgress: 0,
  });
  assert.ok(Math.abs(atAlignEnd.position.x - WORKSTATION_MONITOR.center.x) < 1e-6);
  assert.ok(Math.abs(atAlignEnd.position.y - WORKSTATION_MONITOR.center.y) < 1e-6);
  assert.ok(atAlignEnd.position.z > WORKSTATION_MONITOR.center.z + 0.9);
  assert.deepEqual(atAlignEnd.target, WORKSTATION_MONITOR.center);

  const atPushComplete = solveMonitorTransitionPose({
    splinePose,
    monitorFrame: WORKSTATION_MONITOR,
    fovDeg: 38.5,
    aspect: 1440 / 900,
    alignmentBlend: 1,
    pushProgress: 1,
  });
  assert.ok(Math.abs(atPushComplete.position.x - WORKSTATION_MONITOR.center.x) < 1e-6);
  assert.ok(Math.abs(atPushComplete.position.y - WORKSTATION_MONITOR.center.y) < 1e-6);
  assert.ok(atPushComplete.position.z < atAlignEnd.position.z);
  assert.ok(atPushComplete.position.z > WORKSTATION_MONITOR.center.z + 0.2);
});
