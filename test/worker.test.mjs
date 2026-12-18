import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';

const keys = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify']
);
const exported = new Uint8Array(await crypto.subtle.exportKey('pkcs8', keys.privateKey));
const env = {
  PAYMENTS_TEST_ENABLED: 'true',
  stripe_secret_key: 'sk_test_example',
  STRIPE_PUBLISHABLE_KEY: 'pk_test_example',
  STRIPE_WEBHOOK_SECRET: 'whsec_example',
  FIREBASE_PROJECT_ID: 'test-project',
  FIREBASE_SERVICE_ACCOUNT_EMAIL: 'test@example.invalid',
  FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY: `-----BEGIN PRIVATE KEY-----\n${Buffer.from(exported).toString('base64')}\n-----END PRIVATE KEY-----`,
  PLAN_TEST_RATE_LIMITER: { limit: async () => ({ success: true }) }
};
const origin = 'http://localhost:5500';
const sessionId = 'cs_test_123';
const input = {
  plan: 'Starter', name: 'Test website', email: 'test@example.com', phone: '123456789',
  phoneCountry: 'Portugal (+351)', domain: 'example.com', notes: 'Example'
};

function request(path, body, headers = {}) {
  return new Request(`https://worker.example${path}`, {
    method: 'POST', headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.1', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

async function sign(payload, timestamp = Math.floor(Date.now() / 1000)) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`));
  return `t=${timestamp},v1=${Buffer.from(signature).toString('hex')}`;
}

function event(paymentStatus = 'paid') {
  return {
    type: 'checkout.session.completed', livemode: false, created: Math.floor(Date.now() / 1000),
    data: { object: {
      object: 'checkout.session', id: sessionId, livemode: false, metadata: { application: 'tiagodev-plans' },
      payment_status: paymentStatus, amount_total: 14900, currency: 'eur'
    } }
  };
}

test('API routes remain in the Worker and other paths use static assets', async () => {
  const assetPaths = [];
  const envWithAssets = {
    ...env,
    ASSETS: {
      fetch: async request => {
        assetPaths.push(new URL(request.url).pathname);
        return new Response('static asset');
      }
    }
  };

  const hello = await worker.fetch(new Request('https://worker.example/api/hello'), envWithAssets);
  assert.equal(hello.status, 200);
  assert.equal((await hello.json()).ok, true);

  const page = await worker.fetch(new Request('https://worker.example/plans.html'), envWithAssets);
  assert.equal(await page.text(), 'static asset');
  assert.deepEqual(assetPaths, ['/plans.html']);
});

test('checkout de teste valida, regista e processa o webhook sem duplicados', async t => {
  const documents = new Map();
  let stripeCalls = 0;
  let failDelete = false;
  t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
    const target = new URL(url);
    if (target.host === 'oauth2.googleapis.com') return Response.json({ access_token: 'token' });
    if (target.host === 'api.stripe.com') {
      stripeCalls += 1;
      const params = new URLSearchParams(options.body);
      assert.equal(params.get('line_items[0][price_data][unit_amount]'), '14900');
      assert.equal(params.get('ui_mode'), 'embedded_page');
      return Response.json({ id: sessionId, client_secret: 'secret', livemode: false });
    }
    assert.equal(target.host, 'firestore.googleapis.com');
    const match = target.pathname.match(/\/documents\/(pendingPlanPayments|websites)(?:\/([^/]+))?$/);
    assert(match);
    const collection = match[1];
    const id = match[2] || target.searchParams.get('documentId');
    const key = `${collection}/${id}`;
    if (options.method === 'POST') {
      if (documents.has(key)) return new Response(null, { status: 409 });
      documents.set(key, JSON.parse(options.body));
      return Response.json(documents.get(key));
    }
    if (options.method === 'DELETE') {
      if (failDelete) return new Response(null, { status: 500 });
      if (!documents.delete(key)) return new Response(null, { status: 404 });
      return new Response(null, { status: 200 });
    }
    return documents.has(key) ? Response.json(documents.get(key)) : new Response(null, { status: 404 });
  });

  const health = await worker.fetch(new Request('https://worker.example/health'), env);
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'teste certo');
  assert.equal((await worker.fetch(request('/api/plans/test-checkout', input, { origin: 'https://other.example' }), env)).status, 403);
  assert.equal((await worker.fetch(request('/api/plans/test-checkout', input), { ...env, stripe_secret_key: 'sk_live_example' })).status, 503);
  assert.equal((await worker.fetch(request('/api/plans/test-checkout', input), { ...env, PLAN_TEST_RATE_LIMITER: null })).status, 503);
  assert.equal((await worker.fetch(request('/api/plans/test-checkout', input), { ...env, PLAN_TEST_RATE_LIMITER: { limit: async () => ({ success: false }) } })).status, 429);
  assert.equal((await worker.fetch(request('/api/plans/test-checkout', { ...input, plan: 'toString' }), env)).status, 400);
  assert.equal(stripeCalls, 0);

  const checkout = await worker.fetch(request('/api/plans/test-checkout', input), env);
  assert.equal(checkout.status, 200);
  assert.equal((await checkout.json()).publishableKey, 'pk_test_example');
  assert(documents.has(`pendingPlanPayments/${sessionId}`));
  assert.equal(documents.get(`pendingPlanPayments/${sessionId}`).fields.amount.stringValue, '14900');

  const payload = JSON.stringify(event());
  assert.equal((await worker.fetch(request('/api/plans/test-webhook', payload, { 'stripe-signature': 't=1,v1=00' }), env)).status, 400);
  assert.equal((await worker.fetch(request('/api/plans/test-webhook', payload, { 'stripe-signature': await sign(payload, 1) }), env)).status, 400);
  const unpaid = JSON.stringify(event('unpaid'));
  assert.equal((await worker.fetch(request('/api/plans/test-webhook', unpaid, { 'stripe-signature': await sign(unpaid) }), env)).status, 200);
  assert.equal(documents.has(`websites/${sessionId}`), false);

  const wrongAmount = event();
  wrongAmount.data.object.amount_total = 1;
  const wrongPayload = JSON.stringify(wrongAmount);
  assert.equal((await worker.fetch(request('/api/plans/test-webhook', wrongPayload, { 'stripe-signature': await sign(wrongPayload) }), env)).status, 500);
  assert.equal(documents.has(`websites/${sessionId}`), false);

  failDelete = true;
  assert.equal((await worker.fetch(request('/api/plans/test-webhook', payload, { 'stripe-signature': await sign(payload) }), env)).status, 500);
  assert.equal(documents.get(`websites/${sessionId}`).fields.paymentMode.stringValue, 'teste');
  documents.get(`websites/${sessionId}`).fields.status.stringValue = 'Concluído';
  failDelete = false;
  assert.equal((await worker.fetch(request('/api/plans/test-webhook', payload, { 'stripe-signature': await sign(payload) }), { ...env, PAYMENTS_TEST_ENABLED: 'false' })).status, 200);
  assert.equal(documents.has(`pendingPlanPayments/${sessionId}`), false);
  assert.equal(documents.get(`websites/${sessionId}`).fields.status.stringValue, 'Concluído');
  assert.equal((await worker.fetch(request('/api/plans/test-webhook', payload, { 'stripe-signature': await sign(payload) }), env)).status, 200);
});

test('checkout live usa Elements e só regista o pagamento confirmado pelo webhook', async t => {
  const liveEnv = {
    ...env,
    STRIPE_ELEMENTS_ENABLED: 'true',
    stripe_secret_key: 'rk_live_example',
    STRIPE_PUBLISHABLE_KEY: 'pk_live_example',
    PLAN_LIVE_RATE_LIMITER: { limit: async () => ({ success: true }) }
  };
  const documents = new Map();
  const sessionId = 'cs_live_456';
  let stripeCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
    const target = new URL(url);
    if (target.host === 'oauth2.googleapis.com') return Response.json({ access_token: 'token' });
    if (target.host === 'api.stripe.com') {
      stripeCalls += 1;
      const params = new URLSearchParams(options.body);
      assert.equal(params.get('ui_mode'), 'elements');
      assert.equal(params.get('line_items[0][price_data][unit_amount]'), '14900');
      assert.match(params.get('return_url'), /\/pt\/plans\.html\?session_id=/);
      return Response.json({
        id: sessionId, client_secret: 'live_secret', livemode: true, ui_mode: 'elements'
      });
    }

    assert.equal(target.host, 'firestore.googleapis.com');
    const match = target.pathname.match(/\/documents\/(pendingPlanPayments|websites)(?:\/([^/]+))?$/);
    assert(match);
    const collection = match[1];
    const id = match[2] || target.searchParams.get('documentId');
    const key = `${collection}/${id}`;
    if (options.method === 'POST') {
      if (documents.has(key)) return new Response(null, { status: 409 });
      documents.set(key, JSON.parse(options.body));
      return Response.json(documents.get(key));
    }
    if (options.method === 'DELETE') {
      if (!documents.delete(key)) return new Response(null, { status: 404 });
      return new Response(null, { status: 200 });
    }
    return documents.has(key) ? Response.json(documents.get(key)) : new Response(null, { status: 404 });
  });

  assert.equal((await worker.fetch(request('/api/plans/checkout', input, {
    origin: 'https://tiagodev.com'
  }), { ...liveEnv, STRIPE_ELEMENTS_ENABLED: 'false' })).status, 503);
  assert.equal((await worker.fetch(request('/api/plans/checkout', input, {
    origin: 'https://other.example'
  }), liveEnv)).status, 403);
  assert.equal((await worker.fetch(request('/api/plans/checkout', input, {
    origin: 'https://tiagodev.com'
  }), { ...liveEnv, PLAN_LIVE_RATE_LIMITER: { limit: async () => ({ success: false }) } })).status, 429);
  assert.equal(stripeCalls, 0);

  const checkout = await worker.fetch(request('/api/plans/checkout', { ...input, language: 'pt' }, {
    origin: 'https://tiagodev.com'
  }), liveEnv);
  assert.equal(checkout.status, 200);
  assert.equal((await checkout.json()).publishableKey, 'pk_live_example');
  assert.equal(stripeCalls, 1);
  assert(documents.has(`pendingPlanPayments/${sessionId}`));

  const eventData = {
    type: 'checkout.session.completed',
    livemode: true,
    created: Math.floor(Date.now() / 1000),
    data: { object: {
      object: 'checkout.session',
      id: sessionId,
      livemode: true,
      ui_mode: 'elements',
      metadata: { application: 'tiagodev-plans', plan: 'Starter' },
      payment_status: 'paid',
      amount_total: 14900,
      currency: 'eur'
    } }
  };
  const wrongAmountPayload = JSON.stringify({
    ...eventData,
    data: { object: { ...eventData.data.object, amount_total: 1 } }
  });
  const wrongAmount = await worker.fetch(request('/api/plans/webhook', wrongAmountPayload, {
    'stripe-signature': await sign(wrongAmountPayload)
  }), liveEnv);
  assert.equal(wrongAmount.status, 500);
  assert.equal(documents.has(`websites/${sessionId}`), false);

  const payload = JSON.stringify(eventData);
  const webhook = await worker.fetch(request('/api/plans/webhook', payload, {
    'stripe-signature': await sign(payload)
  }), liveEnv);
  assert.equal(webhook.status, 200);
  assert.equal(documents.get(`websites/${sessionId}`).fields.paymentMode.stringValue, 'live');
  assert.equal(documents.has(`pendingPlanPayments/${sessionId}`), false);
});

test('checkout live regista a causa de falhas de configuração sem a expor ao cliente', async t => {
  const liveEnv = {
    ...env,
    STRIPE_ELEMENTS_ENABLED: 'true',
    stripe_secret_key: 'rk_live_example',
    STRIPE_PUBLISHABLE_KEY: 'pk_live_example',
    PLAN_LIVE_RATE_LIMITER: { limit: async () => ({ success: true }) }
  };
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));
  const log = t.mock.method(console, 'error', () => {});

  const response = await worker.fetch(request('/api/plans/checkout', input, {
    origin: 'https://tiagodev.com'
  }), liveEnv);
  assert.equal(response.status, 500);
  assert.equal(log.mock.calls[0].arguments[0], 'Live checkout failed: Firebase authentication failed (401)');
  assert.doesNotMatch(JSON.stringify(await response.json()), /Firebase/);
});
