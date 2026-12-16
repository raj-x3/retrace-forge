import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_TRANSITION_SNAPSHOT,
  TRANSITION_THRESHOLDS,
  assertTransitionInvariants,
  canTriggerForwardGateway,
  canTriggerReverseGateway,
  getMonitorAlignmentBlend,
  getScrollPhaseForProgress,
  type TransitionSnapshot,
} from './transitionStateMachine';

test('maps scroll progress cleanly across pre-gateway phases', () => {
  assert.equal(getScrollPhaseForProgress(0.0), 'LABORATORY_TRAVEL');
  assert.equal(getScrollPhaseForProgress(0.79), 'LABORATORY_TRAVEL');
  assert.equal(getScrollPhaseForProgress(0.855), 'WORKSTATION_APPROACH');
  assert.equal(getScrollPhaseForProgress(0.90), 'WORKSTATION_APPROACH');
  assert.equal(getScrollPhaseForProgress(0.915), 'MONITOR_ALIGNMENT');
  assert.equal(getScrollPhaseForProgress(0.964), 'MONITOR_ALIGNMENT');
});

test('computes bounded monitor alignment blend from monitorAlignmentStart to full alignment', () => {
  assert.equal(getMonitorAlignmentBlend(0.88), 0);
  assert.equal(getMonitorAlignmentBlend(TRANSITION_THRESHOLDS.monitorAlignmentStart), 0);
  const mid = TRANSITION_THRESHOLDS.monitorAlignmentStart + 0.018;
  assert.ok(Math.abs(getMonitorAlignmentBlend(mid) - 0.5) < 1e-6);
  assert.equal(getMonitorAlignmentBlend(0.955), 1);
  assert.equal(getMonitorAlignmentBlend(TRANSITION_THRESHOLDS.gatewayTrigger), 1);
  assert.equal(getMonitorAlignmentBlend(1.0), 1);
});

test('forward gateway trigger guards against premature or duplicate activation', () => {
  const idleAligned: TransitionSnapshot = {
    ...INITIAL_TRANSITION_SNAPSHOT,
    phase: 'MONITOR_ALIGNMENT',
  };
  assert.equal(canTriggerForwardGateway(idleAligned, 0.94), false);
  assert.equal(canTriggerForwardGateway(idleAligned, 0.965), true);

  const alreadyPushing: TransitionSnapshot = {
    ...idleAligned,
    phase: 'SCREEN_PUSH_IN',
    direction: 'forward',
  };
  assert.equal(canTriggerForwardGateway(alreadyPushing, 0.99), false);

  const alreadyActive: TransitionSnapshot = {
    ...idleAligned,
    phase: 'INVESTIGATION_ACTIVE',
    direction: 'idle',
    labVisible: false,
    appMounted: true,
    appInteractive: true,
    appRevealProgress: 1,
  };
  assert.equal(canTriggerForwardGateway(alreadyActive, 1.0), false);
});

test('reverse gateway trigger is only allowed when investigation app is idle-active', () => {
  assert.equal(canTriggerReverseGateway(INITIAL_TRANSITION_SNAPSHOT), false);

  const active: TransitionSnapshot = {
    ...INITIAL_TRANSITION_SNAPSHOT,
    phase: 'INVESTIGATION_ACTIVE',
    direction: 'idle',
    labVisible: false,
    appMounted: true,
    appInteractive: true,
    appRevealProgress: 1,
  };
  assert.equal(canTriggerReverseGateway(active), true);

  const midReverse: TransitionSnapshot = {
    ...active,
    phase: 'BLACKOUT',
    direction: 'reverse',
    appInteractive: false,
  };
  assert.equal(canTriggerReverseGateway(midReverse), false);
});

test('assertTransitionInvariants rejects premature dashboard mounting or visible lab behind active app', () => {
  assert.doesNotThrow(() => assertTransitionInvariants(INITIAL_TRANSITION_SNAPSHOT));

  assert.throws(() =>
    assertTransitionInvariants({
      ...INITIAL_TRANSITION_SNAPSHOT,
      phase: 'SCREEN_PUSH_IN',
      appMounted: true,
    })
  );

  assert.throws(() =>
    assertTransitionInvariants({
      ...INITIAL_TRANSITION_SNAPSHOT,
      phase: 'APPLICATION_REVEAL',
      appMounted: true,
      appInteractive: true,
      labVisible: false,
    })
  );

  assert.throws(() =>
    assertTransitionInvariants({
      ...INITIAL_TRANSITION_SNAPSHOT,
      phase: 'INVESTIGATION_ACTIVE',
      appMounted: true,
      appInteractive: true,
      labVisible: true,
    })
  );
});
