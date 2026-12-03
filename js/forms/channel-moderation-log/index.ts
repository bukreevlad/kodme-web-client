// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { Store } from "../../utils/store.js";
import { Icons } from "../../utils/icons.js";

// Импортируем functions
import { getLog } from "./functions/get_log.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";
import { EmptyState } from "../../components/empty_state.js";
import { Skeleton } from "../../components/skeleton.js";

// Импортируем events
import { subscribeStoreEvents } from "./events/store/store_events.js";

// Импортируем handlers
import { onLogScrollHandler } from "./handlers/on_log_scroll.js";

// Импортируем типы
import type { ModerationLogEntry } from "./types.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы журнала модерации.
 */
export interface ChannelModerationLogOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/**
 * Данные формы журнала модерации.
 */
export interface ChannelModerationLogData {

    /** Id канала. */
    channelId: string;

    /** Имя сущности для заголовка (опционально). */
    name?: string | undefined;

    /** Настройки формы. */
    options?: ChannelModerationLogOptions;

}

/** Form. */
export class ChannelModerationLog {

    // Настройки формы
    options: ChannelModerationLogOptions;

    // Переменные формы
    channelId: string;
    name: string | undefined;

    // Каркас: шаблон, модалка, элементы и instance скролла
    tpl: HTMLElement | null;
    modal: Overlay | null;
    content: HTMLElement | null;
    list: HTMLElement | null;
    empty: HTMLElement | null;
    skeleton: HTMLElement | null;
    loader: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;
    _offScrollLog: (() => void) | null;

    // Состояние пагинации журнала (см. functions/get_log.ts)
    isFirstLoaded: boolean;
    isLoadingFirst: boolean;
    isLoadingNext: boolean;
    nextCursor: string | null;
    lastErrorToastAt: number;

    // Хранилище записей журнала
    store: Store<ModerationLogEntry>;

    /**
     * ***************************************************************************
     * Форма журнала модерации канала.
     * @param data - Данные.
     * @param data.channelId - Id канала.
     * @param data.name - Имя сущности для заголовка.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data: ChannelModerationLogData) {

        // Если не передан channelId
        if (!data?.channelId) throw new Error("Не передан: channelId");

        // Точка монтирования — контент открытого профиля канала
        let insertInto = FormsRegistry.get(`channel-profile:${data.channelId}`)?.content ?? null;

        // Устанавливаем настройки
        this.options = {
            insertInto,
            ...data?.options
        }

        // Переменные формы
        this.channelId = data.channelId;
        this.name = data.name;

        // Переменные формы
        this.tpl = null;
        this.modal = null;
        this.content = null;
        this.list = null;
        this.empty = null; // блок пустого состояния
        this.skeleton = null; // скелетон первой загрузки
        this.loader = null; // нижний лоадер догрузки страниц
        this.osListScrollInstance = null; // overlayScroll instance
        this._offScrollLog = null; // отписка от скролла списка

        // Состояние пагинации журнала (см. functions/get_log.ts)
        this.isFirstLoaded = false; // первая страница загружена
        this.isLoadingFirst = false; // первая страница грузится
        this.isLoadingNext = false; // грузится следующая страница (вниз)
        this.nextCursor = null; // курсор следующей страницы (null — журнал закончился)
        this.lastErrorToastAt = 0; // время последнего тоста ошибки (троттлинг)

        // Хранилище записей журнала
        this.store = new Store<ModerationLogEntry>();

        // Получаем instance
        let instance = FormsRegistry.getOwner<ChannelModerationLog>(`channel-moderation-log:${data.channelId}`);
        if (instance) return instance;

        // Инициализация
        this._init();

    }

    /**
     * ***************************************************************************
     * Инициализация.
     * ***************************************************************************
     */
    async _init(): Promise<void> {

        // Подписываемся на события Store.
        subscribeStoreEvents(this);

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

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: `channel-moderation-log:${this.channelId}`,
                placement: "stack",
                parent: FormsRegistry.getByContent(this.options.insertInto ?? null)?.id ?? null,
                url: `?channel-moderation-log=${this.channelId}`,
                insertInto: this.options.insertInto,
                closeOnEsc: true,
                closeOnOverlay: false,
                onBeforeOpen: async () => await this._onBeforeOpen(),
                onOpen: () => this._onOpen(),
                onBeforeClose: () => this._onBeforeClose(),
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

            // Закрыть
            let close = this.tpl.querySelector(":scope >.header [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

            // =========================

            // При скролле списка: троттлинг, проверка нижнего края и защита от
            // параллельных запросов — внутри хендлера
            this._offScrollLog = onLogScrollHandler(this, this.osListScrollInstance);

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

            // Имя сущности в заголовке (если передано при открытии)
            const titleName = this.tpl.querySelector<HTMLElement>(":scope >.header [data-title-name]");
            if (this.name && titleName) {
                titleName.textContent = this.name;
                titleName.classList.remove("hidden");
            }

            // Устанавливаем список
            const content = this.tpl.querySelector<HTMLElement>(":scope >.content");
            this.content = content;
            this.list = this.tpl.querySelector(":scope >.content [data-list]");
            this.loader = this.tpl.querySelector(":scope >.content [data-loader]");
            this.skeleton = this.tpl.querySelector(":scope >.content [data-skeleton]");

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Блок пустого состояния списка
            this.empty = this.tpl.querySelector(":scope >.content [data-empty]");

            // Получаем первую страницу журнала
            await getLog(this);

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

        this._handlers();

    }

    /**
     * ***************************************************************************
     * Действия при закрытии формы.
     * ***************************************************************************
     */
    _onBeforeClose(): void {

        // Снимаем подписку на скролл (внутри — отписка и cancel троттлинга)
        this._offScrollLog?.();
        this._offScrollLog = null;

    }

    /**
     * ***************************************************************************
     * Шаблон формы.
     * ***************************************************************************
     */
    _template(): HTMLElement {

        const tpl = new DOMParser().parseFromString(`

            <div class="cdm-form channel-moderation-log flex flex-col ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    <div class="flex flex-row gap-2 items-center min-w-0">
                        ${Buttons.create({
            intent: "transparent",
            shape: "circle",
            attributes: ["action-close"],
            icon: "ArrowLeft"
        })}
                        <span data-title class="flex flex-col justify-center min-w-0">
                            <span class="font-semibold text-lg leading-tight">${t("forms.channel_moderation_log.title")}</span>
                            <span data-title-name class="text-sm text-secondary truncate hidden"></span>
                        </span>
                    </div>
                </div>
                 <div class="content w-full h-full flex flex-col gap-0 w-full max-w-[var(--form-max-content-width)] m-auto ${CDM_FORM_CONTENT_CLASSES()}">
                    <div data-list class="flex flex-col gap-2 p-2 w-full"></div>

                    <div data-loader class="hidden flex-row gap-2 items-center justify-center p-3 text-secondary">
                        ${Icons.icon("loader-2", { classes: ["animate-spin"], settings: { size: 20 } })?.outerHTML ?? ""}
                    </div>

                    <div data-skeleton class="flex flex-col gap-2 p-2 w-full">
                        ${new Skeleton({ shape: "lines", lines: 3, classes: ["p-3"] }).html}
                    </div>

                    ${EmptyState.create({
            title: t("forms.channel_moderation_log.empty.title"),
            description: t("forms.channel_moderation_log.empty.desc"),
            icon: "history",
            compact: true,
            attributes: ["data-empty"],
            classes: ["hidden", "flex-1"]
        })}
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form");

        // Своя разметка всегда содержит «.cdm-form» — без элемента форму не открыть
        if (!tpl) throw new Error("Не найден шаблон: .cdm-form");

        return tpl;

    }

}
