// Импортируем сторонние пакеты
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_MODAL_CLASSES, CDM_MODAL_CONTENT_CLASSES, CDM_MODAL_HEADER_CLASSES } from "../../../../../config/constants.js";

// Импортируем utils
import { Logger } from "../../../../../utils/logs/logger.js";

// Импортируем components
import { Overlay } from "../../../../../components/overlay/index.js";
import { Buttons } from "../../../../../components/buttons.js";

// Импортируем components (вложенные)
import { createPinnedListItem } from "./list_item.js";

// Импортируем handlers
import { loadPinnedListHandler } from "./handlers/load.js";

// Импортируем forms (только типы)
import type { Messages } from "../../../index.js";

// Импортируем типы
import type { MessageRecord } from "../../../types.js";
import { t } from "../../../../../utils/i18n/index.js";

/**
 * Данные формы списка закреплённых сообщений.
 */
export interface PinnedListDialogData {

    /** Форма сообщений — владелец списка. */
    form: Messages;

}

/**
 * ***************************************************************************
 * PinnedListDialog - список закреплённых сообщений чата: элементы от свежих
 * к старым, тап по элементу — переход к сообщению, кнопка открепления.
 * ***************************************************************************
 */
export class PinnedListDialog {

    /** Форма сообщений — владелец списка. */
    form: Messages;

    /** Настройки формы. */
    options: { insertInto: HTMLElement | null };

    /** Шаблон формы. */
    tpl: HTMLElement | null = null;

    /** Модальное окно формы. */
    modal: Overlay | null = null;

    /** Контейнер контента (прокрутка списка). */
    content: HTMLElement | null = null;

    /** Список закреплённых сообщений. */
    list: HTMLElement | null = null;

    /** Пустое состояние списка. */
    empty: HTMLElement | null = null;

    /** Экземпляр OverlayScrollbars. */
    osListScrollInstance: OverlayScrollbars | null = null;

    /**
     * ***************************************************************************
     * Форма.
     * @param data - Данные (форма сообщений).
     * ***************************************************************************
     */
    constructor(data: PinnedListDialogData) {

        // Записываем данные
        this.form = data.form;

        // Куда вставить форму: поверх контента открытого чата
        this.options = {
            insertInto: this.form.modal?.content ?? null
        };

        // Проверяем, существует ли уже экземпляр: ключ привязан к каналу —
        // у каждого чата свой список закреплённых
        const opened = FormsRegistry.getOwner<PinnedListDialog>(`messages-components-dialogs-pinned-list:${data.form.channelId}`);
        if (opened) return opened;

        // Инициализация
        this._init();

    }

    /**
     * ***************************************************************************
     * Инициализация.
     * ***************************************************************************
     */
    async _init(): Promise<void> {

        // Открытие
        await this._open();

    }

    /**
     * ***************************************************************************
     * Открытие.
     * ***************************************************************************
     */
    async _open(): Promise<void> {

        try {

            // Шаблон формы
            this.tpl = this._template();

            if (!this.tpl) return;

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "modal",
                owner: this,
                id: `messages-components-dialogs-pinned-list:${this.form.channelId}`,
                insertInto: this.options.insertInto,
                closeOnEsc: true,
                closeOnOverlay: true,
                onBeforeOpen: async () => await this._onBeforeOpen(),
                onOpen: async () => await this._onOpen(),
                onBeforeClose: () => this._onBeforeClose()
            });

            // Открываем форму
            this.modal.open();

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Обработчики.
     * ***************************************************************************
     */
    _handlers(): void {

        try {

            // Обработчики вешаются на узлы шаблона — без него нечего слушать
            if (!this.tpl) return;

            // Закрыть из шапки
            let headerClose = this.tpl.querySelector(":scope >.header [action-close]");
            headerClose?.addEventListener("click", () => this.modal?.close());

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Настройка формы.
     * ***************************************************************************
     */
    async _onBeforeOpen(): Promise<void> {

        try {

            // Элементы заполняются из шаблона — без него нечего настраивать
            if (!this.tpl) return;

            // Устанавливаем элементы
            this.content = this.tpl.querySelector<HTMLElement>(":scope >.content");
            this.list = this.tpl.querySelector(":scope >.content [data-pinned-list]");
            this.empty = this.tpl.querySelector(":scope >.content [data-empty]");

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            const content = this.content;
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Форма открылась.
     * ***************************************************************************
     */
    async _onOpen(): Promise<void> {

        // Устанавливаем обработчики
        this._handlers();

        // Загружаем закреплённые сообщения
        await loadPinnedListHandler(this);

    }

    /**
     * ***************************************************************************
     * Обновление списка закреплённых.
     * @param items - Закреплённые сообщения (свежие закрепы первыми).
     * @returns void
     * ***************************************************************************
     */
    update(items: MessageRecord[]): void {

        // Список обязателен к моменту отрисовки — без него нечего заполнять
        if (!this.list || !this.empty) return;

        // Очищаем список и рисуем строки
        this.list.innerHTML = "";
        items.forEach((item) => this.list?.append(createPinnedListItem(this, item)));

        // Пустое состояние (скрыто по умолчанию — переключается классом hidden)
        this.empty.classList.toggle("hidden", items.length > 0);

    }

    /**
     * ***************************************************************************
     * Действия при закрытии формы.
     * ***************************************************************************
     */
    _onBeforeClose(): void {


    }

    /**
     * ***************************************************************************
     * Шаблон формы.
     * ***************************************************************************
     */
    _template(): HTMLElement | null {

        // invariant: корневой .cdm-modal входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        return new DOMParser().parseFromString(`

            <div class="cdm-modal pinned-list flex flex-col p-0 gap-0 ${CDM_MODAL_CLASSES()}">
                 <div class="${CDM_MODAL_HEADER_CLASSES()}">
                    <span class="flex flex-row gap-2 items-center font-semibold text-lg">${t("forms.messages.components.pinned_list.title")}</span>
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "x" })}
                </div>
                 <div class="${CDM_MODAL_CONTENT_CLASSES()}">
                    <div data-pinned-list class="flex flex-col gap-1"></div>
                    <div data-empty class="hidden py-6 text-center text-secondary text-sm">${t("forms.messages.components.pinned_list.empty")}</div>
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-modal");

    }

}
