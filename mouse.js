const latest = document.getElementById("latest-message");
const form = document.getElementById("message-form");
const input = document.getElementById("message");
const send = document.getElementById("send-message");
const status = document.getElementById("message-status");

try {
    const [{ firebaseConfig }, { initializeApp }, firestore] = await Promise.all([
        import("./admin/firebase-config.js"),
        import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js")
    ]);
    const app = initializeApp(firebaseConfig, "mouse");
    const reference = firestore.doc(firestore.getFirestore(app), "publicMessages", "latest");
    let connected = false;
    let sending = false;

    firestore.onSnapshot(reference, { includeMetadataChanges: true }, snapshot => {
        if (snapshot.metadata.hasPendingWrites) return;
        connected = !snapshot.metadata.fromCache;
        send.disabled = !connected || sending;
        if (!connected) {
            latest.textContent = "Sem ligação. Não foi possível confirmar a última mensagem.";
            return;
        }
        const exists = snapshot.exists();
        const value = exists ? snapshot.data().text : null;
        if (exists && (typeof value !== "string" || value.length === 0 || value.length > 500)) {
            latest.textContent = "Não foi possível apresentar a mensagem.";
            console.error("A mensagem pública tem um formato inválido.");
            return;
        }
        latest.textContent = value === null ? "Ainda não há mensagens." : value;
    }, error => {
        connected = false;
        send.disabled = true;
        latest.textContent = "Não foi possível carregar a mensagem. Recarrega a página e tenta novamente.";
        console.error("Não foi possível carregar a mensagem pública:", error);
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) {
            status.textContent = "Escreve uma mensagem antes de enviar.";
            input.focus();
            return;
        }
        if (!connected || sending) {
            status.textContent = "Sem ligação. Tenta novamente quando a ligação for restabelecida.";
            return;
        }
        sending = true;
        send.disabled = true;
        input.disabled = true;
        status.textContent = "A enviar...";
        try {
            await firestore.setDoc(reference, { text });
            input.value = "";
            status.textContent = "Mensagem enviada.";
        } catch (error) {
            status.textContent = "Não foi possível enviar a mensagem. Tenta novamente.";
            console.error("Não foi possível enviar a mensagem pública:", error);
        } finally {
            sending = false;
            input.disabled = false;
            send.disabled = !connected;
        }
    });
} catch (error) {
    latest.textContent = "Não foi possível carregar a mensagem. Recarrega a página e tenta novamente.";
    console.error("Não foi possível iniciar as mensagens públicas:", error);
}
