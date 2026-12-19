import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../plans.js', import.meta.url), 'utf8');

function setup(search, fetchHandler, language = 'en') {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      id, hidden: false, value: '', textContent: '', disabled: false, listeners: {},
      classList: { add() {}, remove() {} },
      addEventListener(name, callback) { this.listeners[name] = callback; },
      focus() {}, scrollIntoView() {},
      querySelector() { return element('submit'); },
      querySelectorAll() { return []; }
    });
    return elements.get(id);
  }
  const planButton = element('plan-button');
  planButton.dataset = { plan: 'Starter' };
  element('plan-selection').hidden = true;
  const formControls = [
    'domain-name', 'domain-extension', 'domain-check', 'client-name',
    'client-email', 'phone-country', 'client-phone', 'client-notes', 'submit'
  ].map(element);
  element('domain-form').querySelectorAll = () => formControls;
  element('elements-checkout').hidden = true;
  element('domain-name').value = 'example';
  element('domain-extension').value = 'com';
  const data = {
    name: 'Example', email: 'test@example.com', phoneCountry: 'Portugal (+351)',
    phone: '123456789', notes: ''
  };
  const state = { mounted: false, destroyed: false, confirmed: false, confirmOptions: null };
  const window = {
    location: { search, href: '' },
    Stripe(key) {
      if (key === 'pk_test_example') {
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
      assert.equal(key, 'pk_live_example');
      return {
        initCheckoutElementsSdk(options) {
          assert.equal(options.elementsOptions.appearance.theme, 'night');
          return {
            createPaymentElement() {
              return {
                mount(selector) { assert.equal(selector, '#payment-element'); state.mounted = true; },
                unmount() { state.mounted = false; }
              };
            },
            async loadActions() {
              assert.equal(await options.clientSecret, 'live_secret');
              return {
                type: 'success',
                actions: {
                  async getSession() { return { total: { total: { amount: '€249.00' } } }; },
                  async confirm(confirmOptions) {
                    state.confirmOptions = confirmOptions;
                    state.confirmed = true;
                    return { type: 'success' };
                  }
                }
              };
            }
          };
        }
      };
    }
  };
  const document = {
    documentElement: { lang: language },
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

test('English checkout opens Payment Element for the selected plan', async () => {
  const app = setup('', async (url, options) => {
    assert.match(url, /\/api\/plans\/checkout$/);
    const body = JSON.parse(options.body);
    assert.equal(body.language, 'en');
    assert.equal(body.plan, 'Business');
    return { ok: true, json: async () => ({ publishableKey: 'pk_live_example', clientSecret: 'live_secret' }) };
  });
  app.planButton.dataset.plan = 'Business';
  app.planButton.listeners.click({ preventDefault() {} });
  assert.equal(app.element('plan-selection').hidden, false);
  assert.equal(app.element('selected-plan').textContent, 'Selected plan: Business');
  await app.element('domain-form').listeners.submit({ preventDefault() {} });
  assert.equal(app.state.mounted, true);
  assert.equal(app.element('elements-checkout').hidden, false);
  assert.equal(app.element('domain-form').hidden, false);
  assert.equal(app.element('client-phone').disabled, true);
  assert.equal(app.element('checkout-total').textContent, 'Total to pay: €249.00');
  await app.element('payment-submit').listeners.click();
  assert.equal(app.state.confirmed, true);
  assert.equal(app.state.confirmOptions.redirect, 'if_required');
  assert.equal(app.element('payment-submit').hidden, true);
  assert.match(app.element('checkout-message').textContent, /Payment request sent/);
  assert.match(app.element('checkout-message').textContent, /MB WAY/);
});

test('Portuguese checkout sends the locale and displays localized payment details', async () => {
  const app = setup('', async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.language, 'pt');
    return { ok: true, json: async () => ({ publishableKey: 'pk_live_example', clientSecret: 'live_secret' }) };
  }, 'pt-PT');
  app.planButton.listeners.click({ preventDefault() {} });
  await app.element('domain-form').listeners.submit({ preventDefault() {} });
  assert.equal(app.element('checkout-total').textContent, 'Total a pagar: €249.00');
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
  assert.equal(app.element('domain-form').hidden, false);
  assert.equal(app.element('client-phone').disabled, true);
  app.element('checkout-back').listeners.click();
  assert.equal(app.state.destroyed, true);
  assert.equal(app.element('domain-form').hidden, false);
  assert.equal(app.element('client-phone').disabled, false);
});
