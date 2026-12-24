import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../mouse.js", import.meta.url), "utf8");

async function setup() {
    const elements = Object.fromEntries(
        ["latest-message", "message-form", "message", "send-message", "message-status"].map(id => [
            id, { textContent: "", value: "", disabled: false, addEventListener(type, handler) { this[type] = handler; }, focus() {} }
        ])
    );
    const state = { writes: [], fail: false };
    const exports = {
        "./admin/firebase-config.js": { firebaseConfig: {} },
        "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js": { initializeApp: () => ({}) },
        "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js": {
            getFirestore: app => app,
            doc: () => "publicMessages/latest",
            onSnapshot: (ref, options, next, error) => { state.next = next; state.error = error; },
            setDoc: async (ref, value) => {
                if (state.fail) throw new Error("write failed");
                state.writes.push({ ref, text: value.text });
            }
        }
    };
    const mockedSource = source.replace(/import\("([^"]+)"\)/g, 'Promise.resolve(modules["$1"])');
    await vm.runInNewContext(`(async () => { ${mockedSource} })()`, {
        document: { getElementById: id => elements[id] },
        console: { error() {} },
        modules: exports
    });
    return { elements, state };
}

function snapshot(text, fromCache = false) {
    return {
        metadata: { hasPendingWrites: false, fromCache },
        exists: () => text !== undefined,
        data: () => ({ text })
    };
}

test("shows only the current server message and disables sending offline", async () => {
    const { elements, state } = await setup();
    state.next(snapshot());
    assert.equal(elements["latest-message"].textContent, "Ainda não há mensagens.");
    state.next(snapshot("Primeira"));
    state.next(snapshot("<b>Segunda</b>"));
    assert.equal(elements["latest-message"].textContent, "<b>Segunda</b>");
    state.next(snapshot("Antiga", true));
    assert.equal(elements["send-message"].disabled, true);
    assert.match(elements["latest-message"].textContent, /Sem ligação/);
    state.next(snapshot(null));
    assert.match(elements["latest-message"].textContent, /Não foi possível/);
});

test("sends trimmed text, rejects whitespace, and retains input on failure", async () => {
    const { elements, state } = await setup();
    state.next(snapshot());
    const submit = () => elements["message-form"].submit({ preventDefault() {} });
    elements.message.value = "   ";
    await submit();
    assert.equal(state.writes.length, 0);
    elements.message.value = "  Olá  ";
    await submit();
    assert.deepEqual(state.writes, [{ ref: "publicMessages/latest", text: "Olá" }]);
    assert.equal(elements.message.value, "");
    state.fail = true;
    elements.message.value = "Nova mensagem";
    await submit();
    assert.equal(elements.message.value, "Nova mensagem");
    assert.match(elements["message-status"].textContent, /Não foi possível enviar/);
});
