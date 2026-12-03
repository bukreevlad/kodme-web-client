// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { t } from "../../../utils/i18n/index.js";

// Импортируем components (вложенные)
import { attachmentStrip } from "./functions/attachment_strip.js";

// Импортируем dialogs
import { PinnedListDialog } from "./dialogs/pinned-list/index.js";

// Импортируем requests
import { getPinnedRequest } from "./requests/get_pinned.js";

// Импортируем типы
import { isMessageRecord } from "../types.js";
import type { MessageRecord } from "../types.js";
import type { Messages } from "../index.js";

/**
 * ***************************************************************************
 * PinnedPanel - панель закреплённых сообщений над списком чата.
 *
 * Показывает превью свежайшего закрепа и счётчик закреплённых; пустое
 * состояние прячет панель. Держит локальный список закреплённых:
 * точечно его меняют обработчики закрепления (applyPinned/applyUnpinned),
 * фоновое обновление целиком — refresh() запросом `[message]: get pinned`.
 * ***************************************************************************
 */
export class PinnedPanel {

    /** Экземпляр формы сообщений. */
    form: Messages;

    /** Корневой элемент панели (узел шаблона формы). */
    element: HTMLElement;

    /** Превью свежайшего закрепа. */
    preview: HTMLElement;

    /** Счётчик закреплённых. */
    counter: HTMLElement;

    /** Закреплённые сообщения (свежие закрепы первыми). */
    items: MessageRecord[];

    /** Таймер отложенного обновления (события закрепления приходят пачками). */
    refreshTimer: ReturnType<typeof setTimeout> | null;

    /**
     * ***************************************************************************
     * component
     * @param form - Экземпляр формы сообщений.
     * ***************************************************************************
     */
    constructor(form: Messages) {

        // Записываем форму
        this.form = form;

        // Узлы панели: invariant — разметка панели входит в _template() формы
        // сообщений, при её отсутствии падение поймает catch инициализации
        this.element = form.tpl!.querySelector<HTMLElement>(":scope >[data-pinned-panel]")!;
        this.preview = this.element.querySelector<HTMLElement>("[data-pinned-preview]")!;
        this.counter = this.element.querySelector<HTMLElement>("[data-pinned-counter]")!;

        // Локальное состояние панели
        this.items = [];
        this.refreshTimer = null;

        // Тап по панели — список закреплённых сообщений
        this.element.addEventListener("click", () => {
            new PinnedListDialog({ form: this.form });
        });

        // Удалённое сообщение убирается и из панели (закрепы удаляемых
        // сообщений снимает сервер — здесь чистится локальный список)
        const unsubscribe = this.form.store.on("item::removed", (data) => {
            if (!isMessageRecord(data)) return;
            this.applyUnpinned(data.id);
        });
        this.form.storeUnsubs.push(unsubscribe);

        // Первое заполнение панели
        this.refresh();

    }

    /**
     * ***************************************************************************
     * Отложенное обновление списка закреплённых из запроса.
     * @returns void
     * ***************************************************************************
     */
    refresh(): void {

        // Обновления схлопываются: подряд приходят собственный закреп и
        // событие ленты — список читаем один раз
        if (this.refreshTimer !== null) clearTimeout(this.refreshTimer);
        this.refreshTimer = setTimeout(() => {
            this.refreshTimer = null;
            void this._load();
        }, 300);

    }

    /**
     * ***************************************************************************
     * Локальное добавление/обновление закрепа в списке панели.
     * @param record - Запись закреплённого сообщения.
     * @returns void
     * ***************************************************************************
     */
    applyPinned(record: MessageRecord): void {

        // Свежий закреп — первым; повторное событие не плодит дубли
        this.items = [record, ...this.items.filter((item) => item.id !== record.id)];
        this._render();

    }

    /**
     * ***************************************************************************
     * Локальное удаление закрепа из списка панели.
     * @param messageId - Id сообщения.
     * @returns void
     * ***************************************************************************
     */
    applyUnpinned(messageId: string): void {

        const before = this.items.length;
        this.items = this.items.filter((item) => item.id !== messageId);
        if (this.items.length !== before) this._render();

    }

    /**
     * ***************************************************************************
     * Освобождение ресурсов панели (вызывается при закрытии формы).
     * Отписки стора гасит форма через storeUnsubs.
     * @returns void
     * ***************************************************************************
     */
    destroy(): void {

        // Гасим отложенное обновление: форма закрыта, ответ не нужен
        if (this.refreshTimer !== null) {
            clearTimeout(this.refreshTimer);
            this.refreshTimer = null;
        }

    }

    /**
     * ***************************************************************************
     * Загрузка списка закреплённых у сервера (свежие закрепы первыми).
     * @returns Promise без значения.
     * ***************************************************************************
     */
    async _load(): Promise<void> {

        try {

            // Читаем закреплённые сообщения канала
            const response = await getPinnedRequest({ channel_id: this.form.channelId });
            this.items = response.data.messages;
            this._render();

        } catch (error) {

            // Фоновое обновление: ошибка пишется в лог, панель показывает
            // прежнее состояние (тост здесь мешал бы чату)
            Logger.error("[app][messages][pinned-panel]:", error);

        }

    }

    /**
     * ***************************************************************************
     * Перерисовка панели по локальному списку.
     * @returns void
     * ***************************************************************************
     */
    _render(): void {

        try {

            // Пустое состояние — панель скрыта
            const latest = this.items[0];
            if (!latest) {
                this._setVisible(false);
                return;
            }

            // Превью свежайшего закрепа: текст либо подпись типа вложения
            this.preview.textContent = "";
            attachmentStrip(latest, { text: this.preview }, { localeScope: "reply_footer" });
            if (!this.preview.textContent) {
                this.preview.textContent = t("forms.messages.components.pinned_panel.attachment");
            }

            // Счётчик закреплённых
            this.counter.textContent = t("forms.messages.components.pinned_panel.count", { count: this.items.length });

            this._setVisible(true);

        } catch (error) {
            Logger.error("[app][messages][pinned-panel]:", error);
        }

    }

    /**
     * ***************************************************************************
     * Показ/скрытие панели.
     *
     * Панель переключается парой hidden/flex из JS (hidden в паре с
     * display-утилитами не работает), а высота панели компенсируется
     * отступом контента — список не уезжает под панель.
     * @param visible - Показать панель.
     * @returns void
     * ***************************************************************************
     */
    _setVisible(visible: boolean): void {

        if (visible) {
            if (this.element.classList.contains("hidden")) this.element.classList.replace("hidden", "flex");
        } else {
            if (this.element.classList.contains("flex")) this.element.classList.replace("flex", "hidden");
        }

        // Шапку контенту компенсирует --form-header-height; панель добавляет
        // к нему собственную высоту (сбрасывается — когда панель скрыта).
        // Видимые сообщения удерживает якорь — список не дёргается при
        // появлении/исчезновении панели
        const content = this.form.content;
        if (!content) return;
        const scrollManager = this.form.listScrollManager;
        scrollManager?.saveAnchor();
        content.style.paddingTop = visible
            ? `calc(var(--form-header-height) + ${this.element.offsetHeight}px)`
            : "";
        scrollManager?.update();
        scrollManager?.restoreAnchor();

    }

}
