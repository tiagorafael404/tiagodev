import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import worker from '../worker.js';

const originalFetch = globalThis.fetch;
after(() => { globalThis.fetch = originalFetch; });
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = {
  FIREBASE_PROJECT_ID: 'test-project',
  FIREBASE_SERVICE_ACCOUNT_EMAIL: 'service@example.test',
  FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  ADMIN_UIDS: 'admin-uid'
};
const token = uid => [
  'header',
  Buffer.from(JSON.stringify({ sub: uid, aud: 'test-project', iss: 'https://securetoken.google.com/test-project' })).toString('base64url'),
  'signature'
].join('.');
const request = (uid, query = '') => new Request(`https://example.test/api/admin/accounts${query}`, {
  headers: uid ? { authorization: `Bearer ${token(uid)}` } : {}
});

test('rejects missing and non-admin credentials before any privileged requests', async () => {
  globalThis.fetch = () => { throw new Error('Unexpected upstream request'); };
  assert.equal((await worker.fetch(request(), env)).status, 401);
  assert.equal((await worker.fetch(request('other-uid'), env)).status, 403);
  assert.equal((await worker.fetch(request('admin-uid'), { ...env, ADMIN_UIDS: '' })).status, 503);
});

test('does not trust an unverified admin token', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(null, { status: 401 }); };
  const response = await worker.fetch(request('admin-uid'), env);
  assert.equal(response.status, 403);
  assert.equal(calls, 1);
});

test('returns a page of accounts with their own phones, including accounts without profiles', async () => {
  globalThis.fetch = async (target, options = {}) => {
    const url = new URL(target);
    if (url.hostname === 'firestore.googleapis.com' && url.pathname.endsWith('/websites')) {
      assert.equal(options.headers.authorization, `Bearer ${token('admin-uid')}`);
      return Response.json({});
    }
    if (url.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'service-token' });
    if (url.hostname === 'identitytoolkit.googleapis.com') {
      assert.equal(url.searchParams.get('maxResults'), '20');
      assert.equal(url.searchParams.get('nextPageToken'), 'next-page');
      return Response.json({
        users: [
          { localId: 'one', displayName: 'First', email: 'one@example.test', passwordHash: 'not-returned' },
          { localId: 'two', email: 'two@example.test' }
        ],
        nextPageToken: 'another-page'
      });
    }
    if (url.pathname.endsWith('/accountProfiles/one')) {
      return Response.json({ fields: { phone: { stringValue: '+351 912 345 678' } } });
    }
    if (url.pathname.endsWith('/accountProfiles/two')) return new Response(null, { status: 404 });
    throw new Error('Unexpected upstream request');
  };
  const response = await worker.fetch(request('admin-uid', '?pageToken=next-page'), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    accounts: [
      { name: 'First', email: 'one@example.test', phone: '+351 912 345 678' },
      { name: '', email: 'two@example.test', phone: '' }
    ],
    nextPageToken: 'another-page'
  });
});

test('reports profile read errors instead of claiming no phone exists', async () => {
  globalThis.fetch = async target => {
    const url = new URL(target);
    if (url.pathname.endsWith('/websites')) return Response.json({});
    if (url.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'service-token' });
    if (url.hostname === 'identitytoolkit.googleapis.com') return Response.json({ users: [{ localId: 'one' }] });
    return new Response(null, { status: 500 });
  };
  const response = await worker.fetch(request('admin-uid'), env);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Não foi possível carregar as contas.' });
});
