/*jslint browser, long, unordered */
/*global performance, requestAnimationFrame, cancelAnimationFrame */
import {createApp, nextTick, onMounted, ref, watch} from "vue/dist/vue.esm-bundler.js";
import {createPinia} from "pinia";
import {createMemoryHistory, createRouter, createWebHistory, useRoute, useRouter} from "vue-router";
import {plans, useRequest} from "./store.js";

const fields = [
    {key: "name", label: "Ваше имя", type: "text", max: 80},
    {key: "phone", label: "Телефон", type: "tel", max: 25},
    {key: "email", label: "E-mail", type: "email", max: 150}
];

// Одна и та же форма выводится в подвале и внутри диалога.
const RequestForm = {
    props: {prefix: String},
    setup: function () {
        const store = useRequest();
        const form = ref(null);

        async function submit() {
            await store.send();
            await nextTick();
            const target = form.value.querySelector("[aria-invalid=true], [role=alert], .receipt");
            if (target && !target.closest("[hidden]")) {
                target.focus();
            }
        }

        async function clear() {
            store.reset();
            await nextTick();
            form.value.querySelector("input").focus();
        }
        return {store, form, fields, submit, clear};
    },
    template: `
      <form class="request" ref="form" novalidate @submit.prevent="submit" :aria-busy="store.pending">
        <section v-if="store.number" role="status" tabindex="-1" class="receipt">
          <h3>Заявка № {{ store.number }} сохранена</h3>
          <p>Тестовый сервер подтвердил запись. Менеджер не будет связываться с вами.</p>
          <button type="button" class="button" @click="clear">Новая заявка</button>
        </section>
        <template v-else>
          <p v-if="store.draft.plan" class="chosen">Тариф «{{ store.draft.plan }}»
            <button type="button" :disabled="store.pending" @click="store.edit('plan','')">Убрать</button>
          </p>
          <div class="field" v-for="field in fields" :key="field.key">
            <label class="sr-only" :for="prefix+field.key">{{ field.label }}</label>
            <input :id="prefix+field.key" :name="field.key" :type="field.type"
              :value="store.draft[field.key]" @input="store.edit(field.key, $event.target.value)"
              :maxlength="field.max" :placeholder="field.label + ' *'" autocomplete="off" required
              :aria-invalid="!!(store.attempted && store.errors[field.key])"
              :aria-describedby="prefix+field.key+'-error'" :disabled="store.pending">
            <p class="hint" :id="prefix+field.key+'-error'" v-show="store.attempted && store.errors[field.key]">
              {{ store.errors[field.key] }}
            </p>
          </div>
          <label class="sr-only" :for="prefix+'comment'">Комментарий</label>
          <textarea :id="prefix+'comment'" name="comment" rows="3" placeholder="Комментарий"
            :value="store.draft.comment" @input="store.edit('comment', $event.target.value)"
            maxlength="1500" :disabled="store.pending"></textarea>
          <label class="agreement">
            <input type="checkbox" required v-model="store.consent" :disabled="store.pending"
              :aria-invalid="!!(store.attempted && store.errors.consent)" :aria-describedby="prefix+'consent-error'">
            <span>Я даю согласие на обработку данных тестовой заявки. *</span>
          </label>
          <p class="hint" :id="prefix+'consent-error'" v-show="store.attempted && store.errors.consent">
            {{ store.errors.consent }}
          </p>
          <p class="notice">Используйте только вымышленные данные. Заявка сохранится на учебном сервере.
            {{ store.canSave ? 'Черновик хранится в браузере.' : 'Сохранение черновика отключено.' }}
          </p>
          <p v-if="store.failure" class="hint" role="alert" tabindex="-1">{{ store.failure }}</p>
          <button class="button" type="submit" :disabled="store.pending">
            <span class="spinner" v-if="store.pending" aria-hidden="true"></span>
            {{ store.pending ? 'Отправляем…' : (store.failure ? 'Попробовать ещё раз' : 'Свяжитесь с нами') }}
          </button>
          <button type="button" class="clear-draft" @click="clear" :disabled="store.pending">Очистить черновик</button>
        </template>
      </form>`
};

// Координаты кнопки задают начало и конец движения окна.
function animator(store) {
    let frame;
    let progress = 0;
    return function animate(element, trigger, opening) {
        cancelAnimationFrame(frame);
        store.phase = (
            opening
            ? "opening"
            : "closing"
        );
        if (opening && !element.open) {
            document.documentElement.classList.add("dialog-open");
            element.showModal();
            element.scrollTop = 0;
        }
        const rect = trigger && trigger.getBoundingClientRect();
        const x = (
            rect
            ? rect.left + rect.width / 2 - window.innerWidth / 2
            : 0
        );
        const y = (
            rect
            ? rect.top + rect.height / 2 - window.innerHeight / 2
            : 36
        );
        const start = progress;
        const end = (
            opening
            ? 1
            : 0
        );
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const ms = (
            opening
            ? 300
            : 220
        );
        const duration = (
            reduced
            ? 0
            : ms * Math.abs(end - start)
        );
        const initial = performance.now();

        function draw(now) {
            const elapsed = Math.max(0, now - initial);
            const t = (
                duration
                ? Math.min(1, elapsed / duration)
                : 1
            );
            const ease = (
                opening
                ? 1 - (1 - t) ** 3
                : t * t
            );
            progress = start + (end - start) * ease;
            const rest = 1 - progress;
            const style = element.style;
            style.opacity = String(progress);
            style.setProperty("--veil", String(progress * 0.72));
            style.transform = "translate(" + x * rest + "px," + y * rest + "px) scale(" + (0.25 + 0.75 * progress) + ")";
            if (t < 1) {
                frame = requestAnimationFrame(draw);
            } else if (opening) {
                store.phase = "open";
            } else {
                store.phase = "closed";
                element.close();
                document.documentElement.classList.remove("dialog-open");
                if (trigger) {
                    trigger.focus({preventScroll: true});
                }
            }
        }
        draw(initial);
    };
}

const localFile = location.protocol === "file:";
const Contact = {
    components: {RequestForm},
    template: `
      <request-form prefix="bottom-"></request-form>
      <teleport to="body">
        <dialog ref="dialog" class="contact-dialog" aria-labelledby="modal-heading"
          @cancel.prevent="close" @click.self="close">
          <div class="dialog-body">
            <button class="dismiss" type="button" aria-label="Закрыть" @click="close">×</button>
            <h2 id="modal-heading">Связаться с нами</h2>
            <request-form prefix="popup-"></request-form>
          </div>
        </dialog>
      </teleport>`,
    setup: function () {
        const route = useRoute();
        const router = useRouter();
        const store = useRequest();
        const dialog = ref(null);
        const animate = animator(store);
        let trigger = null;

        function sync(slug) {
            if (typeof slug === "string" && Object.hasOwn(plans, slug)) {
                if (store.number) {
                    store.reset();
                }
                store.edit("plan", plans[slug]);
                animate(dialog.value, trigger, true);
            } else if (dialog.value.open) {
                animate(dialog.value, trigger, false);
            }
        }

        function open(event) {
            event.preventDefault();
            trigger = event.currentTarget;
            const slug = Object.keys(plans).find(function (key) {
                return plans[key] === trigger.dataset.plan;
            });
            router.push({
                path: route.path,
                query: {...route.query, contact: slug},
                hash: location.hash,
                state: {fromButton: true}
            });
        }

        function close() {
            if (store.phase === "closing" || store.phase === "closed") {
                return;
            }
            if (localFile || window.history.state?.fromButton) {
                router.back();
            } else {
                const query = {...route.query};
                delete query.contact;
                router.replace({path: route.path, query, hash: location.hash});
            }
        }

        onMounted(function () {
            document.querySelectorAll("[data-plan]").forEach(function (button) {
                button.addEventListener("click", open);
            });
            sync(route.query.contact);
        });
        watch(function () {
            return route.query.contact;
        }, sync);
        return {dialog, close};
    }
};

function mountContact() {
    // Учитываем адрес проекта на GitHub Pages и ссылки на разделы страницы.
    const base = location.pathname.slice(0, location.pathname.lastIndexOf("/") + 1);
    const router = createRouter({
        history: (
            localFile
            ? createMemoryHistory()
            : createWebHistory(base)
        ),
        routes: [{path: "/:pathMatch(.*)*", component: Contact}]
    });
    const app = createApp(Contact);
    app.use(createPinia());
    app.use(router);
    router.isReady().then(function () {
        app.mount("#contact-app");
    });
}


export {mountContact};
