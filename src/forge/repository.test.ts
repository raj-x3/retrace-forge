import assert from 'node:assert/strict';
import test from 'node:test';
import { RetraceRepository, type KeyValueDriver } from './repository';

function createMemoryDriver(): KeyValueDriver {
  const store = new Map<string, unknown>();
  return {
    async get<T>(key: string): Promise<T | undefined> {
      const value = store.get(key);
      return value === undefined ? undefined : (structuredClone(value) as T);
    },
    async set<T>(key: string, value: T): Promise<void> {
      store.set(key, structuredClone(value));
    },
    async delete(key: string): Promise<void> {
      store.delete(key);
    },
  };
}

const RUNTIME = {
  environment: 'forge' as const,
  projectKey: 'QA',
  projectName: 'Jira Project QA',
  accountId: 'acc-123456',
  userDisplayName: 'M. Lindqvist',
  cloudId: 'cloud-abc',
};

test('repository initializes CAL-014 and INV-044 safely and isolates tenants by cloudId', async () => {
  const kv = createMemoryDriver();
  const repoA = new RetraceRepository(kv, 'cloud-tenant-a');
  const repoB = new RetraceRepository(kv, 'cloud-tenant-b');

  const stateA = await repoA.getWorkspaceState({ ...RUNTIME, cloudId: 'cloud-tenant-a' });
  assert.ok(stateA.equipment.some((e) => e.equipmentId === 'CAL-014' && e.isDemoData === true));
  assert.ok(stateA.investigations.some((i) => i.investigationId === 'INV-044' && i.isDemoData === true));

  await repoA.registerEquipment({
    equipmentId: 'CAL-999',
    name: 'Tenant A Laser Tracker',
    type: 'Laser Tracker',
    manufacturer: 'Leica',
    serialNumber: 'LT-9991',
    location: 'Bay 05',
    calibrationStatus: 'verified',
    lastCalibrationDate: '2026-12-01',
    nextCalibrationDate: '2027-06-01',
  });

  const stateB = await repoB.getWorkspaceState({ ...RUNTIME, cloudId: 'cloud-tenant-b' });
  assert.equal(stateB.equipment.some((e) => e.equipmentId === 'CAL-999'), false);
});

test('resetDemoData restores CAL-014 and INV-044 without erasing user-created records', async () => {
  const kv = createMemoryDriver();
  const repo = new RetraceRepository(kv, 'cloud-abc');

  await repo.getWorkspaceState(RUNTIME);

  // User creates real equipment, usage, failure event, investigation, and Jira link
  const createdEq = await repo.registerEquipment({
    equipmentId: 'CAL-777',
    name: 'Thread Ring Gauge Set',
    type: 'Thread Gauge',
    manufacturer: 'Mahr',
    serialNumber: 'TRG-7770',
    location: 'Bay 04 · Receiving QC',
    calibrationStatus: 'verified',
    lastCalibrationDate: '2026-11-01',
    nextCalibrationDate: '2027-05-01',
  });
  assert.equal(createdEq.isDemoData, false);

  const usageRes = await repo.recordUsage({
    equipmentId: 'CAL-777',
    workOrderId: 'WO-9001',
    recordType: 'work_order',
    usedAt: '2026-12-05T09:15:00Z',
    sourceReference: 'Traveler_WO9001.pdf',
    evidenceReferences: ['Traveler_WO9001.pdf'],
    description: 'High-pressure fitting thread pitch verification',
  });
  assert.equal(usageRes.usage.isDemoData, false);

  const failureRes = await repo.createCalibrationFailureEvent(
    {
      equipmentId: 'CAL-777',
      affectedPeriodStart: '2026-12-01',
      discoveryDate: '2026-12-10',
      measuredDeviation: '+0.012 mm pitch wear',
      permittedDeviation: '±0.004 mm',
      certificateRef: 'AsFound_CAL777.pdf',
      description: 'Pitch diameter exceeded wear limit during scheduled verification.',
    },
    'M. Lindqvist'
  );
  assert.equal(failureRes.event.isDemoData, false);
  assert.equal(failureRes.investigation.isDemoData, false);

  await repo.recordJiraLink({
    key: 'QA-2100',
    summary: 'Follow up CAL-777 thread gauge recalibration',
    status: 'Open',
    issueType: 'Task',
    projectKey: 'QA',
    linkedAt: '2026-12-10 12:00 UTC',
    linkedBy: 'M. Lindqvist',
    investigationId: failureRes.investigation.investigationId,
    mode: 'forge_jira_api',
    isDemoData: false,
  });

  // Modify a demo investigation item decision before resetting
  const beforeReset = await repo.getWorkspaceState(RUNTIME);
  const inv044Before = beforeReset.investigations.find((i) => i.investigationId === 'INV-044')!;
  const item105 = inv044Before.items.find((i) => i.usageId === 'USG-105')!;
  await repo.submitReviewDecision({
    investigationId: 'INV-044',
    itemId: item105.itemId,
    decision: 'cleared',
    reviewer: 'M. Lindqvist',
    reason: 'Temporary demo decision prior to reset',
    supportingEvidence: 'CMM_Export_TR9942.csv',
  });

  // Reset demo data
  await repo.resetDemoData();
  const afterReset = await repo.getWorkspaceState(RUNTIME);

  // Real user records MUST still be intact
  assert.ok(afterReset.equipment.some((e) => e.equipmentId === 'CAL-777' && e.isDemoData === false));
  assert.ok(afterReset.usageRecords.some((u) => u.workOrderId === 'WO-9001' && u.isDemoData === false));
  assert.ok(afterReset.calibrationEvents.some((c) => c.equipmentId === 'CAL-777' && c.isDemoData === false));
  assert.ok(
    afterReset.investigations.some(
      (i) => i.investigationId === failureRes.investigation.investigationId && i.isDemoData === false
    )
  );
  assert.ok(afterReset.jiraLinks.some((l) => l.key === 'QA-2100' && l.mode === 'forge_jira_api'));

  // Seeded CAL-014 and INV-044 MUST be restored to original seeded state
  const inv044 = afterReset.investigations.find((i) => i.investigationId === 'INV-044');
  assert.ok(inv044);
  assert.equal(inv044.isDemoData, true);
  const usg105 = inv044.items.find((i) => i.usageId === 'USG-105');
  assert.equal(usg105?.status, 'pending_review');
});
