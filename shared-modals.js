const sharedScript = document.currentScript;
sharedScript.insertAdjacentHTML("beforebegin", `
    <div class="line" aria-hidden="true"></div>
    <div class="fakenavbar" aria-hidden="true"></div>
    <nav class="navbar" aria-label="Main navigation">
        <div class="navbar-area">
            <div class="logotitle">
                <a class="logo" href="index.html" aria-label="Tiago Rafael - Home"></a>
                <a class="domain" href="index.html">Tiago Rafael</a>
            </div>
            <div class="menu">
                <ul>
                    <li class="admin-link" hidden><a href="admin/">Admin</a></li>
                    <li><button class="account-button" type="button" disabled>Login</button></li>
                    <li><a href="index.html#projects">Projects</a></li>
                    <li><a href="plans.html">Plans</a></li>
                    <li class="contactme" id="contactme"><a href="mailto:x2scale@gmail.com">Contact Me</a></li>
                </ul>
            </div>
            <div class="language-switcher">
                <button class="language-button" id="language-button" type="button" aria-expanded="false" aria-controls="language-options">en</button>
                <div class="language-options" id="language-options" hidden>
                    <span class="language-option" lang="pt">pt</span>
                </div>
            </div>
            <button class="menu2" id="more" type="button" aria-label="Open menu" aria-controls="menu" aria-expanded="false">
                <span aria-hidden="true">☰</span>
            </button>
        </div>
    </nav>
    <div class="menu3" id="menu" hidden>
        <ul>
            <li class="admin-link" hidden><a href="admin/" class="menubutton">Admin</a></li>
            <li><button class="account-button" type="button" disabled>Login</button></li>
            <li><a href="index.html#projects" class="menubutton">Projects</a></li>
            <li><a href="plans.html" class="menubutton">Plans</a></li>
            <li class="contactme" id="contactme-phone"><a href="mailto:x2scale@gmail.com" class="menubutton">Contact me</a></li>
        </ul>
    </div>
    <div class="login-overlay" id="login-overlay" hidden>
        <div class="login-window" role="dialog" aria-modal="true" aria-labelledby="shared-login-title">
            <div class="login-header">
                <h2 id="shared-login-title">Iniciar sessão</h2>
                <button class="login-close" id="login-close" type="button" aria-label="Fechar janela de login">×</button>
            </div>
            <p id="login-description">Usa a tua conta Google para iniciar sessão.</p>
            <button class="google-login" id="google-login" type="button">Entrar com Google</button>
            <p class="login-error" id="shared-login-error" role="alert"></p>
        </div>
    </div>
`);

document.querySelectorAll(".navbar a[href], .menu3 a[href]").forEach(link => {
    const href = link.getAttribute("href");
    if (href.startsWith("index.html") || href.startsWith("plans.html") || href === "admin/") {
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
    accountButtons.forEach(button => { button.textContent = "Logout"; });
    showAdminLinks(savedNavbar.admin);
}

function setMenuOpen(open) {
    mobileMenu.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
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
});

document.addEventListener("keydown", event => {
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
    loginTitle.textContent = currentUser ? "Terminar sessão" : "Iniciar sessão";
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
        loginError.textContent = "Não foi possível iniciar sessão. Verifica se o pop-up é permitido e tenta novamente.";
    } finally {
        googleLogin.disabled = false;
    }
});

accountButtons.forEach(button => {
    button.addEventListener("click", async () => {
        const focusTarget = mobileMenu.contains(button) ? menuButton : button;
        if (mobileMenu.contains(button)) setMenuOpen(false);
        if (!currentUser) {
            openLoginWindow(focusTarget, accountError);
            return;
        }

        accountButtons.forEach(accountButton => { accountButton.disabled = true; });
        try {
            await signOutAccount(accountAuth);
        } catch (error) {
            console.error("Erro ao terminar sessão:", error);
            openLoginWindow(focusTarget, "Não foi possível terminar sessão. Tenta novamente.");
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
            accountButtons.forEach(button => {
                button.textContent = user ? "Logout" : "Login";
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
            accountError = "Não foi possível verificar a sessão. Recarrega a página e tenta novamente.";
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
        accountError = "Não foi possível iniciar o login. Verifica a ligação e recarrega a página.";
        accountButtons.forEach(button => { button.disabled = false; });
        console.error("Não foi possível iniciar o login:", error);
    }
}

setupAccount();
