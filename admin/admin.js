import { firebaseConfig } from "./firebase-config.js";

const setupMessage = document.getElementById("setup-message");
const loginPanel = document.getElementById("login-panel");
const loginButton = document.getElementById("login-button");
const loginMessage = document.getElementById("login-message");
const logoutButton = document.getElementById("logout-button");
const adminContent = document.getElementById("admin-content");
const websitesButton = document.getElementById("websites-button");
const websitesSection = document.getElementById("websites-section");
const websitesMessage = document.getElementById("websites-message");
const websitesList = document.getElementById("websites-list");
const accountsButton = document.getElementById("accounts-button");
const accountsSection = document.getElementById("accounts-section");
const accountsMessage = document.getElementById("accounts-message");
const accountsList = document.getElementById("accounts-list");
const accountsMore = document.getElementById("accounts-more");
const createButton = document.getElementById("create-button");
const createPanel = document.getElementById("create-panel");
const formTitle = document.getElementById("form-title");
const cancelButton = document.getElementById("cancel-button");
const websiteForm = document.getElementById("website-form");
const saveButton = document.getElementById("save-button");
const saveMessage = document.getElementById("save-message");
let sessionNumber = 0;
let loadNumber = 0;
let editingWebsite = null;
let saving = false;
let accountsLoadNumber = 0;
let nextAccountsPage = "";

function showMessage(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("error", isError);
}

function setCreateOpen(open) {
    createPanel.hidden = !open;
    createButton.setAttribute("aria-expanded", String(open));
    if (!open) editingWebsite = null;
    if (open) document.getElementById("client-name").focus();
}

function todayDate() {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${today.getFullYear()}-${month}-${day}`;
}

function openWebsiteForm(documentSnapshot = null) {
    if (saving) return;
    websiteForm.reset();
    editingWebsite = documentSnapshot ? documentSnapshot.ref : null;
    formTitle.textContent = editingWebsite ? "Editar website" : "Criar website";
    saveButton.textContent = editingWebsite ? "Guardar alterações" : "Guardar website";

    if (documentSnapshot) {
        const website = documentSnapshot.data();
        for (const name of ["clientName", "clientEmail", "domain", "plan", "purchaseDate", "status", "notes"]) {
            websiteForm.elements.namedItem(name).value = website[name] || "";
        }
    } else {
        websiteForm.elements.namedItem("purchaseDate").value = todayDate();
    }

    showMessage(saveMessage, "");
    setCreateOpen(true);
    createPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function setSaving(value) {
    saving = value;
    for (const control of websiteForm.elements) control.disabled = value;
    createButton.disabled = value;
    for (const button of websitesList.querySelectorAll(".edit-button")) button.disabled = value;
}

function addDetail(details, label, value) {
    const item = document.createElement("div");
    const title = document.createElement("dt");
    const description = document.createElement("dd");
    title.textContent = label;
    description.textContent = typeof value === "string" && value ? value : "Não definido";
    item.append(title, description);
    details.append(item);
}

function renderWebsites(documents) {
    websitesList.replaceChildren();
    for (const documentSnapshot of documents) {
        const website = documentSnapshot.data();
        const card = document.createElement("article");
        const heading = document.createElement("div");
        const title = document.createElement("h3");
        const editButton = document.createElement("button");
        const details = document.createElement("dl");
        card.className = "website-card";
        heading.className = "website-heading";
        details.className = "website-details";
        title.textContent = website.domain || "Domínio não definido";
        editButton.type = "button";
        editButton.className = "secondary-button edit-button";
        editButton.textContent = "Editar";
        editButton.setAttribute("aria-label", `Editar website ${title.textContent}`);
        editButton.addEventListener("click", () => openWebsiteForm(documentSnapshot));
        addDetail(details, "Cliente", website.clientName);
        addDetail(details, "Email", website.clientEmail);
        addDetail(details, "Domínio", website.domain);
        if (website.phone) addDetail(details, "Telefone", website.phone);
        addDetail(details, "Plano", website.plan);
        if (website.paymentMode === "teste") addDetail(details, "Pagamento", "Teste — sem cobrança real");
        addDetail(details, "Estado", website.status);
        const date = typeof website.purchaseDate === "string" ? website.purchaseDate : "";
        const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
        addDetail(details, "Data da compra", dateParts ? `${dateParts[3]}/${dateParts[2]}/${dateParts[1]}` : date);
        if (website.notes) addDetail(details, "Notas", website.notes);
        heading.append(title, editButton);
        card.append(heading, details);
        websitesList.append(card);
    }
}

function renderAccounts(accounts) {
    for (const account of accounts) {
        const card = document.createElement("article");
        const title = document.createElement("h3");
        const details = document.createElement("dl");
        card.className = "website-card";
        details.className = "website-details";
        title.textContent = account.name || "Nome não definido";
        addDetail(details, "Email", account.email);
        addDetail(details, "Telefone", account.phone);
        card.append(title, details);
        accountsList.append(card);
    }
}

async function startAdmin() {
    if (Object.values(firebaseConfig).some(value => !value)) {
        showMessage(setupMessage, "O Firebase ainda não está configurado. Consulta as instruções em admin/README.md antes de utilizar o painel.", true);
        return;
    }

    try {
        const { initializeApp } = await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js");
        const { getAuth, setPersistence, browserSessionPersistence, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } =
            await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js");
        const { getFirestore, collection, query, orderBy, getDocsFromServer, addDoc, updateDoc, serverTimestamp } =
            await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js");

        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const database = getFirestore(app);
        await setPersistence(auth, browserSessionPersistence);

        async function loadWebsites() {
            const currentSession = sessionNumber;
            const currentLoad = ++loadNumber;
            showMessage(websitesMessage, "A carregar websites...");
            websitesList.replaceChildren();
            try {
                const websites = query(collection(database, "websites"), orderBy("createdAt", "desc"));
                const snapshot = await getDocsFromServer(websites);
                if (currentSession !== sessionNumber || currentLoad !== loadNumber) return;
                renderWebsites(snapshot.docs);
                showMessage(websitesMessage, snapshot.empty ? "Ainda não existem websites. Usa «Criar» para adicionar o primeiro." : "");
            } catch (error) {
                if (currentSession !== sessionNumber || currentLoad !== loadNumber) return;
                console.error("Erro ao carregar websites:", error);
                showMessage(websitesMessage, "Não foi possível carregar os websites. Confirma a ligação e as permissões do Firestore.", true);
            }
        }

        async function loadAccounts(pageToken = "") {
            const currentSession = sessionNumber;
            const currentLoad = ++accountsLoadNumber;
            accountsMore.disabled = true;
            showMessage(accountsMessage, "A carregar contas...");
            try {
                const user = auth.currentUser;
                if (!user) throw new Error("No active session");
                const token = await user.getIdToken();
                const endpoint = new URL("/api/admin/accounts", location.origin);
                if (pageToken) endpoint.searchParams.set("pageToken", pageToken);
                const response = await fetch(endpoint, { headers: { authorization: `Bearer ${token}` } });
                if (!response.ok) throw new Error(`Account request failed (${response.status})`);
                const result = await response.json();
                if (!Array.isArray(result.accounts) || typeof result.nextPageToken !== "string") {
                    throw new Error("Invalid accounts response");
                }
                if (currentSession !== sessionNumber || currentLoad !== accountsLoadNumber) return;
                renderAccounts(result.accounts);
                nextAccountsPage = result.nextPageToken;
                accountsMore.textContent = "Carregar mais";
                accountsMore.hidden = !nextAccountsPage;
                showMessage(accountsMessage, !accountsList.children.length && !nextAccountsPage ? "Ainda não existem contas." : "");
            } catch (error) {
                if (currentSession !== sessionNumber || currentLoad !== accountsLoadNumber) return;
                console.error("Erro ao carregar contas:", error);
                showMessage(accountsMessage, "Não foi possível carregar as contas. Confirma a sessão, a ligação e a configuração do servidor.", true);
                accountsMore.textContent = "Tentar novamente";
                accountsMore.hidden = false;
            } finally {
                if (currentSession === sessionNumber && currentLoad === accountsLoadNumber) accountsMore.disabled = false;
            }
        }

        onAuthStateChanged(auth, user => {
            sessionNumber += 1;
            setupMessage.hidden = true;
            loginPanel.hidden = Boolean(user);
            adminContent.hidden = !user;
            logoutButton.hidden = !user;
            websitesSection.hidden = true;
            websitesButton.setAttribute("aria-expanded", "false");
            accountsSection.hidden = true;
            accountsButton.setAttribute("aria-expanded", "false");
            accountsList.replaceChildren();
            accountsMore.hidden = true;
            accountsMore.disabled = false;
            nextAccountsPage = "";
            showMessage(accountsMessage, "");
            websitesList.replaceChildren();
            accountsSection.hidden = true;
            accountsList.replaceChildren();
            accountsMore.hidden = true;
            nextAccountsPage = "";
            websiteForm.reset();
            setCreateOpen(false);
            showMessage(websitesMessage, "");
            showMessage(saveMessage, "");
            showMessage(loginMessage, "");
        }, error => {
            console.error("Erro ao verificar a sessão:", error);
            sessionNumber += 1;
            adminContent.hidden = true;
            loginPanel.hidden = true;
            logoutButton.hidden = true;
            websitesList.replaceChildren();
            websiteForm.reset();
            showMessage(setupMessage, "Não foi possível verificar a sessão. Recarrega a página e tenta novamente.", true);
            setupMessage.hidden = false;
        });

        loginButton.addEventListener("click", async () => {
            loginButton.disabled = true;
            showMessage(loginMessage, "");
            try {
                await signInWithPopup(auth, new GoogleAuthProvider());
            } catch (error) {
                console.error("Erro ao iniciar sessão:", error);
                showMessage(loginMessage, "Não foi possível entrar com Google. Verifica se o pop-up é permitido e se o domínio está autorizado no Firebase.", true);
            } finally {
                loginButton.disabled = false;
            }
        });

        logoutButton.addEventListener("click", async () => {
            logoutButton.disabled = true;
            try {
                await signOut(auth);
            } catch (error) {
                console.error("Erro ao terminar sessão:", error);
                showMessage(setupMessage, "Não foi possível terminar sessão. Tenta novamente.", true);
                setupMessage.hidden = false;
            } finally {
                logoutButton.disabled = false;
            }
        });

        websitesButton.addEventListener("click", () => {
            accountsLoadNumber += 1;
            accountsSection.hidden = true;
            accountsButton.setAttribute("aria-expanded", "false");
            websitesSection.hidden = false;
            websitesButton.setAttribute("aria-expanded", "true");
            loadWebsites();
        });

        accountsButton.addEventListener("click", () => {
            loadNumber += 1;
            websitesSection.hidden = true;
            websitesButton.setAttribute("aria-expanded", "false");
            accountsSection.hidden = false;
            accountsButton.setAttribute("aria-expanded", "true");
            accountsList.replaceChildren();
            nextAccountsPage = "";
            accountsMore.hidden = true;
            loadAccounts();
        });

        accountsMore.addEventListener("click", () => loadAccounts(nextAccountsPage));

        createButton.addEventListener("click", () => {
            if (createPanel.hidden || editingWebsite) {
                openWebsiteForm();
            } else {
                websiteForm.reset();
                setCreateOpen(false);
                showMessage(saveMessage, "");
            }
        });

        cancelButton.addEventListener("click", () => {
            websiteForm.reset();
            showMessage(saveMessage, "");
            setCreateOpen(false);
        });

        websiteForm.addEventListener("submit", async event => {
            event.preventDefault();
            const fields = new FormData(websiteForm);
            const clientName = fields.get("clientName").trim();
            const clientEmail = fields.get("clientEmail").trim();
            const domain = fields.get("domain").trim().toLowerCase();
            const domainPattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
            if (!clientName || !domainPattern.test(domain)) {
                showMessage(saveMessage, "Indica o nome do cliente e um domínio válido, como exemplo.com.", true);
                return;
            }

            const website = {
                clientName,
                clientEmail,
                domain,
                plan: fields.get("plan"),
                purchaseDate: fields.get("purchaseDate"),
                status: fields.get("status"),
                notes: fields.get("notes").trim()
            };
            const currentSession = sessionNumber;
            const websiteToEdit = editingWebsite;
            setSaving(true);
            showMessage(saveMessage, "A guardar...");
            try {
                if (websiteToEdit) {
                    await updateDoc(websiteToEdit, website);
                } else {
                    await addDoc(collection(database, "websites"), { ...website, createdAt: serverTimestamp() });
                }
                if (currentSession !== sessionNumber) return;
                websiteForm.reset();
                setCreateOpen(false);
                showMessage(saveMessage, "");
                await loadWebsites();
            } catch (error) {
                if (currentSession !== sessionNumber) return;
                console.error("Erro ao guardar website:", error);
                showMessage(saveMessage, "Não foi possível guardar o website. Confirma a ligação e as permissões do Firestore.", true);
            } finally {
                setSaving(false);
            }
        });
    } catch (error) {
        console.error("Erro ao iniciar o painel:", error);
        showMessage(setupMessage, "Não foi possível iniciar o Firebase. Confirma a configuração e a ligação à internet.", true);
    }
}

startAdmin();
