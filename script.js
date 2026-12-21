/*global document, window, FormData, fetch */
"use strict";

// 1. Основное меню и подменю
const navigation = document.querySelector(".navigation");
const burger = document.querySelector("#burger");
const groups = document.querySelectorAll(".dropdown");
const desktop = window.matchMedia("(min-width: 1040px)");

function toggle(button) {
    const isOpen = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!isOpen));
}

function closeMenu() {
    burger.setAttribute("aria-expanded", "false");
    groups.forEach(function (group) {
        group.querySelector("button").setAttribute("aria-expanded", "false");
    });
}

burger.addEventListener("click", function () {
    if (burger.getAttribute("aria-expanded") === "true") {
        closeMenu();
    } else {
        toggle(burger);
    }
});

groups.forEach(function (group) {
    const button = group.querySelector("button");

    group.addEventListener("mouseenter", function () {
        if (desktop.matches) {
            closeMenu();
            button.setAttribute("aria-expanded", "true");
        }
    });
    group.addEventListener("mouseleave", function () {
        if (desktop.matches) {
            button.setAttribute("aria-expanded", "false");
        }
    });
    button.addEventListener("click", function () {
        if (desktop.matches) {
            closeMenu();
            button.setAttribute("aria-expanded", "true");
        } else {
            toggle(button);
        }
    });
    group.addEventListener("focusout", function (event) {
        if (desktop.matches && !group.contains(event.relatedTarget)) {
            button.setAttribute("aria-expanded", "false");
        }
    });
});

document.addEventListener("click", function (event) {
    if (!navigation.contains(event.target) || event.target.closest("a")) {
        closeMenu();
    }
});
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        closeMenu();
    }
});
desktop.addEventListener("change", closeMenu);

// Переход по ссылке из меню сразу открывает нужный ответ.
document.querySelector("a[href='#https']").addEventListener("click", function () {
    document.querySelector("#https").open = true;
});

// 2. Выбор тарифа. Уже введённый комментарий остаётся в поле.
const form = document.querySelector("#request");
const comment = form.elements.namedItem("comment");

document.querySelectorAll("[data-plan]").forEach(function (link) {
    link.addEventListener("click", function () {
        const message = comment.value.replace(/^Интересует тариф «[^»]+»\.\s*/, "");
        comment.value = "Интересует тариф «" + link.dataset.plan + "». " + message;
    });
});

// 3. Слайдер отзывов. После последнего отзыва снова идёт первый.
const slides = document.querySelectorAll(".slide");
let current = 0;

function showReview(step) {
    slides[current].hidden = true;
    current = (current + step + slides.length) % slides.length;
    slides[current].hidden = false;
    document.querySelector("#current").textContent = String(current + 1).padStart(2, "0");
}

document.querySelector("#total").textContent = String(slides.length).padStart(2, "0");
document.querySelector("#next").addEventListener("click", function () {
    showReview(1);
});
document.querySelector("#prev").addEventListener("click", function () {
    showReview(-1);
});

// Форма. Пустая строка включает режим показа на компьютере.
// Для настоящей отправки сюда можно вставить URL обработчика формы.
const formUrl = "";
const storageKey = "drupal-coder-request";
const result = document.querySelector("#result");
const receipt = document.querySelector("#receipt");
const submit = form.querySelector("button[type='submit']");

function showReceipt(text) {
    receipt.querySelector("p").textContent = text;
    receipt.hidden = !text;
}

if (formUrl) {
    document.querySelector("#demo-note").hidden = true;
} else {
    try {
        showReceipt(window.localStorage.getItem(storageKey));
    } catch (error) {
        result.textContent = "Для демонстрации разрешите хранение данных в браузере.";
    }
}

function saveLocal(data) {
    const text = [
        data.get("name"),
        data.get("phone"),
        data.get("email"),
        data.get("comment")
    ].join("\n");
    window.localStorage.setItem(storageKey, text);
    showReceipt(text);
    result.textContent = "Заявка сохранена в этом браузере. На сервер данные не отправлялись.";
}

document.querySelector("#clear").addEventListener("click", function () {
    window.localStorage.removeItem(storageKey);
    showReceipt("");
    receipt.open = false;
    result.textContent = "Заявка удалена из браузера.";
});

form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const data = new FormData(form);
    submit.disabled = true;
    result.textContent = "";
    try {
        if (formUrl) {
            const response = await fetch(formUrl, {
                method: "POST",
                headers: {Accept: "application/json"},
                body: data
            });
            if (!response.ok) {
                throw new Error("Ошибка отправки");
            }
            result.textContent = "Заявка отправлена!";
        } else {
            saveLocal(data);
        }
        form.reset();
    } catch (error) {
        result.textContent = formUrl
            ? "Не удалось отправить заявку. Попробуйте ещё раз."
            : "Не удалось сохранить заявку. Разрешите хранение данных в браузере.";
    } finally {
        submit.disabled = false;
    }
});
