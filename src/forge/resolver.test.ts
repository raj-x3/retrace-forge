import assert from 'node:assert/strict';
import test from 'node:test';
import { asPlainPayload, resolveTenantContext } from './resolver';

test('resolveTenantContext rejects missing Forge cloudId or accountId', () => {
  assert.throws(() => resolveTenantContext(undefined), /Unauthorized/);
  assert.throws(() => resolveTenantContext({ cloudId: 'c1' }), /Unauthorized/);
  assert.throws(() => resolveTenantContext({ accountId: 'a1' }), /Unauthorized/);
  assert.throws(() => resolveTenantContext({ cloudId: '  ', accountId: 'a1' }), /Unauthorized/);
});

test('resolveTenantContext extracts verified tenant and sanitizes Jira project key', () => {
  const tenant = resolveTenantContext({
    cloudId: 'cloud-123',
    accountId: '557058:abc12345',
    extension: {
      project: { key: 'mfg', id: '10001' },
    },
  });

  assert.equal(tenant.cloudId, 'cloud-123');
  assert.equal(tenant.accountId, '557058:abc12345');
  assert.equal(tenant.projectKey, 'MFG');

  const fallback = resolveTenantContext({
    cloudId: 'cloud-123',
    accountId: '557058:abc12345',
    extension: {
      project: { key: 'invalid key!' },
    },
  });
  assert.equal(fallback.projectKey, 'QA');

  const fromAri = resolveTenantContext({
    installContext: 'ari:cloud:jira::f47ac10b-58cc-4372-a567-0e02b2c3d479',
    accountId: '557058:abc12345',
  });
  assert.equal(fromAri.cloudId, 'f47ac10b-58cc-4372-a567-0e02b2c3d479');
});

test('asPlainPayload ignores null, arrays, and primitive RPC payloads safely', () => {
  assert.deepEqual(asPlainPayload(null), {});
  assert.deepEqual(asPlainPayload(undefined), {});
  assert.deepEqual(asPlainPayload(['bad']), {});
  assert.deepEqual(asPlainPayload('string-payload'), {});
  assert.deepEqual(asPlainPayload({ issueKey: 'QA-1408' }), { issueKey: 'QA-1408' });
});
