import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyHumanReviewDecision,
  computeOverviewMetrics,
  reconstructHistoricalImpact,
} from './reconstructionEngine';
import { createInitialDemoSeed } from './seedData';
import {
  validateCalibrationEventInput,
  validateEquipmentInput,
  validateReviewDecisionInput,
} from './validators';

test('deterministic reconstruction matches exact equipment and inclusive date window only', () => {
  const seed = createInitialDemoSeed();
  const cal014 = seed.equipment.find((e) => e.equipmentId === 'CAL-014')!;
  const event = seed.calibrationEvents[0];

  const inv = reconstructHistoricalImpact({
    investigationId: 'INV-TEST-01',
    event,
    equipment: cal014,
    usageRecords: seed.usageRecords,
    evidenceArtifacts: seed.evidenceArtifacts,
  });

  // Seed has 27 CAL-014 records within 2026-10-14..2026-12-03, plus 1 outside (USG-099 on 2026-10-08)
  // and 1 on CMM-03 (USG-201). Only the 27 matching CAL-014 records should appear.
  assert.equal(inv.matchingCriteria.matchedRecordCount, 27);
  assert.equal(inv.items.length, 27);
  assert.ok(!inv.items.some((i) => i.usageId === 'USG-099'), 'Out-of-window record must be excluded');
  assert.ok(!inv.items.some((i) => i.usageId === 'USG-201'), 'Different equipment record must be excluded');
  assert.equal(inv.matchingCriteria.equipmentId, 'CAL-014');
  assert.equal(inv.matchingCriteria.inclusiveBounds, true);
});

test('incomplete evidence and duplicate usage records are explicitly flagged without fabrication', () => {
  const seed = createInitialDemoSeed();
  const cal014 = seed.equipment.find((e) => e.equipmentId === 'CAL-014')!;
  const event = seed.calibrationEvents[0];

  // Add an intentional duplicate of USG-102 on same date/workOrder
  const usageWithDuplicate = [
    ...seed.usageRecords,
    {
      ...seed.usageRecords.find((u) => u.usageId === 'USG-102')!,
      usageId: 'USG-102-DUP',
    },
  ];

  const inv = reconstructHistoricalImpact({
    investigationId: 'INV-TEST-02',
    event,
    equipment: cal014,
    usageRecords: usageWithDuplicate,
    evidenceArtifacts: seed.evidenceArtifacts,
  });

  // USG-121 has empty sourceReference & evidenceReferences
  const incompleteItem = inv.items.find((i) => i.usageId === 'USG-121');
  assert.ok(incompleteItem, 'USG-121 should exist in matched records');
  assert.equal(incompleteItem.incompleteData, true);
  assert.ok(incompleteItem.missingEvidenceFlags.length >= 2);
  assert.ok(inv.incompleteItemIds.includes(incompleteItem.itemId));

  // Duplicate detection
  const dupItem = inv.items.find((i) => i.usageId === 'USG-102-DUP');
  assert.ok(dupItem?.duplicateWarning, 'Duplicate usage record should carry duplicateWarning');
  assert.ok(inv.duplicateUsageIds.includes('USG-102-DUP'));
});

test('empty usage records produce valid investigation graph without fabricated records', () => {
  const seed = createInitialDemoSeed();
  const cmm = seed.equipment.find((e) => e.equipmentId === 'CMM-03')!;

  const inv = reconstructHistoricalImpact({
    investigationId: 'INV-EMPTY',
    event: {
      eventId: 'EVT-CMM-01',
      equipmentId: 'CMM-03',
      equipmentName: cmm.name,
      location: cmm.location,
      discoveryDate: '2026-12-01',
      affectedPeriodStart: '2026-11-20',
      measuredDeviation: '+0.006 mm',
      permittedDeviation: '±0.0025 mm',
      certificateRef: 'CMM_Fail.pdf',
      additionalRefs: [],
      description: 'Test zero usage window',
      createdBy: 'Tester',
      createdAt: '2026-12-01T12:00:00Z',
    },
    equipment: cmm,
    usageRecords: [],
    evidenceArtifacts: [],
  });

  assert.equal(inv.items.length, 0);
  assert.equal(inv.graphNodes.length, 3); // Equipment, Evidence, Decision only
  assert.ok(inv.graphNodes.some((n) => n.category === 'equipment'));
  assert.ok(inv.graphNodes.some((n) => n.category === 'evidence'));
  assert.ok(inv.graphNodes.some((n) => n.category === 'decision'));
});

test('human review workflow updates item status, preserves immutable audit history, and updates metrics', () => {
  const seed = createInitialDemoSeed();
  const inv044 = seed.investigations[0];
  const targetItem = inv044.items.find((i) => i.usageId === 'USG-105')!;
  const beforeHistoryLen = targetItem.reviewHistory.length;

  const updated = applyHumanReviewDecision(inv044, {
    itemId: targetItem.itemId,
    decision: 'retest_required',
    reviewer: 'K. Lindgren (QA Lead)',
    reason: 'Optical comparator OPT-02 scheduled for 42.004 mm verification',
    supportingEvidence: 'OPT02_Schedule_Dec12.pdf',
    timestamp: '2026-12-12 18:00 UTC',
  });

  const updatedItem = updated.items.find((i) => i.itemId === targetItem.itemId)!;
  assert.equal(updatedItem.status, 'retest_required');
  assert.equal(updatedItem.reviewHistory.length, beforeHistoryLen + 1);
  assert.equal(updatedItem.reviewHistory.at(-1)?.reviewer, 'K. Lindgren (QA Lead)');

  const metrics = computeOverviewMetrics(seed.equipment, [updated]);
  assert.equal(metrics.registeredEquipment, 4);
  assert.equal(metrics.activeCalibrationExceptions, 1);
  assert.equal(metrics.openInvestigations, 1);
});

test('validators reject invalid date ordering, invalid equipment IDs, and missing review evidence', () => {
  const badCal = validateCalibrationEventInput({
    equipmentId: 'CAL-014',
    discoveryDate: '2026-11-01',
    affectedPeriodStart: '2026-11-15', // after discovery
    measuredDeviation: '+0.015 mm',
    permittedDeviation: '±0.005 mm',
    certificateRef: 'Cert.pdf',
    description: 'Out of tolerance description text',
  });
  assert.equal(badCal.valid, false);
  assert.ok(badCal.errors.affectedPeriodStart);

  const badEq = validateEquipmentInput({
    equipmentId: 'bad id!',
    name: 'X',
    type: 'Micrometer',
    manufacturer: 'Mitutoyo',
    serialNumber: '12',
    location: 'Bay 1',
    calibrationStatus: 'verified',
    lastCalibrationDate: '2026-12-01',
    nextCalibrationDate: '2026-11-01',
  });
  assert.equal(badEq.valid, false);
  assert.ok(badEq.errors.equipmentId);
  assert.ok(badEq.errors.nextCalibrationDate);

  const badReview = validateReviewDecisionInput({
    investigationId: 'INV-044',
    itemId: 'item-usg-105',
    decision: 'cleared',
    reviewer: '',
    reason: 'ok',
    supportingEvidence: '',
  });
  assert.equal(badReview.valid, false);
  assert.ok(badReview.errors.reviewer);
  assert.ok(badReview.errors.reason);
  assert.ok(badReview.errors.supportingEvidence);
});
