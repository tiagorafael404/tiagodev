const planSelection = document.getElementById("plan-selection");
const selectedPlan = document.getElementById("selected-plan");
const domainForm = document.getElementById("domain-form");
const domainName = document.getElementById("domain-name");
const domainExtension = document.getElementById("domain-extension");
const domainCheck = document.getElementById("domain-check");
const domainResult = document.getElementById("domain-result");
let plan = "";
let currentRequest = null;
let requestNumber = 0;

document.querySelectorAll("[data-plan]").forEach(button => {
    button.addEventListener("click", event => {
        event.preventDefault();
        plan = button.dataset.plan;
        selectedPlan.textContent = `Plano selecionado: ${plan}`;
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
        domainResult.textContent = "Escreve um nome válido: letras sem acentos, números e hífenes, sem hífen no início ou no fim.";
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
    domainResult.textContent = `A consultar ${domain}...`;

    try {
        const response = await fetch(`https://rdap.verisign.com/${domainExtension.value}/v1/domain/${encodeURIComponent(domain)}`, {
            signal: controller.signal,
            headers: { Accept: "application/rdap+json" }
        });
        if (requestId !== requestNumber) return;

        if (response.status === 404) {
            domainResult.textContent = `${domain} parece disponível: não foi encontrado no registo. Confirma a disponibilidade no momento do registo.`;
            domainResult.classList.add("available");
        } else if (response.ok) {
            const data = await response.json();
            if (requestId !== requestNumber) return;
            if (data.objectClassName !== "domain" || typeof data.ldhName !== "string" || data.ldhName.toLowerCase() !== domain) {
                throw new Error("Resposta inesperada do serviço de registo.");
            }
            domainResult.textContent = `${domain} já está registado. Escolhe outro nome ou extensão.`;
            domainResult.classList.add("error");
        } else {
            throw new Error(`Resposta inesperada do serviço de registo (${response.status}).`);
        }
    } catch (error) {
        if (requestId !== requestNumber) return;
        console.error("Erro ao consultar o domínio:", error);
        domainResult.textContent = "Não foi possível verificar o domínio. Tenta novamente mais tarde.";
        domainResult.classList.add("error");
    } finally {
        clearTimeout(timeout);
        if (requestId === requestNumber) {
            currentRequest = null;
            domainCheck.disabled = false;
        }
    }
});

domainForm.addEventListener("submit", event => {
    event.preventDefault();
    const domain = getDomain();
    if (!domain) return;
    const fields = new FormData(domainForm);
    const name = fields.get("name").trim();
    const email = fields.get("email").trim();
    const phoneCountry = fields.get("phoneCountry");
    const phone = fields.get("phone").trim();
    const notes = fields.get("notes").trim();
    const subject = encodeURIComponent(`Plano ${plan}`);
    const body = encodeURIComponent(`Olá, gostaria de saber mais sobre o plano ${plan}.\n\nNome: ${name}\nEmail: ${email}\nPaís: ${phoneCountry}\nTelefone: ${phone}\nDomínio pretendido: ${domain}\nNotas: ${notes || "Sem notas adicionais."}`);
    window.location.href = `mailto:x2scale@gmail.com?subject=${subject}&body=${body}`;
});
