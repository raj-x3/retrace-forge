import api, { route, type APIResponse, type Route } from '@forge/api';
import type {
  CreateJiraIssueInput,
  EquipmentRecord,
  InvestigationRecord,
  JiraIssueLink,
  JiraOperationResult,
} from '../domain/types';
import {
  sanitizeText,
  validateCreateJiraIssueInput,
  validateJiraIssueKey,
} from '../domain/validators';

export type RequestJiraFn = (
  url: Route,
  init?: { method?: string; headers?: Record<string, string>; body?: string }
) => Promise<Pick<APIResponse, 'ok' | 'status' | 'statusText' | 'json' | 'text'>>;

export function buildInvestigationIssueAdfPayload(params: {
  input: CreateJiraIssueInput;
  investigation: InvestigationRecord;
  equipment?: EquipmentRecord;
}) {
  const { input, investigation, equipment } = params;
  const selectedItems =
    input.selectedItemIds && input.selectedItemIds.length > 0
      ? investigation.items.filter((i) => input.selectedItemIds!.includes(i.itemId))
      : investigation.items.slice(0, 12);

  const affectedSummaryLines = selectedItems.map(
    (item) =>
      `${item.code} (${item.categoryLabel}) — ${item.date} — Source: ${item.sourceReference} — Status: ${item.status}`
  );

  return {
    fields: {
      project: { key: input.projectKey },
      summary: input.summary,
      issuetype: { name: input.issueType },
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'heading',
            attrs: { level: 3 },
            content: [
              {
                type: 'text',
                text: `ReTRACE Calibration Impact Investigation (${investigation.investigationId})`,
              },
            ],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: `Equipment: ${investigation.equipmentId}${
                  equipment ? ` — ${equipment.name} (S/N ${equipment.serialNumber}, ${equipment.location})` : ''
                }`,
              },
            ],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: `Affected Period: ${investigation.matchingCriteria.affectedPeriodStart} to ${investigation.matchingCriteria.discoveryDate} | Matched Records: ${investigation.matchingCriteria.matchedRecordCount}`,
              },
            ],
          },
          {
            type: 'bulletList',
            content: (affectedSummaryLines.length > 0
              ? affectedSummaryLines
              : ['No historical usage records matched within window.']
            ).map((line) => ({
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: line }],
                },
              ],
            })),
          },
        ],
      },
    },
  };
}

export async function searchJiraIssuesViaApi(
  query: string,
  projectKey: string,
  requestJira: RequestJiraFn = (url, init) => api.asUser().requestJira(url, init)
): Promise<JiraOperationResult> {
  const cleanQuery = sanitizeText(query, 80).replace(/["\\]/g, '');
  const cleanProject = sanitizeText(projectKey, 20).toUpperCase();

  const jqlParts: string[] = [];
  if (cleanProject && /^[A-Z][A-Z0-9_]{1,15}$/.test(cleanProject)) {
    jqlParts.push(`project = "${cleanProject}"`);
  }
  if (cleanQuery) {
    if (validateJiraIssueKey(cleanQuery)) {
      jqlParts.push(`key = "${cleanQuery.toUpperCase()}"`);
    } else {
      jqlParts.push(`summary ~ "${cleanQuery}"`);
    }
  }
  const jql = jqlParts.length > 0 ? jqlParts.join(' AND ') : 'ORDER BY updated DESC';

  try {
    const res = await requestJira(
      route`/rest/api/3/search/jql?jql=${jql}&maxResults=12&fields=summary,status,issuetype,project`
    );

    if (!res.ok) {
      const errorText = await res.text().catch(() => res.statusText);
      return {
        ok: false,
        mode: 'forge_jira_api',
        verified: false,
        statusCode: res.status,
        error: `Jira search failed (${res.status}): ${errorText || res.statusText}`,
      };
    }

    const body = (await res.json()) as {
      issues?: Array<{
        key?: string;
        fields?: {
          summary?: string;
          status?: { name?: string };
          issuetype?: { name?: string };
          project?: { key?: string };
        };
      }>;
    };

    const issues: JiraIssueLink[] = (body.issues ?? [])
      .filter((i): i is Required<typeof i> => Boolean(i.key))
      .map((i) => ({
        key: i.key!,
        summary: i.fields?.summary ?? 'Jira Issue',
        status: i.fields?.status?.name ?? 'Open',
        issueType: i.fields?.issuetype?.name ?? 'Task',
        projectKey: i.fields?.project?.key ?? cleanProject,
        linkedAt: new Date().toISOString(),
        linkedBy: 'Jira User',
        investigationId: '',
        mode: 'forge_jira_api',
      }));

    return {
      ok: true,
      mode: 'forge_jira_api',
      verified: true,
      issues,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'forge_jira_api',
      verified: false,
      error: err instanceof Error ? err.message : 'Unable to reach Jira REST API.',
    };
  }
}

export async function linkRecordToJiraIssueViaApi(params: {
  issueKey: string;
  investigation: InvestigationRecord;
  recordCode?: string;
  actorName: string;
  requestJira?: RequestJiraFn;
}): Promise<JiraOperationResult> {
  const {
    issueKey,
    investigation,
    recordCode,
    actorName,
    requestJira = (url, init) => api.asUser().requestJira(url, init),
  } = params;

  const cleanKey = sanitizeText(issueKey, 24).toUpperCase();
  if (!validateJiraIssueKey(cleanKey)) {
    return {
      ok: false,
      mode: 'forge_jira_api',
      verified: false,
      error: 'Provide a valid Jira issue key (e.g. QA-1408).',
    };
  }

  try {
    const issueRes = await requestJira(
      route`/rest/api/3/issue/${cleanKey}?fields=summary,status,issuetype,project`
    );

    if (!issueRes.ok) {
      const errorText = await issueRes.text().catch(() => issueRes.statusText);
      return {
        ok: false,
        mode: 'forge_jira_api',
        verified: false,
        statusCode: issueRes.status,
        error: `Could not verify Jira issue ${cleanKey} (${issueRes.status}): ${errorText || issueRes.statusText}`,
      };
    }

    const issueData = (await issueRes.json()) as {
      key?: string;
      fields?: {
        summary?: string;
        status?: { name?: string };
        issuetype?: { name?: string };
        project?: { key?: string };
      };
    };

    if (!issueData?.key) {
      return {
        ok: false,
        mode: 'forge_jira_api',
        verified: false,
        error: `Jira response for ${cleanKey} did not confirm an issue key.`,
      };
    }

    const commentRes = await requestJira(route`/rest/api/3/issue/${cleanKey}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: {
          type: 'doc',
          version: 1,
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: `ReTRACE linked ${recordCode ? `record ${recordCode} in ` : ''}investigation ${investigation.investigationId} (Equipment ${investigation.equipmentId}, period ${investigation.matchingCriteria.affectedPeriodStart} to ${investigation.matchingCriteria.discoveryDate}).`,
                },
              ],
            },
          ],
        },
      }),
    });

    if (!commentRes.ok) {
      return {
        ok: false,
        mode: 'forge_jira_api',
        verified: false,
        statusCode: commentRes.status,
        error: `Verified ${cleanKey} exists, but failed to append provenance comment (${commentRes.status}).`,
      };
    }

    const link: JiraIssueLink = {
      key: issueData.key,
      summary: issueData.fields?.summary ?? 'Linked Jira Issue',
      status: issueData.fields?.status?.name ?? 'Linked',
      issueType: issueData.fields?.issuetype?.name ?? 'Task',
      projectKey: issueData.fields?.project?.key ?? cleanKey.split('-')[0],
      linkedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      linkedBy: actorName,
      investigationId: investigation.investigationId,
      recordCode,
      mode: 'forge_jira_api',
    };

    return {
      ok: true,
      mode: 'forge_jira_api',
      verified: true,
      issue: link,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'forge_jira_api',
      verified: false,
      error: err instanceof Error ? err.message : 'Jira API request failed.',
    };
  }
}

export async function createJiraInvestigationIssueViaApi(params: {
  input: Partial<CreateJiraIssueInput>;
  investigation: InvestigationRecord;
  equipment?: EquipmentRecord;
  actorName: string;
  requestJira?: RequestJiraFn;
}): Promise<JiraOperationResult> {
  const {
    input,
    investigation,
    equipment,
    actorName,
    requestJira = (url, init) => api.asUser().requestJira(url, init),
  } = params;

  const validation = validateCreateJiraIssueInput(input);
  if (!validation.valid || !validation.data) {
    return {
      ok: false,
      mode: 'forge_jira_api',
      verified: false,
      error: Object.values(validation.errors)[0] || 'Invalid Jira issue details.',
    };
  }

  const payload = buildInvestigationIssueAdfPayload({
    input: validation.data,
    investigation,
    equipment,
  });

  try {
    const res = await requestJira(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => res.statusText);
      return {
        ok: false,
        mode: 'forge_jira_api',
        verified: false,
        statusCode: res.status,
        error: `Jira issue creation rejected (${res.status}): ${errorText || res.statusText}`,
      };
    }

    const created = (await res.json()) as { id?: string; key?: string; self?: string };
    if (!created?.key) {
      return {
        ok: false,
        mode: 'forge_jira_api',
        verified: false,
        error: 'Jira API returned 2xx without a confirmed issue key.',
      };
    }

    const link: JiraIssueLink = {
      key: created.key,
      summary: validation.data.summary,
      status: 'Open',
      issueType: validation.data.issueType,
      projectKey: validation.data.projectKey,
      linkedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      linkedBy: actorName,
      investigationId: investigation.investigationId,
      mode: 'forge_jira_api',
    };

    return {
      ok: true,
      mode: 'forge_jira_api',
      verified: true,
      issue: link,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'forge_jira_api',
      verified: false,
      error: err instanceof Error ? err.message : 'Network error calling Jira REST API.',
    };
  }
}
