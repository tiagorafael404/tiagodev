import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../plans.js', import.meta.url), 'utf8');

function setup(search, fetchHandler) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      id, hidden: false, value: '', textContent: '', disabled: false, listeners: {},
      classList: { add() {}, remove() {} },
      addEventListener(name, callback) { this.listeners[name] = callback; },
      focus() {}, scrollIntoView() {},
      querySelector() { return element('submit'); }
    });
    return elements.get(id);
  }
  const planButton = element('plan-button');
  planButton.dataset = { plan: 'Starter' };
  element('domain-name').value = 'example';
  element('domain-extension').value = 'com';
  const data = {
    name: 'Example', email: 'test@example.com', phoneCountry: 'Portugal (+351)',
    phone: '123456789', notes: ''
  };
  const state = { mounted: false, destroyed: false };
  const window = {
    location: { search, href: '' },
    Stripe(key) {
      assert.equal(key, 'pk_test_example');
      return {
        async createEmbeddedCheckoutPage(options) {
          assert.equal(await options.fetchClientSecret(), 'secret');
          return {
            mount(selector) { assert.equal(selector, '#checkout'); state.mounted = true; },
            destroy() { state.destroyed = true; }
          };
        }
      };
    }
  };
  const document = {
    getElementById: element,
    querySelectorAll: () => [planButton]
  };
  class FormData {
    get(name) { return data[name]; }
  }
  vm.runInNewContext(source, {
    document, window, FormData, URLSearchParams, AbortController,
    setTimeout, clearTimeout, console, fetch: fetchHandler
  });
  return { element, planButton, window, state };
}

test('fluxo normal continua a abrir email', async () => {
  const app = setup('', () => { throw new Error('Checkout should not be called'); });
  app.planButton.listeners.click({ preventDefault() {} });
  await app.element('domain-form').listeners.submit({ preventDefault() {} });
  assert.match(app.window.location.href, /^mailto:/);
});

test('modo de teste monta checkout e permite regressar aos dados', async () => {
  const app = setup('?stripe_test=1', async (url, options) => {
    assert.match(url, /\/api\/plans\/test-checkout$/);
    assert.equal(JSON.parse(options.body).domain, 'example.com');
    return { ok: true, json: async () => ({ publishableKey: 'pk_test_example', clientSecret: 'secret' }) };
  });
  app.planButton.listeners.click({ preventDefault() {} });
  await app.element('domain-form').listeners.submit({ preventDefault() {} });
  assert.equal(app.state.mounted, true);
  assert.equal(app.element('domain-form').hidden, true);
  app.element('checkout-back').listeners.click();
  assert.equal(app.state.destroyed, true);
  assert.equal(app.element('domain-form').hidden, false);
});
