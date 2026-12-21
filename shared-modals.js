const sharedScript = document.currentScript;
const isPortuguese = document.documentElement.lang.toLowerCase().startsWith("pt");
const language = isPortuguese ? "pt" : "en";
const otherLanguage = isPortuguese ? "en" : "pt";
const homeUrl = new URL(isPortuguese ? "pt/" : "./", sharedScript.src);
const otherHomeUrl = new URL(isPortuguese ? "./" : "pt/", sharedScript.src);
const englishPlansUrl = new URL("plans.html", sharedScript.src);
const portuguesePlansUrl = new URL("pt/plans.html", sharedScript.src);
const englishAccountUrl = new URL("account.html", sharedScript.src);
const portugueseAccountUrl = new URL("pt/account.html", sharedScript.src);
const isPlansPage = location.pathname === englishPlansUrl.pathname || location.pathname === portuguesePlansUrl.pathname;
const isAccountPage = location.pathname === englishAccountUrl.pathname || location.pathname === portugueseAccountUrl.pathname;
const otherLanguageUrl = isPlansPage ? (isPortuguese ? englishPlansUrl : portuguesePlansUrl)
    : isAccountPage ? (isPortuguese ? englishAccountUrl : portugueseAccountUrl) : otherHomeUrl;
if (isPlansPage || isAccountPage) {
    otherLanguageUrl.search = location.search;
    otherLanguageUrl.hash = location.hash;
} else if (location.hash === "#projects") {
    otherLanguageUrl.hash = location.hash;
}
const text = isPortuguese ? {
    navigation: "Navegação principal",
    home: "Início",
    projects: "Projetos",
    plans: "Planos",
    contact: "Contacto",
    openMenu: "Abrir menu",
    closeMenu: "Fechar menu",
    account: "Conta",
    profile: "Perfil",
    profileMissing: "Não disponível",
    signedOut: "Inicia sessão para veres os dados da tua conta.",
    login: "Iniciar sessão",
    logout: "Terminar sessão",
    loginDescription: "Usa a tua conta Google para iniciar sessão.",
    googleLogin: "Entrar com Google",
    closeLogin: "Fechar janela de login",
    loginFailed: "Não foi possível iniciar sessão. Verifica se o pop-up é permitido e tenta novamente.",
    logoutFailed: "Não foi possível terminar sessão. Tenta novamente.",
    sessionFailed: "Não foi possível verificar a sessão. Recarrega a página e tenta novamente.",
    setupFailed: "Não foi possível iniciar o login. Verifica a ligação e recarrega a página."
} : {
    navigation: "Main navigation",
    home: "Home",
    projects: "Projects",
    plans: "Plans",
    contact: "Contact Me",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    account: "Account",
    profile: "Profile",
    profileMissing: "Not available",
    signedOut: "Sign in to see your account details.",
    login: "Sign in",
    logout: "Sign out",
    loginDescription: "Use your Google account to sign in.",
    googleLogin: "Sign in with Google",
    closeLogin: "Close sign-in window",
    loginFailed: "Could not sign in. Check that pop-ups are allowed and try again.",
    logoutFailed: "Could not sign out. Please try again.",
    sessionFailed: "Could not verify your session. Reload the page and try again.",
    setupFailed: "Could not start sign-in. Check your connection and reload the page."
};
sharedScript.insertAdjacentHTML("beforebegin", `
    <div class="line" aria-hidden="true"></div>
    <div class="fakenavbar" aria-hidden="true"></div>
    <nav class="navbar" aria-label="${text.navigation}">
        <div class="navbar-area">
            <div class="logotitle">
                <a class="logo" href="index.html" aria-label="Tiago Rafael - ${text.home}"></a>
                <a class="domain" href="index.html">Tiago Rafael</a>
            </div>
            <div class="menu">
                <ul>
                    <li class="admin-link" hidden><a href="admin/">Admin</a></li>
                    <li class="account-item">
                        <button class="account-button" type="button" aria-expanded="false" aria-controls="account-modal-desktop" disabled>Login</button>
                        <div class="account-modal" id="account-modal-desktop" hidden>
                            <ul>
                                <li><button class="account-profile" type="button">${text.profile}</button></li>
                                <li><button class="account-logout" type="button">${text.logout}</button></li>
                            </ul>
                        </div>
                    </li>
                    <li><a href="index.html#projects">${text.projects}</a></li>
                    <li><a href="${isPortuguese ? "pt/plans.html" : "plans.html"}">${text.plans}</a></li>
                    <li class="contactme" id="contactme"><a href="mailto:x2scale@gmail.com">${text.contact}</a></li>
                </ul>
            </div>
            <div class="language-switcher">
                <button class="language-button" id="language-button" type="button" aria-label="${isPortuguese ? "Idioma" : "Language"}" aria-expanded="false" aria-controls="language-options">${language}</button>
                <div class="language-options" id="language-options" hidden>
                    <a class="language-option" href="${otherLanguageUrl.href}" lang="${otherLanguage}">${otherLanguage}</a>
                </div>
            </div>
            <button class="menu2" id="more" type="button" aria-label="${text.openMenu}" aria-controls="menu" aria-expanded="false">
                <span aria-hidden="true">☰</span>
            </button>
        </div>
    </nav>
    <div class="menu3" id="menu" hidden>
        <ul>
            <li class="admin-link" hidden><a href="admin/" class="menubutton">Admin</a></li>
            <li class="account-item">
                <button class="account-button" type="button" aria-expanded="false" aria-controls="account-modal-mobile" disabled>Login</button>
                <div class="account-modal" id="account-modal-mobile" hidden>
                    <ul>
                        <li><button class="account-profile" type="button">${text.profile}</button></li>
                        <li><button class="account-logout" type="button">${text.logout}</button></li>
                    </ul>
                </div>
            </li>
            <li><a href="index.html#projects" class="menubutton">${text.projects}</a></li>
            <li><a href="${isPortuguese ? "pt/plans.html" : "plans.html"}" class="menubutton">${text.plans}</a></li>
            <li class="contactme" id="contactme-phone"><a href="mailto:x2scale@gmail.com" class="menubutton">${text.contact}</a></li>
        </ul>
    </div>
    <div class="login-overlay" id="login-overlay" hidden>
        <div class="login-window" role="dialog" aria-modal="true" aria-labelledby="shared-login-title">
            <div class="login-header">
                <h2 id="shared-login-title">${text.login}</h2>
                <button class="login-close" id="login-close" type="button" aria-label="${text.closeLogin}">×</button>
            </div>
            <p id="login-description">${text.loginDescription}</p>
            <button class="google-login" id="google-login" type="button">${text.googleLogin}</button>
            <p class="login-error" id="shared-login-error" role="alert"></p>
        </div>
    </div>
`);

document.querySelectorAll(".navbar a[href], .menu3 a[href]").forEach(link => {
    const href = link.getAttribute("href");
    if (href.startsWith("index.html")) {
        const destination = new URL(homeUrl);
        destination.hash = new URL(href, sharedScript.src).hash;
        link.href = destination.href;
    } else if (href.startsWith("plans.html") || href.startsWith("pt/plans.html") || href === "admin/") {
        link.href = new URL(href, sharedScript.src).href;
    }
});

const menuButton = document.getElementById("more");
const mobileMenu = document.getElementById("menu");
const languageSwitcher = document.querySelector(".language-switcher");
const languageButton = document.getElementById("language-button");
const languageOptions = document.getElementById("language-options");
const accountButtons = document.querySelectorAll(".account-button");
const adminLinks = document.querySelectorAll(".admin-link");
const loginOverlay = document.getElementById("login-overlay");
const loginClose = document.getElementById("login-close");
const loginTitle = document.getElementById("shared-login-title");
const loginDescription = document.getElementById("login-description");
const googleLogin = document.getElementById("google-login");
const loginError = document.getElementById("shared-login-error");
let previousFocus = null;
let currentUser = null;
let accountAuth = null;
let googleProvider = null;
let signInWithGoogle = null;
let signOutAccount = null;
let accountError = "";
let accountReady = false;
let navbarSession = null;
let savedNavbar = null;

try {
    navbarSession = sessionStorage.getItem("navbar-session");
    if (!navbarSession) {
        navbarSession = `${Date.now()}-${Math.random()}`;
        sessionStorage.setItem("navbar-session", navbarSession);
    }
    for (let index = localStorage.length - 1; index >= 0; index--) {
        const key = localStorage.key(index);
        const match = /^navbar-state:(\d+)-/.exec(key);
        if (match && key !== `navbar-state:${navbarSession}` &&
            Date.now() - Number(match[1]) > 7 * 24 * 60 * 60 * 1000) {
            localStorage.removeItem(key);
        }
    }
    const saved = JSON.parse(localStorage.getItem(`navbar-state:${navbarSession}`));
    if (saved && saved.session === navbarSession &&
        typeof saved.loggedIn === "boolean" && typeof saved.admin === "boolean") {
        savedNavbar = saved;
    }
} catch (error) {
    console.warn("Não foi possível carregar o estado visual da navegação:", error);
}

function saveNavbar(loggedIn, admin) {
    if (!navbarSession) return;
    try {
        localStorage.setItem(`navbar-state:${navbarSession}`, JSON.stringify({ session: navbarSession, loggedIn, admin }));
    } catch (error) {
        console.warn("Não foi possível guardar o estado visual da navegação:", error);
    }
}

function showAdminLinks(show, verified = false) {
    adminLinks.forEach(link => {
        link.hidden = !show;
        link.inert = !verified;
    });
}

if (savedNavbar && savedNavbar.loggedIn) {
    accountButtons.forEach(button => { button.textContent = text.account; });
    showAdminLinks(savedNavbar.admin);
}

function closeAccountMenus() {
    accountButtons.forEach(button => {
        button.setAttribute("aria-expanded", "false");
        document.getElementById(button.getAttribute("aria-controls")).hidden = true;
    });
}

function renderAccountPage() {
    const status = document.getElementById("account-status");
    const details = document.getElementById("account-details");
    if (!status || !details || !accountReady) return;
    status.textContent = accountError || (currentUser ? "" : text.signedOut);
    details.hidden = !currentUser;
    if (currentUser) {
        document.getElementById("account-name").textContent = currentUser.displayName || text.profileMissing;
        document.getElementById("account-email").textContent = currentUser.email || text.profileMissing;
    }
    document.dispatchEvent(new CustomEvent("account-session-change", {
        detail: { user: currentUser, auth: accountAuth }
    }));
}

document.addEventListener("DOMContentLoaded", renderAccountPage);

function setMenuOpen(open) {
    if (!open) closeAccountMenus();
    mobileMenu.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? text.closeMenu : text.openMenu);
}

languageButton.addEventListener("click", () => {
    const open = languageButton.getAttribute("aria-expanded") !== "true";
    languageButton.setAttribute("aria-expanded", String(open));
    languageOptions.hidden = !open;
});

document.addEventListener("click", event => {
    if (!languageSwitcher.contains(event.target)) {
        languageButton.setAttribute("aria-expanded", "false");
        languageOptions.hidden = true;
    }
    if (!event.target.closest(".account-item")) closeAccountMenus();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        const openButton = [...accountButtons].find(button => button.getAttribute("aria-expanded") === "true");
        if (openButton) {
            closeAccountMenus();
            openButton.focus();
        }
    }
    if (event.key === "Escape" && !languageOptions.hidden) {
        languageButton.setAttribute("aria-expanded", "false");
        languageOptions.hidden = true;
        languageButton.focus();
    }
});

menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});

mobileMenu.addEventListener("click", event => {
    if (event.target.closest("a")) {
        setMenuOpen(false);
    }
});

const navbar = document.querySelector(".navbar");
function updateNavbar() {
    navbar.classList.toggle("scrolled", window.scrollY > 300);
}
window.addEventListener("scroll", updateNavbar);
updateNavbar();

function openLoginWindow(focusTarget, message = "") {
    previousFocus = focusTarget;
    loginError.textContent = message;
    loginTitle.textContent = currentUser ? text.logout : text.login;
    loginDescription.hidden = Boolean(currentUser) || !accountAuth;
    googleLogin.hidden = Boolean(currentUser) || !accountAuth;
    loginOverlay.hidden = false;
    if (googleLogin.hidden) {
        loginClose.focus();
    } else {
        googleLogin.focus();
    }
}

function closeLoginWindow() {
    loginOverlay.hidden = true;
    loginError.textContent = "";
    if (previousFocus && previousFocus.isConnected && previousFocus.getClientRects().length) {
        previousFocus.focus();
    }
    previousFocus = null;
}

loginClose.addEventListener("click", closeLoginWindow);
loginOverlay.addEventListener("click", event => {
    if (event.target === loginOverlay) closeLoginWindow();
});
document.addEventListener("keydown", event => {
    if (loginOverlay.hidden) return;
    if (event.key === "Escape") {
        event.preventDefault();
        closeLoginWindow();
    } else if (event.key === "Tab") {
        const buttons = [...loginOverlay.querySelectorAll("button:not([disabled]):not([hidden])")];
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!loginOverlay.contains(document.activeElement)) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }
});

googleLogin.addEventListener("click", async () => {
    googleLogin.disabled = true;
    loginError.textContent = "";
    try {
        await signInWithGoogle(accountAuth, new googleProvider());
    } catch (error) {
        console.error("Erro ao iniciar sessão com Google:", error);
        loginError.textContent = text.loginFailed;
    } finally {
        googleLogin.disabled = false;
    }
});

accountButtons.forEach(button => {
    button.addEventListener("click", () => {
        const focusTarget = mobileMenu.contains(button) ? menuButton : button;
        if (!currentUser) {
            if (mobileMenu.contains(button)) setMenuOpen(false);
            openLoginWindow(focusTarget, accountError);
            return;
        }
        const open = button.getAttribute("aria-expanded") !== "true";
        closeAccountMenus();
        button.setAttribute("aria-expanded", String(open));
        document.getElementById(button.getAttribute("aria-controls")).hidden = !open;
    });
});

document.querySelectorAll(".account-profile").forEach(button => {
    button.addEventListener("click", () => {
        location.href = (isPortuguese ? portugueseAccountUrl : englishAccountUrl).href;
    });
});

document.querySelectorAll(".account-logout").forEach(button => {
    button.addEventListener("click", async () => {
        const accountButton = button.closest(".account-item").querySelector(".account-button");
        const focusTarget = mobileMenu.contains(button) ? menuButton : accountButton;
        closeAccountMenus();
        if (mobileMenu.contains(button)) setMenuOpen(false);
        accountButtons.forEach(accountButton => { accountButton.disabled = true; });
        try {
            await signOutAccount(accountAuth);
        } catch (error) {
            console.error("Erro ao terminar sessão:", error);
            openLoginWindow(focusTarget, text.logoutFailed);
        } finally {
            accountButtons.forEach(accountButton => { accountButton.disabled = false; });
        }
    });
});

async function setupAccount() {
    let authChange = 0;

    try {
        const { firebaseConfig } = await import(new URL("admin/firebase-config.js", sharedScript.src).href);
        if (Object.values(firebaseConfig).some(value => !value)) {
            throw new Error("O Firebase ainda não está configurado.");
        }

        const { initializeApp } = await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js");
        const { getAuth, setPersistence, browserSessionPersistence, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } =
            await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js");
        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        await setPersistence(auth, browserSessionPersistence);
        accountAuth = auth;
        googleProvider = GoogleAuthProvider;
        signInWithGoogle = signInWithPopup;
        signOutAccount = signOut;

        onAuthStateChanged(auth, async user => {
            const currentChange = ++authChange;
            const cachedAdmin = currentChange === 1 && user && savedNavbar &&
                savedNavbar.loggedIn && savedNavbar.admin;
            currentUser = user;
            accountError = "";
            accountReady = true;
            closeAccountMenus();
            renderAccountPage();
            accountButtons.forEach(button => {
                button.textContent = user ? text.account : "Login";
                button.disabled = false;
            });
            if (user && !loginOverlay.hidden) closeLoginWindow();
            showAdminLinks(Boolean(cachedAdmin));
            saveNavbar(Boolean(user), Boolean(cachedAdmin));
            if (!user) return;

            try {
                const { getFirestore, collection, query, limit, getCountFromServer } =
                    await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js");
                if (currentChange !== authChange) return;
                const database = getFirestore(app);
                await getCountFromServer(query(collection(database, "websites"), limit(1)));
                if (currentChange === authChange) {
                    showAdminLinks(true, true);
                    saveNavbar(true, true);
                }
            } catch (error) {
                if (currentChange === authChange) {
                    showAdminLinks(false);
                    saveNavbar(true, false);
                    if (error.code !== "permission-denied") {
                        console.error("Não foi possível verificar o acesso de administrador:", error);
                    }
                }
            }
        }, error => {
            authChange += 1;
            showAdminLinks(false);
            saveNavbar(false, false);
            currentUser = null;
            accountAuth = null;
            accountError = text.sessionFailed;
            accountReady = true;
            closeAccountMenus();
            renderAccountPage();
            accountButtons.forEach(button => {
                button.textContent = "Login";
                button.disabled = false;
            });
            if (!loginOverlay.hidden) {
                googleLogin.hidden = true;
                loginDescription.hidden = true;
                loginError.textContent = accountError;
                loginClose.focus();
            }
            console.error("Não foi possível verificar a sessão de administrador:", error);
        });
    } catch (error) {
        showAdminLinks(false);
        saveNavbar(false, false);
        accountButtons.forEach(button => { button.textContent = "Login"; });
        accountAuth = null;
        accountError = text.setupFailed;
        accountReady = true;
        renderAccountPage();
        accountButtons.forEach(button => { button.disabled = false; });
        console.error("Não foi possível iniciar o login:", error);
    }
}

setupAccount();
