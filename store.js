/*jslint browser, long, this, unordered */
/*global AbortController, URLSearchParams, crypto, fetch, localStorage */
import {defineStore} from "pinia";

const endpoint = "https://drupal-practice-arsen-6c8a.seasonalburr33.chatgpt.site/api/requests";
const storageKey = "drupal-request-v2";

const plans = Object.freeze({
    general: "",
    start: "Стартовый",
    business: "Бизнес",
    vip: "VIP",
    custom: "Индивидуальный"
});

function emptyDraft() {
    return {name: "", phone: "", email: "", comment: "", plan: ""};
}

function restore() {
    const draft = emptyDraft();
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
        Object.keys(draft).forEach(function (key) {
            if (typeof saved[key] === "string") {
                draft[key] = saved[key];
            }
        });
        if (!Object.values(plans).includes(draft.plan)) {
            draft.plan = "";
        }
    } catch {
        // При запрете localStorage форма продолжает работать в памяти.
        return emptyDraft();
    }
    return draft;
}

function check(draft, consent) {
    const errors = {};
    const digits = draft.phone.replace(/\D/g, "");
    if (!draft.name.trim() || draft.name.length > 80) {
        errors.name = "Введите имя.";
    }
    if (!(/^[0-9 +()\-]{7,25}$/).test(draft.phone) || digits.length < 7 || digits.length > 15) {
        errors.phone = "Введите номер от 7 до 15 цифр.";
    }
    if (!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).test(draft.email.trim()) || draft.email.length > 150) {
        errors.email = "Укажите адрес вида name@example.org.";
    }
    if (draft.comment.length > 1500) {
        errors.comment = "Сократите комментарий до 1500 символов.";
    }
    if (!consent) {
        errors.consent = "Подтвердите согласие на обработку данных.";
    }
    return errors;
}

// Общая модель нижней и всплывающей форм.
const useRequest = defineStore("requests", {
    state: function () {
        return {
            draft: restore(),
            phase: "closed",
            consent: false,
            attempted: false,
            pending: false,
            failure: "",
            number: "",
            ticket: "",
            canSave: true
        };
    },
    getters: {
        errors: function (state) {
            return check(state.draft, state.consent);
        }
    },
    actions: {
        persist: function () {
            try {
                if (Object.values(this.draft).some(Boolean)) {
                    localStorage.setItem(storageKey, JSON.stringify(this.draft));
                } else {
                    localStorage.removeItem(storageKey);
                }
                this.canSave = true;
            } catch {
                this.canSave = false;
            }
        },
        edit: function (key, value) {
            if (!this.pending && this.draft[key] !== value) {
                this.draft[key] = value;
                this.failure = "";
                this.ticket = "";
                this.persist();
            }
        },
        reset: function () {
            if (!this.pending) {
                this.draft = emptyDraft();
                this.consent = false;
                this.attempted = false;
                this.failure = "";
                this.ticket = "";
                this.number = "";
                this.persist();
            }
        },
        send: async function () {
            if (this.pending || this.number) {
                return;
            }
            this.attempted = true;
            if (Object.keys(this.errors).length > 0) {
                return;
            }
            if (location.protocol === "file:") {
                this.failure = "Для отправки откройте сайт на GitHub Pages. В локальном файле доступен только черновик.";
                return;
            }
            const message = "Сервер не подтвердил отправку. Проверьте соединение и попробуйте ещё раз.";
            this.pending = true;
            this.failure = "";
            const controller = new AbortController();
            const timer = window.setTimeout(function () {
                controller.abort();
            }, 15000);
            try {
                // Сохраняем идентификатор на случай повторной попытки.
                if (!this.ticket) {
                    this.ticket = crypto.randomUUID().replaceAll("-", "");
                }
                const body = new URLSearchParams({
                    ...this.draft, consent: "yes", ticket: this.ticket
                });
                const response = await fetch(endpoint, {
                    method: "POST",
                    credentials: "omit",
                    body,
                    signal: controller.signal
                });
                if (!response.ok) {
                    this.failure = message;
                    return;
                }
                const result = await response.json();
                if (result.ok !== true || result.number !== this.ticket.slice(0, 10).toUpperCase()) {
                    this.failure = message;
                    return;
                }
                this.number = result.number;
                this.draft = emptyDraft();
                this.attempted = false;
                this.consent = false;
                this.ticket = "";
                this.persist();
            } catch {
                this.failure = message;
            } finally {
                window.clearTimeout(timer);
                this.pending = false;
            }
        }
    }
});

export {plans, useRequest};
