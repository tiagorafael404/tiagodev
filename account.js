(() => {
    const portuguese = document.documentElement.lang.toLowerCase().startsWith("pt");
    const text = portuguese ? {
        loading: "A carregar...",
        missing: "Ainda não adicionado",
        loadFailed: "Não foi possível carregar o número. Verifica a ligação e tenta novamente.",
        invalid: "Introduz um número com indicativo internacional, começando por + e com pelo menos 7 dígitos.",
        saving: "A guardar...",
        saved: "Número guardado.",
        saveFailed: "Não foi possível guardar o número. Verifica a ligação e tenta novamente."
    } : {
        loading: "Loading...",
        missing: "Not added yet",
        loadFailed: "Could not load the number. Check your connection and try again.",
        invalid: "Enter a number with an international calling code, starting with + and containing at least 7 digits.",
        saving: "Saving...",
        saved: "Number saved.",
        saveFailed: "Could not save the number. Check your connection and try again."
    };
    const phone = document.getElementById("account-phone");
    const edit = document.getElementById("phone-edit");
    const retry = document.getElementById("phone-retry");
    const form = document.getElementById("phone-form");
    const input = document.getElementById("phone-input");
    const save = document.getElementById("phone-save");
    const cancel = document.getElementById("phone-cancel");
    const message = document.getElementById("phone-message");
    let session = null;
    let revision = 0;
    let savedPhone = "";

    async function loadPhone() {
        const request = ++revision;
        const currentSession = session;
        savedPhone = "";
        form.hidden = true;
        input.value = "";
        input.disabled = false;
        save.disabled = false;
        cancel.disabled = false;
        edit.hidden = false;
        edit.disabled = true;
        retry.hidden = true;
        message.textContent = "";
        phone.textContent = text.loading;
        if (!currentSession) return;

        try {
            const firestore = await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js");
            const reference = firestore.doc(firestore.getFirestore(currentSession.auth.app), "accountProfiles", currentSession.user.uid);
            const snapshot = await firestore.getDocFromServer(reference);
            if (request !== revision) return;
            const value = snapshot.exists() ? snapshot.data().phone : "";
            if (typeof value !== "string" || value.length > 30) throw new Error("Invalid phone data");
            savedPhone = value;
            phone.textContent = savedPhone || text.missing;
            edit.disabled = false;
        } catch (error) {
            if (request !== revision) return;
            console.error("Não foi possível carregar o telefone da conta:", error);
            phone.textContent = text.loadFailed;
            retry.hidden = false;
        }
    }

    document.addEventListener("account-session-change", event => {
        session = event.detail.user && event.detail.auth ? event.detail : null;
        loadPhone();
    });

    retry.addEventListener("click", loadPhone);
    edit.addEventListener("click", () => {
        input.value = savedPhone;
        message.textContent = "";
        edit.hidden = true;
        form.hidden = false;
        input.focus();
    });
    cancel.addEventListener("click", () => {
        form.hidden = true;
        edit.hidden = false;
        message.textContent = "";
        edit.focus();
    });
    form.addEventListener("submit", async event => {
        event.preventDefault();
        const value = input.value.trim();
        if (!/^\+[1-9][0-9 ()-]{5,28}$/.test(value) || value.replace(/\D/g, "").length < 7) {
            message.textContent = text.invalid;
            input.focus();
            return;
        }
        const currentSession = session;
        const request = revision;
        if (!currentSession) return;
        save.disabled = true;
        cancel.disabled = true;
        input.disabled = true;
        message.textContent = text.saving;
        try {
            const firestore = await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js");
            const reference = firestore.doc(firestore.getFirestore(currentSession.auth.app), "accountProfiles", currentSession.user.uid);
            await firestore.setDoc(reference, { phone: value });
            if (request !== revision) return;
            savedPhone = value;
            phone.textContent = value;
            form.hidden = true;
            edit.hidden = false;
            message.textContent = text.saved;
            edit.focus();
        } catch (error) {
            if (request !== revision) return;
            console.error("Não foi possível guardar o telefone da conta:", error);
            message.textContent = text.saveFailed;
        } finally {
            if (request === revision) {
                save.disabled = false;
                cancel.disabled = false;
                input.disabled = false;
            }
        }
    });
})();
