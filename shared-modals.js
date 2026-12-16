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
                    <li><a href="index.html">Home</a></li>
                    <li><a href="index.html#projects">Projects</a></li>
                    <li><a href="plans.html">Plans</a></li>
                    <li class="contactme" id="contactme"><a href="mailto:x2scale@gmail.com">Contact Me</a></li>
                </ul>
            </div>
            <button class="menu2" id="more" type="button" aria-label="Open menu" aria-controls="menu" aria-expanded="false">
                <span aria-hidden="true">☰</span>
            </button>
        </div>
    </nav>
    <div class="menu3" id="menu" hidden>
        <ul>
            <li><a href="index.html" class="menubutton">Home</a></li>
            <li><a href="index.html#projects" class="menubutton">Projects</a></li>
            <li><a href="plans.html" class="menubutton">Plans</a></li>
            <li class="contactme" id="contactme-phone"><a href="mailto:x2scale@gmail.com" class="menubutton">Contact me</a></li>
        </ul>
    </div>
`);

document.querySelectorAll(".navbar a[href], .menu3 a[href]").forEach(link => {
    const href = link.getAttribute("href");
    if (href.startsWith("index.html") || href.startsWith("plans.html")) {
        link.href = new URL(href, sharedScript.src).href;
    }
});

const menuButton = document.getElementById("more");
const mobileMenu = document.getElementById("menu");

function setMenuOpen(open) {
    mobileMenu.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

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
