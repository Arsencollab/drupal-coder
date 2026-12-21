// Изолированные проверки. Node.js 24, без запросов к рабочему серверу.
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createPinia, setActivePinia} from "pinia";
import {receive} from "./receiver.ts";
import {useRequest} from "./store.js";

const memory = new Map();
Object.defineProperty(globalThis, "localStorage", {
    value: {
        setItem: (k, v) => memory.set(k, v),
        getItem: (k) => memory.get(k),
        removeItem: (k) => memory.delete(k)
    },
    configurable: true
});
globalThis.window = {setTimeout, clearTimeout};
globalThis.location = {protocol: "https:"};
const data = new DatabaseSync(":memory:");
data.exec(readFileSync(new URL("./requests.sql", import.meta.url), "utf8"));

// Адаптер для запуска запросов D1 на временной SQLite.
const db = {
    prepare(sql) {
        return {
            bind: (...args) => () => data.prepare(sql).run(...args),
            run: () => data.exec(sql)
        };
    },
    batch(queries) {
        return queries.map((query) => {
            if (typeof query === "function") query();
            else query.run();
            return {success: true};
        });
    }
};
const url = "https://example.org/api/requests";
const origin = "https://arsencollab.github.io";
const request = (body, site = origin) => new Request(url, {
    method: "POST", headers: {Origin: site}, body
});
const sample = {
    name: "Тест", phone: "+7 (000) 000-00-00", email: "demo@example.org",
    plan: "Бизнес", comment: "Проверка формы"
};
const payload = (values) => new URLSearchParams({
    ...sample, consent: "yes", ticket: "f".repeat(32), ...values
});
assert.equal((await receive(new Request(url), db)).status, 405);
assert.equal((await receive(request(payload(), "https://example.net"), db)).status, 403);
for (const invalid of [{name: ""}, {consent: ""}, {ticket: "bad"}, {plan: "other"},
    {email: "k@a"}, {phone: "0"}, {comment: "x".repeat(1501)}]) {
    assert.equal((await receive(request(payload(invalid)), db)).status, 422);
}

setActivePinia(createPinia());
const store = useRequest();
await store.send();
assert.equal(Object.keys(store.errors).length, 4);
for (const [k, v] of Object.entries(sample)) store.edit(k, v);
setActivePinia(createPinia());
const reloaded = useRequest();
assert.deepEqual({...reloaded.draft}, sample);
assert.equal(reloaded.consent, false);
reloaded.consent = true;
let calls = 0;
globalThis.fetch = async (target, options) => {
    calls += 1;
    const response = await receive(request(options.body), db);
    if (calls === 1) throw new Error("Потеря связи после записи");
    assert.equal(response.status, 201);
    return response;
};
const first = reloaded.send();
assert.equal(reloaded.pending, true);
await reloaded.send();
await first;
assert.equal(calls, 1);
assert.ok(reloaded.failure && !reloaded.number && !reloaded.pending);
assert.deepEqual({...reloaded.draft}, sample);
const number = reloaded.ticket.slice(0, 10).toUpperCase();
await reloaded.send();
assert.equal(reloaded.number, number);
assert.equal(reloaded.failure, "");
assert.equal(memory.size, 0);
assert.equal(data.prepare("SELECT COUNT(*) AS n FROM requests").get().n, 1);
assert.equal(data.prepare("SELECT plan FROM requests").get().plan, "Бизнес");
console.log("OK. Валидация, черновик, блокировка, ошибка и повторная отправка без дубликата.");
data.close();

