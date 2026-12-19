(() => {
const isPortuguese = document.documentElement.lang.toLowerCase().startsWith("pt");
const text = isPortuguese ? {
    testSubmitButton: "Continuar para pagamento de teste",
    continueToPayment: "Continuar para pagamento",
    payNow: "Pagar agora",
    paymentSubmitted: "Pedido de pagamento enviado. Se escolheste MB WAY, aprova-o na aplicação. Registaremos o pedido quando a Stripe confirmar o pagamento.",
    confirmingPayment: "A enviar o pedido de pagamento... Se escolheste MB WAY, verifica a aplicação.",
    paymentReturnTitle: "Pagamento recebido",
    paymentReturnMessage: "O pagamento está a ser confirmado pela Stripe. Entraremos em contacto quando o pedido estiver registado.",
    paymentTotal: amount => `Total a pagar: ${amount}`,
    paymentSummaryFailed: "Não foi possível carregar o resumo do pagamento.",
    livePaymentFailed: "Não foi possível iniciar o pagamento. Tenta novamente mais tarde.",
    testPayment: "Pagamento de teste",
    testPaymentComplete: "A tentativa de pagamento terminou. A confirmação é processada pela Stripe.",
    returnToDetails: "Volta aos dados antes de escolher outro plano.",
    selectedPlan: plan => `Plano selecionado: ${plan}`,
    invalidDomain: "Escreve um nome válido: letras sem acentos, números e hífenes, sem hífen no início ou no fim.",
    checkingDomain: domain => `A consultar ${domain}...`,
    domainAvailable: domain => `${domain} parece disponível: não foi encontrado no registo. Confirma a disponibilidade no momento do registo.`,
    domainRegistered: domain => `${domain} já está registado. Escolhe outro nome ou extensão.`,
    unexpectedRegistryResponse: "Resposta inesperada do serviço de registo.",
    domainCheckFailed: "Não foi possível verificar o domínio. Tenta novamente mais tarde.",
    stripeLoadFailed: "Não foi possível carregar a Stripe.",
    choosePlan: "Escolhe um plano antes de continuar.",
    preparingPayment: "A preparar o pagamento de teste...",
    paymentUnavailable: "Não foi possível iniciar o pagamento.",
    invalidTestConfig: "Configuração de teste inválida.",
    testPaymentFailed: "Não foi possível iniciar o pagamento de teste."
} : {
    testSubmitButton: "Continue to test payment",
    continueToPayment: "Continue to payment",
    payNow: "Pay now",
    paymentSubmitted: "Payment request sent. If you chose MB WAY, approve it in the app. We'll register your order once Stripe confirms the payment.",
    confirmingPayment: "Sending payment request... If you chose MB WAY, check the app.",
    paymentReturnTitle: "Payment received",
    paymentReturnMessage: "Stripe is confirming the payment. We'll contact you when the order is registered.",
    paymentTotal: amount => `Total to pay: ${amount}`,
    paymentSummaryFailed: "Could not load the payment summary.",
    livePaymentFailed: "Could not start the payment. Please try again later.",
    testPayment: "Test payment",
    testPaymentComplete: "The payment attempt has ended. Confirmation is processed by Stripe.",
    returnToDetails: "Go back to your details before choosing another plan.",
    selectedPlan: plan => `Selected plan: ${plan}`,
    invalidDomain: "Enter a valid name using unaccented letters, numbers, and hyphens, with no hyphen at the beginning or end.",
    checkingDomain: domain => `Checking ${domain}...`,
    domainAvailable: domain => `${domain} appears to be available: it was not found in the registry. Confirm availability when registering.`,
    domainRegistered: domain => `${domain} is already registered. Choose another name or extension.`,
    unexpectedRegistryResponse: "Unexpected response from the registry.",
    domainCheckFailed: "Could not check the domain. Please try again later.",
    stripeLoadFailed: "Could not load Stripe.",
    choosePlan: "Choose a plan before continuing.",
    preparingPayment: "Preparing test payment...",
    paymentUnavailable: "Could not start the payment.",
    invalidTestConfig: "Invalid test configuration.",
    testPaymentFailed: "Could not start the test payment."
};
const testCheckoutErrors = {
    "O pagamento de teste ainda não está configurado.": "Test payments are not configured yet.",
    "Não foi possível verificar o pedido.": "Could not verify the request.",
    "Demasiadas tentativas. Tenta novamente mais tarde.": "Too many attempts. Please try again later.",
    "Dados inválidos ou demasiado extensos.": "Invalid or oversized form data.",
    "Confirma os dados do formulário.": "Please check your form details.",
    "Origem não autorizada.": "Request origin not authorized.",
    "Método não permitido.": "Method not allowed.",
    "Não foi possível iniciar o pagamento de teste.": text.testPaymentFailed
};
const liveCheckoutErrors = {
    "O pagamento ainda não está configurado.": "Live payments are not configured yet.",
    "Não foi possível verificar o pedido.": "Could not verify the request.",
    "Demasiadas tentativas. Tenta novamente mais tarde.": "Too many attempts. Please try again later.",
    "Dados inválidos ou demasiado extensos.": "Invalid or oversized form data.",
    "Confirma os dados do formulário.": "Please check your form details.",
    "Origem não autorizada.": "Request origin not authorized.",
    "Método não permitido.": "Method not allowed.",
    "Não foi possível iniciar o pagamento.": text.livePaymentFailed
};
const planSelection = document.getElementById("plan-selection");
const selectedPlan = document.getElementById("selected-plan");
const domainForm = document.getElementById("domain-form");
const domainName = document.getElementById("domain-name");
const domainExtension = document.getElementById("domain-extension");
const domainCheck = document.getElementById("domain-check");
const domainResult = document.getElementById("domain-result");
const checkoutMessage = document.getElementById("checkout-message");
const checkoutContainer = document.getElementById("checkout");
const elementsCheckoutContainer = document.getElementById("elements-checkout");
const checkoutTotal = document.getElementById("checkout-total");
const paymentSubmit = document.getElementById("payment-submit");
const checkoutBack = document.getElementById("checkout-back");
const testCheckout = new URLSearchParams(window.location.search).get("stripe_test") === "1";
const testCheckoutApi = "https://tiagodev.tiagorgc2002.workers.dev/api/plans/test-checkout";
const liveCheckoutApi = "https://tiagodev.tiagorgc2002.workers.dev/api/plans/checkout";
let plan = "";
let currentRequest = null;
let requestNumber = 0;
let checkout = null;
let elementsCheckout = null;
let checkoutActions = null;
let paymentElement = null;
let checkoutLoading = false;

function lockDomainForm(locked) {
    domainForm.querySelectorAll("input, select, textarea, button").forEach(control => {
        control.disabled = locked;
    });
}

if (testCheckout) {
    document.getElementById("checkout-test-notice").hidden = false;
    domainForm.querySelector('[type="submit"]').textContent = text.testSubmitButton;
    if (new URLSearchParams(window.location.search).has("session_id")) {
        planSelection.hidden = false;
        selectedPlan.textContent = text.testPayment;
        checkoutMessage.textContent = text.testPaymentComplete;
    }
} else if (new URLSearchParams(window.location.search).has("session_id")) {
    planSelection.hidden = false;
    selectedPlan.textContent = text.paymentReturnTitle;
    checkoutMessage.textContent = text.paymentReturnMessage;
}

document.querySelectorAll("[data-plan]").forEach(button => {
    button.addEventListener("click", event => {
        event.preventDefault();
        if (checkoutLoading || checkout || elementsCheckout) {
            checkoutMessage.textContent = text.returnToDetails;
            return;
        }
        plan = button.dataset.plan;
        selectedPlan.textContent = text.selectedPlan(plan);
        planSelection.hidden = false;
        planSelection.scrollIntoView({ behavior: "smooth", block: "start" });
        selectedPlan.focus({ preventScroll: true });
    });
});

function resetDomainResult() {
    requestNumber += 1;
    if (currentRequest) {
        currentRequest.abort();
        currentRequest = null;
    }
    domainResult.textContent = "";
    domainResult.classList.remove("error", "available");
    domainCheck.disabled = false;
}

domainName.addEventListener("input", resetDomainResult);
domainExtension.addEventListener("change", resetDomainResult);

function getDomain() {
    const name = domainName.value.trim().toLowerCase();
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(name)) {
        domainResult.textContent = text.invalidDomain;
        domainResult.classList.add("error");
        domainName.focus();
        return null;
    }
    return `${name}.${domainExtension.value}`;
}

domainCheck.addEventListener("click", async () => {
    resetDomainResult();
    const domain = getDomain();
    if (!domain) return;

    const requestId = requestNumber;
    const controller = new AbortController();
    currentRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 10000);
    domainCheck.disabled = true;
    domainResult.textContent = text.checkingDomain(domain);

    try {
        const response = await fetch(`https://rdap.verisign.com/${domainExtension.value}/v1/domain/${encodeURIComponent(domain)}`, {
            signal: controller.signal,
            headers: { Accept: "application/rdap+json" }
        });
        if (requestId !== requestNumber) return;

        if (response.status === 404) {
            domainResult.textContent = text.domainAvailable(domain);
            domainResult.classList.add("available");
        } else if (response.ok) {
            const data = await response.json();
            if (requestId !== requestNumber) return;
            if (data.objectClassName !== "domain" || typeof data.ldhName !== "string" || data.ldhName.toLowerCase() !== domain) {
                throw new Error(text.unexpectedRegistryResponse);
            }
            domainResult.textContent = text.domainRegistered(domain);
            domainResult.classList.add("error");
        } else {
            throw new Error(`Resposta inesperada do serviço de registo (${response.status}).`);
        }
    } catch (error) {
        if (requestId !== requestNumber) return;
        console.error("Erro ao consultar o domínio:", error);
        domainResult.textContent = text.domainCheckFailed;
        domainResult.classList.add("error");
    } finally {
        clearTimeout(timeout);
        if (requestId === requestNumber) {
            currentRequest = null;
            domainCheck.disabled = false;
        }
    }
});

checkoutBack.addEventListener("click", () => {
    if (checkout) checkout.destroy();
    if (paymentElement) paymentElement.unmount();
    checkout = null;
    elementsCheckout = null;
    checkoutActions = null;
    paymentElement = null;
    checkoutContainer.hidden = true;
    elementsCheckoutContainer.hidden = true;
    checkoutTotal.textContent = "";
    paymentSubmit.hidden = false;
    paymentSubmit.disabled = false;
    checkoutBack.hidden = true;
    lockDomainForm(false);
    checkoutMessage.textContent = "";
});

function loadStripe() {
    if (window.Stripe) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://js.stripe.com/endive/stripe.js";
        script.onload = resolve;
        script.onerror = () => reject(new Error(text.stripeLoadFailed));
        document.head.append(script);
    });
}

domainForm.addEventListener("submit", async event => {
    event.preventDefault();
    const domain = getDomain();
    if (!domain) return;
    const fields = new FormData(domainForm);
    const name = fields.get("name").trim();
    const email = fields.get("email").trim();
    const phoneCountry = fields.get("phoneCountry");
    const phone = fields.get("phone").trim();
    const notes = fields.get("notes").trim();
    if (testCheckout) {
        if (checkoutLoading || checkout) return;
        if (!plan) {
            checkoutMessage.textContent = text.choosePlan;
            return;
        }
        checkoutLoading = true;
        lockDomainForm(true);
        checkoutMessage.textContent = text.preparingPayment;
        try {
            await loadStripe();
            const response = await fetch(testCheckoutApi, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ plan, name, email, phoneCountry, phone, domain, notes })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(isPortuguese ? result.error || text.paymentUnavailable : testCheckoutErrors[result.error] || text.testPaymentFailed);
            if (!result.publishableKey?.startsWith("pk_test_") || !result.clientSecret) {
                throw new Error(text.invalidTestConfig);
            }
            const stripe = window.Stripe(result.publishableKey);
            checkout = await stripe.createEmbeddedCheckoutPage({ fetchClientSecret: () => Promise.resolve(result.clientSecret) });
            checkoutContainer.hidden = false;
            checkout.mount("#checkout");
            checkoutBack.hidden = false;
            checkoutMessage.textContent = "";
            checkoutContainer.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (error) {
            if (checkout) checkout.destroy();
            checkout = null;
            checkoutContainer.hidden = true;
            console.error("Erro no pagamento de teste:", error);
            checkoutMessage.textContent = error.message || text.testPaymentFailed;
        } finally {
            checkoutLoading = false;
            if (!checkout) lockDomainForm(false);
        }
        return;
    }
    if (checkoutLoading || elementsCheckout) return;
    if (!plan) {
        checkoutMessage.textContent = text.choosePlan;
        return;
    }
    checkoutLoading = true;
    lockDomainForm(true);
    checkoutMessage.textContent = text.preparingPayment;
    try {
        await loadStripe();
        const response = await fetch(liveCheckoutApi, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ plan, name, email, phoneCountry, phone, domain, notes, language: isPortuguese ? "pt" : "en" })
        });
        const result = await response.json();
        if (!response.ok) {
            const message = isPortuguese
                ? result.error || text.livePaymentFailed
                : liveCheckoutErrors[result.error] || text.livePaymentFailed;
            throw new Error(message);
        }
        if (!result.publishableKey?.startsWith("pk_live_") || !result.clientSecret) {
            throw new Error(text.livePaymentFailed);
        }
        const stripe = window.Stripe(result.publishableKey);
        elementsCheckout = stripe.initCheckoutElementsSdk({
            clientSecret: Promise.resolve(result.clientSecret),
            elementsOptions: { appearance: { theme: "night" } }
        });
        elementsCheckoutContainer.hidden = false;
        paymentElement = elementsCheckout.createPaymentElement();
        paymentElement.mount("#payment-element");
        const loadActionsResult = await elementsCheckout.loadActions();
        if (loadActionsResult.type !== "success") {
            throw new Error(loadActionsResult.error?.message || text.livePaymentFailed);
        }
        checkoutActions = loadActionsResult.actions;
        const session = await checkoutActions.getSession();
        const amount = session.total?.total?.amount;
        if (typeof amount !== "string" || !amount) throw new Error(text.paymentSummaryFailed);
        checkoutTotal.textContent = text.paymentTotal(amount);
        elementsCheckoutContainer.hidden = false;
        checkoutBack.hidden = false;
        checkoutMessage.textContent = "";
        elementsCheckoutContainer.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
        if (paymentElement) paymentElement.unmount();
        paymentElement = null;
        elementsCheckout = null;
        checkoutActions = null;
        elementsCheckoutContainer.hidden = true;
        lockDomainForm(false);
        console.error("Erro ao preparar o pagamento:", error);
        checkoutMessage.textContent = error.message || text.livePaymentFailed;
    } finally {
        checkoutLoading = false;
        if (!elementsCheckout) lockDomainForm(false);
    }
});

paymentSubmit.addEventListener("click", async () => {
    if (!checkoutActions || checkoutLoading) return;
    checkoutLoading = true;
    paymentSubmit.disabled = true;
    checkoutMessage.textContent = text.confirmingPayment;
    try {
        const result = await checkoutActions.confirm({ redirect: "if_required" });
        if (result?.type === "error" || result?.error) {
            throw result.error || new Error(text.livePaymentFailed);
        }
        paymentSubmit.hidden = true;
        checkoutMessage.textContent = text.paymentSubmitted;
    } catch (error) {
        console.error("Erro ao confirmar o pagamento:", error);
        checkoutMessage.textContent = error.message || text.livePaymentFailed;
    } finally {
        checkoutLoading = false;
        paymentSubmit.disabled = false;
    }
});
})();
