const PLAN_PRICES = { Starter: 100, Business: 24900, Premium: 39900 };
const SITE_ORIGINS = new Set([
  'https://tiagodev.com', 'https://www.tiagodev.com',
  'http://localhost:5500', 'http://localhost:5502', 'http://localhost:18371',
  'http://127.0.0.1:5500', 'http://127.0.0.1:5502', 'http://127.0.0.1:18371'
]);
const LIVE_SITE_ORIGINS = new Set(['https://tiagodev.com', 'https://www.tiagodev.com']);
const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';

function jsonResponse(data, status = 200, origin = null) {
  const headers = { 'cache-control': 'no-store' };
  if (origin && SITE_ORIGINS.has(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers.vary = 'Origin';
  }
  return Response.json(data, { status, headers });
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function firestoreToken(env, scope = FIRESTORE_SCOPE) {
  const now = Math.floor(Date.now() / 1000);
  const encode = value => base64url(new TextEncoder().encode(JSON.stringify(value)));
  const header = encode({ alg: 'RS256', typ: 'JWT' });
  const claims = encode({
    iss: env.FIREBASE_SERVICE_ACCOUNT_EMAIL,
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  });
  const pem = env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY.replace(/\\n/g, '\n');
  const encoded = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  const keyBytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', keyBytes, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const unsigned = `${header}.${claims}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64url(new Uint8Array(signature))}`
    })
  });
  if (!response.ok) throw new Error(`Firebase authentication failed (${response.status})`);
  const result = await response.json();
  if (!result.access_token) throw new Error('Firebase authentication returned no access token');
  return result.access_token;
}

async function listAccounts(request, env, url) {
  const authorization = request.headers.get('authorization') || '';
  if (!/^Bearer [^\s]{1,8192}$/.test(authorization)) {
    return jsonResponse({ error: 'Inicia sessão como administrador.' }, 401);
  }
  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_SERVICE_ACCOUNT_EMAIL || !env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY || !env.ADMIN_UIDS) {
    return jsonResponse({ error: 'A listagem de contas não está configurada.' }, 503);
  }
  let claims;
  try {
    const parts = authorization.slice(7).split('.');
    if (parts.length !== 3) throw new Error('Invalid token');
    const bytes = Uint8Array.from(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
    claims = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return jsonResponse({ error: 'Acesso reservado ao administrador.' }, 403);
  }
  const admins = env.ADMIN_UIDS.split(',').map(uid => uid.trim()).filter(Boolean);
  if (!claims || typeof claims !== 'object' || typeof claims.sub !== 'string' || !admins.includes(claims.sub)
      || claims.aud !== env.FIREBASE_PROJECT_ID
      || claims.iss !== `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`) {
    return jsonResponse({ error: 'Acesso reservado ao administrador.' }, 403);
  }
  const pageToken = url.searchParams.get('pageToken') || '';
  if (pageToken.length > 2048) return jsonResponse({ error: 'Página inválida.' }, 400);

  // Firestore validates the Firebase token before the decoded UID is trusted.
  const permission = await fetch(`${firestoreBase(env)}/websites?pageSize=1`, {
    headers: { authorization }
  });
  if (permission.status === 401 || permission.status === 403) {
    return jsonResponse({ error: 'Acesso reservado ao administrador.' }, 403);
  }
  if (!permission.ok) throw new Error(`Admin authorization check failed (${permission.status})`);

  const token = await firestoreToken(env, `${FIRESTORE_SCOPE} https://www.googleapis.com/auth/identitytoolkit`);
  const accountsUrl = new URL(`https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/accounts:batchGet`);
  accountsUrl.searchParams.set('maxResults', '20');
  accountsUrl.searchParams.set('fields', 'users(localId,displayName,email),nextPageToken');
  if (pageToken) accountsUrl.searchParams.set('nextPageToken', pageToken);
  const response = await fetch(accountsUrl, { headers: { authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`Account listing failed (${response.status})`);
  const result = await response.json();
  if (result.users !== undefined && (!Array.isArray(result.users) || result.users.length > 20)) throw new Error('Invalid accounts response');
  if (result.nextPageToken !== undefined && typeof result.nextPageToken !== 'string') throw new Error('Invalid accounts page token');
  const accounts = await Promise.all((result.users || []).map(async user => {
    if (typeof user.localId !== 'string' || !user.localId || user.localId.includes('/')
        || user.localId === '.' || user.localId === '..') {
      throw new Error('Invalid account ID');
    }
    const profile = await firestoreRequest(env, token, `/accountProfiles/${encodeURIComponent(user.localId)}`);
    if (!profile.ok && profile.status !== 404) throw new Error(`Account profile read failed (${profile.status})`);
    const data = profile.ok ? await profile.json() : null;
    return {
      name: typeof user.displayName === 'string' ? user.displayName : '',
      email: typeof user.email === 'string' ? user.email : '',
      phone: typeof data?.fields?.phone?.stringValue === 'string' ? data.fields.phone.stringValue : ''
    };
  }));
  return jsonResponse({ accounts, nextPageToken: result.nextPageToken || '' });
}

function firestoreBase(env) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents`;
}

async function firestoreRequest(env, token, path, options = {}) {
  const response = await fetch(`${firestoreBase(env)}${path}`, {
    ...options,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }
  });
  return response;
}

function stringFields(values) {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { stringValue: value }]));
}

async function readLimited(request, limit) {
  if (Number(request.headers.get('content-length')) > limit) throw new Error('Request too large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new Error('Request too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}

function testConfigReady(env) {
  return env.PAYMENTS_TEST_ENABLED === 'true'
    && /^(sk|rk)_test_/.test(env.stripe_secret_key || '')
    && /^pk_test_/.test(env.STRIPE_PUBLISHABLE_KEY || '')
    && webhookConfigReady(env)
    && typeof env.PLAN_TEST_RATE_LIMITER?.limit === 'function';
}

function liveConfigReady(env) {
  return env.STRIPE_ELEMENTS_ENABLED === 'true'
    && /^(sk|rk)_live_/.test(env.stripe_secret_key || '')
    && /^pk_live_/.test(env.STRIPE_PUBLISHABLE_KEY || '')
    && webhookConfigReady(env)
    && typeof env.PLAN_LIVE_RATE_LIMITER?.limit === 'function';
}

function webhookConfigReady(env) {
  return Boolean(env.STRIPE_WEBHOOK_SECRET && env.FIREBASE_PROJECT_ID
    && env.FIREBASE_SERVICE_ACCOUNT_EMAIL && env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY);
}

function validateOrder(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const fields = ['plan', 'name', 'email', 'phone', 'phoneCountry', 'domain', 'notes'];
  if (fields.some(field => typeof input[field] !== 'string')) return null;
  const order = Object.fromEntries(fields.map(field => [field, input[field].trim()]));
  order.domain = order.domain.toLowerCase();
  if (!Object.hasOwn(PLAN_PRICES, order.plan) || !order.name || order.name.length > 120
      || order.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)
      || !order.phone || order.phone.length > 30 || !order.phoneCountry || order.phoneCountry.length > 50
      || order.notes.length > 2000
      || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(com|net)$/.test(order.domain)) return null;
  return order;
}

async function createTestCheckout(request, env, origin) {
  if (!testConfigReady(env)) return jsonResponse({ error: 'O pagamento de teste ainda não está configurado.' }, 503, origin);
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return jsonResponse({ error: 'Não foi possível verificar o pedido.' }, 400, origin);
  const [globalLimit, ipLimit] = await Promise.all([
    env.PLAN_TEST_RATE_LIMITER.limit({ key: 'checkout-test-global' }),
    env.PLAN_TEST_RATE_LIMITER.limit({ key: `checkout-test-${ip}` })
  ]);
  if (!globalLimit.success || !ipLimit.success) {
    return jsonResponse({ error: 'Demasiadas tentativas. Tenta novamente mais tarde.' }, 429, origin);
  }
  let order;
  try {
    order = validateOrder(JSON.parse(await readLimited(request, 8192)));
  } catch {
    return jsonResponse({ error: 'Dados inválidos ou demasiado extensos.' }, 400, origin);
  }
  if (!order) return jsonResponse({ error: 'Confirma os dados do formulário.' }, 400, origin);

  const token = await firestoreToken(env);
  const params = new URLSearchParams({
    mode: 'payment',
    ui_mode: 'embedded_page',
    return_url: `${origin}/plans.html?stripe_test=1&session_id={CHECKOUT_SESSION_ID}`,
    customer_email: order.email,
    'payment_method_types[0]': 'card',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][product_data][name]': `Plano ${order.plan}`,
    'line_items[0][price_data][unit_amount]': String(PLAN_PRICES[order.plan]),
    'line_items[0][quantity]': '1',
    'metadata[application]': 'tiagodev-plans'
  });
  const stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.stripe_secret_key}`,
      'content-type': 'application/x-www-form-urlencoded',
      'stripe-version': '2026-11-18.endive'
    },
    body: params
  });
  if (!stripeResponse.ok) throw new Error(`Stripe session creation failed (${stripeResponse.status})`);
  const session = await stripeResponse.json();
  if (!/^cs_test_[a-zA-Z0-9]+$/.test(session.id || '') || !session.client_secret || session.livemode !== false) {
    throw new Error('Stripe returned an unexpected test session');
  }
  const pending = {
    fields: {
      ...stringFields({ ...order, amount: String(PLAN_PRICES[order.plan]) }),
      expiresAt: { timestampValue: new Date(Date.now() + 14 * 86400000).toISOString() }
    }
  };
  const saved = await firestoreRequest(env, token, `/pendingPlanPayments?documentId=${encodeURIComponent(session.id)}`, {
    method: 'POST',
    body: JSON.stringify(pending)
  });
  if (!saved.ok) throw new Error(`Pending payment storage failed (${saved.status})`);
  return jsonResponse({ clientSecret: session.client_secret, publishableKey: env.STRIPE_PUBLISHABLE_KEY }, 200, origin);
}

async function createLiveCheckout(request, env, origin) {
  if (!liveConfigReady(env)) return jsonResponse({ error: 'O pagamento ainda não está configurado.' }, 503, origin);
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return jsonResponse({ error: 'Não foi possível verificar o pedido.' }, 400, origin);
  const limit = await env.PLAN_LIVE_RATE_LIMITER.limit({ key: ip });
  if (!limit.success) return jsonResponse({ error: 'Demasiadas tentativas. Tenta novamente mais tarde.' }, 429, origin);

  let input;
  let order;
  try {
    input = JSON.parse(await readLimited(request, 8192));
    order = validateOrder(input);
  } catch {
    return jsonResponse({ error: 'Dados inválidos ou demasiado extensos.' }, 400, origin);
  }
  if (!order) return jsonResponse({ error: 'Confirma os dados do formulário.' }, 400, origin);

  const token = await firestoreToken(env);
  const returnPath = input.language === 'pt' ? '/pt/plans.html' : '/plans.html';
  const params = new URLSearchParams({
    mode: 'payment',
    ui_mode: 'elements',
    return_url: `${origin}${returnPath}?session_id={CHECKOUT_SESSION_ID}`,
    customer_email: order.email,
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][product_data][name]': `Plan ${order.plan}`,
    'line_items[0][price_data][unit_amount]': String(PLAN_PRICES[order.plan]),
    'line_items[0][quantity]': '1',
    'metadata[application]': 'tiagodev-plans',
    'metadata[plan]': order.plan
  });
  const stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.stripe_secret_key}`,
      'content-type': 'application/x-www-form-urlencoded',
      'stripe-version': '2026-12-16.endive'
    },
    body: params
  });
  if (!stripeResponse.ok) throw new Error(`Stripe session creation failed (${stripeResponse.status})`);
  const session = await stripeResponse.json();
  if (!/^cs_live_[a-zA-Z0-9]+$/.test(session.id || '') || !session.client_secret
      || session.livemode !== true || session.ui_mode !== 'elements') {
    throw new Error('Stripe returned an unexpected live session');
  }

  const pending = {
    fields: {
      ...stringFields({ ...order, amount: String(PLAN_PRICES[order.plan]) }),
      expiresAt: { timestampValue: new Date(Date.now() + 14 * 86400000).toISOString() }
    }
  };
  const saved = await firestoreRequest(env, token, `/pendingPlanPayments?documentId=${encodeURIComponent(session.id)}`, {
    method: 'POST',
    body: JSON.stringify(pending)
  });
  if (!saved.ok) throw new Error(`Pending payment storage failed (${saved.status})`);
  return jsonResponse({ clientSecret: session.client_secret, publishableKey: env.STRIPE_PUBLISHABLE_KEY }, 200, origin);
}

async function verifyStripeSignature(payload, signatureHeader, secret) {
  const parts = (signatureHeader || '').split(',').map(part => part.trim().split('='));
  const timestamps = parts.filter(([key]) => key === 't').map(([, value]) => value);
  const signatures = parts.filter(([key, value]) => key === 'v1' && /^[a-f0-9]{64}$/i.test(value)).map(([, value]) => value);
  if (timestamps.length !== 1 || !/^\d+$/.test(timestamps[0]) || !signatures.length
      || Math.abs(Date.now() / 1000 - Number(timestamps[0])) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const message = new TextEncoder().encode(`${timestamps[0]}.${payload}`);
  for (const signature of signatures) {
    const bytes = Uint8Array.from(signature.match(/../g), pair => parseInt(pair, 16));
    if (await crypto.subtle.verify('HMAC', key, bytes, message)) return true;
  }
  return false;
}

async function recordTestPayment(request, env) {
  if (!webhookConfigReady(env)) return jsonResponse({ error: 'Webhook de teste não configurado.' }, 503);
  let payload;
  try {
    payload = await readLimited(request, 131072);
  } catch {
    return jsonResponse({ error: 'Evento demasiado extenso.' }, 413);
  }
  if (!await verifyStripeSignature(payload, request.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET)) {
    return jsonResponse({ error: 'Assinatura inválida.' }, 400);
  }
  let event;
  try {
    event = JSON.parse(payload);
  } catch {
    return jsonResponse({ error: 'Evento inválido.' }, 400);
  }
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) return jsonResponse({ received: true });
  const session = event.data && event.data.object;
  if (event.livemode !== false || !session || session.object !== 'checkout.session' || session.livemode !== false
      || !/^cs_test_[a-zA-Z0-9]+$/.test(session.id || '')
      || session.metadata?.application !== 'tiagodev-plans') return jsonResponse({ error: 'Evento inesperado.' }, 400);
  if (session.payment_status !== 'paid') return jsonResponse({ received: true });

  const token = await firestoreToken(env);
  const id = encodeURIComponent(session.id);
  const existing = await firestoreRequest(env, token, `/websites/${id}`);
  if (existing.ok) {
    const deleted = await firestoreRequest(env, token, `/pendingPlanPayments/${id}`, { method: 'DELETE' });
    if (!deleted.ok && deleted.status !== 404) throw new Error(`Pending payment cleanup failed (${deleted.status})`);
    return jsonResponse({ received: true });
  }
  if (existing.status !== 404) throw new Error(`Website lookup failed (${existing.status})`);
  const pending = await firestoreRequest(env, token, `/pendingPlanPayments/${id}`);
  if (!pending.ok) throw new Error(`Pending payment lookup failed (${pending.status})`);
  const stored = await pending.json();
  const data = Object.fromEntries(['plan', 'name', 'email', 'phone', 'phoneCountry', 'domain', 'notes']
    .map(field => [field, stored.fields?.[field]?.stringValue]));
  const order = validateOrder(data);
  const expectedAmount = stored.fields?.amount?.stringValue;
  if (!order || !/^\d+$/.test(expectedAmount || '') || session.currency !== 'eur'
      || session.amount_total !== Number(expectedAmount)
      || !Number.isInteger(event.created)) throw new Error('Paid session does not match pending order');
  const timestamp = new Date(event.created * 1000).toISOString();
  const website = {
    fields: {
      ...stringFields({
        clientName: order.name,
        clientEmail: order.email,
        domain: order.domain,
        plan: order.plan,
        purchaseDate: timestamp.slice(0, 10),
        status: 'Em espera',
        notes: order.notes,
        phone: `${order.phoneCountry} ${order.phone}`,
        paymentMode: 'teste'
      }),
      createdAt: { timestampValue: timestamp }
    }
  };
  const created = await firestoreRequest(env, token, `/websites?documentId=${id}`, {
    method: 'POST',
    body: JSON.stringify(website)
  });
  if (!created.ok && created.status !== 409) throw new Error(`Website creation failed (${created.status})`);
  const deleted = await firestoreRequest(env, token, `/pendingPlanPayments/${id}`, { method: 'DELETE' });
  if (!deleted.ok && deleted.status !== 404) throw new Error(`Pending payment cleanup failed (${deleted.status})`);
  return jsonResponse({ received: true });
}

async function recordLivePayment(request, env) {
  if (!webhookConfigReady(env)) return jsonResponse({ error: 'Webhook de produção não configurado.' }, 503);
  let payload;
  try {
    payload = await readLimited(request, 131072);
  } catch {
    return jsonResponse({ error: 'Evento demasiado extenso.' }, 413);
  }
  if (!await verifyStripeSignature(payload, request.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET)) {
    return jsonResponse({ error: 'Assinatura inválida.' }, 400);
  }
  let event;
  try {
    event = JSON.parse(payload);
  } catch {
    return jsonResponse({ error: 'Evento inválido.' }, 400);
  }
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
    return jsonResponse({ received: true });
  }
  const session = event.data && event.data.object;
  if (event.livemode !== true || !session || session.object !== 'checkout.session' || session.livemode !== true
      || !/^cs_live_[a-zA-Z0-9]+$/.test(session.id || '') || session.ui_mode !== 'elements'
      || session.metadata?.application !== 'tiagodev-plans'
      || !Object.hasOwn(PLAN_PRICES, session.metadata?.plan)) {
    return jsonResponse({ error: 'Evento inesperado.' }, 400);
  }
  if (session.payment_status !== 'paid') return jsonResponse({ received: true });

  const token = await firestoreToken(env);
  const id = encodeURIComponent(session.id);
  const existing = await firestoreRequest(env, token, `/websites/${id}`);
  if (existing.ok) {
    const deleted = await firestoreRequest(env, token, `/pendingPlanPayments/${id}`, { method: 'DELETE' });
    if (!deleted.ok && deleted.status !== 404) throw new Error(`Pending payment cleanup failed (${deleted.status})`);
    return jsonResponse({ received: true });
  }
  if (existing.status !== 404) throw new Error(`Website lookup failed (${existing.status})`);
  const pending = await firestoreRequest(env, token, `/pendingPlanPayments/${id}`);
  if (!pending.ok) throw new Error(`Pending payment lookup failed (${pending.status})`);
  const stored = await pending.json();
  const data = Object.fromEntries(['plan', 'name', 'email', 'phone', 'phoneCountry', 'domain', 'notes']
    .map(field => [field, stored.fields?.[field]?.stringValue]));
  const order = validateOrder(data);
  const expectedAmount = stored.fields?.amount?.stringValue;
  if (!order || order.plan !== session.metadata.plan || !/^\d+$/.test(expectedAmount || '')
      || Number(expectedAmount) !== PLAN_PRICES[order.plan] || session.currency !== 'eur'
      || session.amount_total !== PLAN_PRICES[order.plan]
      || !Number.isInteger(event.created)) {
    throw new Error('Paid session does not match pending order');
  }
  const timestamp = new Date(event.created * 1000).toISOString();
  const website = {
    fields: {
      ...stringFields({
        clientName: order.name,
        clientEmail: order.email,
        domain: order.domain,
        plan: order.plan,
        purchaseDate: timestamp.slice(0, 10),
        status: 'Em espera',
        notes: order.notes,
        phone: `${order.phoneCountry} ${order.phone}`,
        paymentMode: 'live'
      }),
      createdAt: { timestampValue: timestamp }
    }
  };
  const created = await firestoreRequest(env, token, `/websites?documentId=${id}`, {
    method: 'POST',
    body: JSON.stringify(website)
  });
  if (!created.ok && created.status !== 409) throw new Error(`Website creation failed (${created.status})`);
  const deleted = await firestoreRequest(env, token, `/pendingPlanPayments/${id}`, { method: 'DELETE' });
  if (!deleted.ok && deleted.status !== 404) throw new Error(`Pending payment cleanup failed (${deleted.status})`);
  return jsonResponse({ received: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/admin/accounts') {
      if (request.method !== 'GET') return jsonResponse({ error: 'Método não permitido.' }, 405);
      try {
        return await listAccounts(request, env, url);
      } catch (error) {
        console.error('Account listing failed:', error);
        return jsonResponse({ error: 'Não foi possível carregar as contas.' }, 500);
      }
    }

    if (url.pathname === '/api/plans/checkout') {
      const origin = request.headers.get('origin');
      if (!LIVE_SITE_ORIGINS.has(origin)) return jsonResponse({ error: 'Origem não autorizada.' }, 403);
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'access-control-allow-origin': origin,
            'access-control-allow-methods': 'POST',
            'access-control-allow-headers': 'content-type',
            vary: 'Origin'
          }
        });
      }
      if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405, origin);
      try {
        return await createLiveCheckout(request, env, origin);
      } catch (error) {
        console.error('Live checkout failed:', error);
        return jsonResponse({ error: 'Não foi possível iniciar o pagamento.' }, 500, origin);
      }
    }

    if (url.pathname === '/api/plans/webhook') {
      if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);
      try {
        return await recordLivePayment(request, env);
      } catch (error) {
        console.error('Live webhook failed:', error);
        return jsonResponse({ error: 'Não foi possível processar o evento.' }, 500);
      }
    }

    if (url.pathname === '/api/plans/test-checkout') {
      const origin = request.headers.get('origin');
      if (!SITE_ORIGINS.has(origin)) return jsonResponse({ error: 'Origem não autorizada.' }, 403);
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'access-control-allow-origin': origin,
            'access-control-allow-methods': 'POST',
            'access-control-allow-headers': 'content-type',
            vary: 'Origin'
          }
        });
      }
      if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405, origin);
      try {
        return await createTestCheckout(request, env, origin);
      } catch (error) {
        console.error('Test checkout failed:', error);
        return jsonResponse({ error: 'Não foi possível iniciar o pagamento de teste.' }, 500, origin);
      }
    }

    if (url.pathname === '/api/plans/test-webhook') {
      if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);
      try {
        return await recordTestPayment(request, env);
      } catch (error) {
        console.error('Test webhook failed:', error);
        return jsonResponse({ error: 'Não foi possível processar o evento.' }, 500);
      }
    }

    if (url.pathname === '/api/hello') {
      return Response.json({
        ok: true,
        message: 'Olá do Worker tiagodev',
        time: new Date().toISOString()
      });
    }

    if (url.pathname === '/health') {
      return new Response('teste certo', { headers: { 'content-type': 'text/plain;charset=UTF-8' } });
    }

    return env.ASSETS.fetch(request);
  }
};
