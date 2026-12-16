import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialDemoSeed } from '../domain/seedData';
import {
  buildInvestigationIssueAdfPayload,
  createJiraInvestigationIssueViaApi,
  linkRecordToJiraIssueViaApi,
  searchJiraIssuesViaApi,
} from './jiraService';

test('ADF payload includes equipment ID, affected period, and matched records', () => {
  const seed = createInitialDemoSeed();
  const inv = seed.investigations[0];
  const eq = seed.equipment.find((e) => e.equipmentId === 'CAL-014');

  const payload = buildInvestigationIssueAdfPayload({
    input: {
      investigationId: inv.investigationId,
      projectKey: 'QA',
      summary: 'CAL-014 historical impact follow-up',
      issueType: 'Task',
      selectedItemIds: [inv.items[0].itemId],
    },
    investigation: inv,
    equipment: eq,
  });

  assert.equal(payload.fields.project.key, 'QA');
  assert.equal(payload.fields.summary, 'CAL-014 historical impact follow-up');
  assert.equal(payload.fields.issuetype.name, 'Task');
  assert.equal(payload.fields.description.type, 'doc');
  assert.equal(payload.fields.description.version, 1);
  const serialized = JSON.stringify(payload.fields.description);
  assert.ok(serialized.includes('CAL-014'));
  assert.ok(serialized.includes('2026-10-14 to 2026-12-03'));
  assert.ok(serialized.includes(inv.items[0].code));
});

test('createJiraInvestigationIssueViaApi sends valid Jira REST v3 POST request and rejects unverified or error responses', async () => {
  const seed = createInitialDemoSeed();
  const inv = seed.investigations[0];
  const eq = seed.equipment.find((e) => e.equipmentId === 'CAL-014');

  let capturedMethod: string | undefined;
  let capturedRoute: string | undefined;
  let capturedContentType: string | undefined;
  let capturedBody: Record<string, unknown> | undefined;

  const okResult = await createJiraInvestigationIssueViaApi({
    input: {
      investigationId: inv.investigationId,
      projectKey: 'QA',
      summary: 'Investigate CAL-014 drift impact',
      issueType: 'Task',
    },
    investigation: inv,
    equipment: eq,
    actorName: 'M. Lindqvist',
    requestJira: async (routeObj, init) => {
      capturedRoute = routeObj.value;
      capturedMethod = init?.method;
      capturedContentType = init?.headers?.['Content-Type'];
      capturedBody = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
      return {
        ok: true,
        status: 201,
        statusText: 'Created',
        json: async () => ({ id: '10042', key: 'QA-1499' }),
        text: async () => '',
      };
    },
  });
  assert.equal(okResult.ok, true);
  assert.equal(okResult.verified, true);
  assert.equal(okResult.issue?.key, 'QA-1499');
  assert.equal(okResult.issue?.mode, 'forge_jira_api');
  assert.equal(capturedMethod, 'POST');
  assert.ok(capturedRoute?.includes('/rest/api/3/issue'));
  assert.equal(capturedContentType, 'application/json');
  assert.ok(capturedBody && 'fields' in capturedBody);

  // Rejects invalid project key before even calling Jira
  let calledOnInvalid = false;
  const invalidProjResult = await createJiraInvestigationIssueViaApi({
    input: {
      investigationId: inv.investigationId,
      projectKey: '123-bad',
      summary: 'Investigate CAL-014 drift impact',
      issueType: 'Task',
    },
    investigation: inv,
    equipment: eq,
    actorName: 'M. Lindqvist',
    requestJira: async () => {
      calledOnInvalid = true;
      throw new Error('Should not be called');
    },
  });
  assert.equal(calledOnInvalid, false);
  assert.equal(invalidProjResult.ok, false);
  assert.equal(invalidProjResult.verified, false);

  // HTTP 403 permission failure never reports success
  const deniedResult = await createJiraInvestigationIssueViaApi({
    input: {
      investigationId: inv.investigationId,
      projectKey: 'QA',
      summary: 'Investigate CAL-014 drift impact',
      issueType: 'Task',
    },
    investigation: inv,
    equipment: eq,
    actorName: 'M. Lindqvist',
    requestJira: async () => ({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => ({}),
      text: async () => 'Missing write:jira-work permission',
    }),
  });
  assert.equal(deniedResult.ok, false);
  assert.equal(deniedResult.verified, false);
  assert.equal(deniedResult.statusCode, 403);

  // 200 OK without key must NOT report verified creation
  const missingKeyResult = await createJiraInvestigationIssueViaApi({
    input: {
      investigationId: inv.investigationId,
      projectKey: 'QA',
      summary: 'Investigate CAL-014 drift impact',
      issueType: 'Task',
    },
    investigation: inv,
    equipment: eq,
    actorName: 'M. Lindqvist',
    requestJira: async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({}),
      text: async () => '',
    }),
  });
  assert.equal(missingKeyResult.ok, false);
  assert.equal(missingKeyResult.verified, false);
});

test('linkRecordToJiraIssueViaApi and searchJiraIssuesViaApi sanitize queries and handle failures', async () => {
  const seed = createInitialDemoSeed();
  const inv = seed.investigations[0];

  let searchRoute = '';
  const searchRes = await searchJiraIssuesViaApi('QA-1408"\\injection', 'QA', async (routeObj) => {
    searchRoute = routeObj.value;
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({
        issues: [
          {
            key: 'QA-1408',
            fields: {
              summary: 'LOT-209A containment',
              status: { name: 'In Review' },
              issuetype: { name: 'Task' },
              project: { key: 'QA' },
            },
          },
        ],
      }),
      text: async () => '',
    };
  });
  assert.equal(searchRes.ok, true);
  assert.equal(searchRes.verified, true);
  assert.equal(searchRes.issues?.[0]?.key, 'QA-1408');
  assert.ok(searchRoute.includes('/rest/api/3/search/jql'));
  assert.ok(!searchRoute.includes('\\"'));

  const linkRes = await linkRecordToJiraIssueViaApi({
    issueKey: 'QA-1408',
    investigation: inv,
    recordCode: 'LOT-209A',
    actorName: 'M. Lindqvist',
    requestJira: async (routeObj, init) => {
      const urlStr = routeObj.value;
      if (init?.method === 'POST' && urlStr.includes('/comment')) {
        return {
          ok: true,
          status: 201,
          statusText: 'Created',
          json: async () => ({ id: '555' }),
          text: async () => '',
        };
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({
          key: 'QA-1408',
          fields: {
            summary: 'LOT-209A containment',
            status: { name: 'In Review' },
            issuetype: { name: 'Task' },
            project: { key: 'QA' },
          },
        }),
        text: async () => '',
      };
    },
  });
  assert.equal(linkRes.ok, true);
  assert.equal(linkRes.verified, true);
  assert.equal(linkRes.issue?.key, 'QA-1408');

  // If comment POST fails, link must fail cleanly without reporting verified
  const failedCommentLink = await linkRecordToJiraIssueViaApi({
    issueKey: 'QA-1408',
    investigation: inv,
    actorName: 'M. Lindqvist',
    requestJira: async (_routeObj, init) => {
      if (init?.method === 'POST') {
        return {
          ok: false,
          status: 401,
          statusText: 'Unauthorized',
          json: async () => ({}),
          text: async () => 'Unauthorized',
        };
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({ key: 'QA-1408', fields: { summary: 'Test' } }),
        text: async () => '',
      };
    },
  });
  assert.equal(failedCommentLink.ok, false);
  assert.equal(failedCommentLink.verified, false);
  assert.equal(failedCommentLink.statusCode, 401);
});
