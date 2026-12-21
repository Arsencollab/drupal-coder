/*jslint browser, long */
/*global document, window */
import $ from "jquery";
import {mountContact} from "./contact.js";

const navigation = document.querySelector(".navigation");
const burger = document.querySelector("#burger");
const groups = document.querySelectorAll(".dropdown");
const desktop = window.matchMedia("(min-width: 1040px)");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

function expanded(button) {
    return button.getAttribute("aria-expanded") === "true";
}

// На компьютере состояние читает CSS, на телефоне высоту меняет jQuery.
function displayPanel(button, visible) {
    if (expanded(button) === visible) {
        return;
    }
    button.setAttribute("aria-expanded", String(visible));
    if (!desktop.matches) {
        const panel = $(button.nextElementSibling).stop(true, true);
        const duration = (
            reduced.matches
            ? 0
            : 210
        );
        if (visible) {
            panel.slideDown(duration);
        } else {
            panel.slideUp(duration);
        }
    }
}

function closeGroups() {
    groups.forEach(function (group) {
        displayPanel(group.querySelector("button"), false);
    });
}

function closeMenu() {
    closeGroups();
    displayPanel(burger, false);
}

burger.addEventListener("click", function () {
    if (expanded(burger)) {
        closeMenu();
    } else {
        displayPanel(burger, true);
    }
});

groups.forEach(function (group) {
    const button = group.querySelector("button");
    group.addEventListener("mouseenter", function () {
        if (desktop.matches) {
            closeGroups();
            displayPanel(button, true);
        }
    });
    group.addEventListener("mouseleave", function () {
        if (desktop.matches) {
            displayPanel(button, false);
        }
    });
    button.addEventListener("click", function () {
        const open = desktop.matches || !expanded(button);
        closeGroups();
        displayPanel(button, open);
    });
    group.addEventListener("focusout", function (event) {
        if (desktop.matches && !group.contains(event.relatedTarget)) {
            displayPanel(button, false);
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
desktop.addEventListener("change", function () {
    closeMenu();
    $("#menu, .submenu").stop(true, true).removeAttr("style");
});

document.querySelector("a[href='#https']").addEventListener("click", function () {
    document.querySelector("#https").open = true;
});

// После последнего отзыва снова идёт первый.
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

mountContact();

