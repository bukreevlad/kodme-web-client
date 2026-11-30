// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { Store } from "../../utils/store.js";

// Импортируем core
import { ScrollManager } from "../../core/managers/scroll_manager.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";
import { EmptyState } from "../../components/empty_state.js";

// Импортируем functions
import { getVideoPlaylistItems } from "./functions/get_playlist_items.js";

// Импортируем events
import { subscribeStoreEvents } from "./events/store_events.js";

// Импортируем типы
import { createPaginationState } from "../video/types.js";
import type { TabPaginationState } from "../video/types.js";
import type { VideoPlaylist } from "../video/types.js";
import type { VideoPlaylistItemRow } from "./types.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы содержимого плейлиста.
 */
export interface VideoPlaylistDetailOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/**
 * Данные конструктора формы.
 */
export interface VideoPlaylistDetailData {

    /** Id плейлиста. */
    playlistId: string;

    /** Meta плейлиста (карточка списка передаёт свои данные — без повторного запроса). */
    playlist?: VideoPlaylist | null;

    /** Настройки формы. */
    options?: VideoPlaylistDetailOptions;

}

/** Form. */
export class VideoPlaylistDetail {


    // Переменные формы
    playlistId: string;
    playlist: VideoPlaylist | null;
    options: VideoPlaylistDetailOptions;

    // Каркас: шаблон, модалка, контент и instance скролла
    tpl: HTMLElement | null;
    modal: Overlay | null;
    content: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;
    scrollManager: ScrollManager | null;

    // Список содержимого: узлы и состояние
    list: HTMLElement | null;
    empty: HTMLElement | null;
    loadMore: HTMLElement | null;
    itemsState: TabPaginationState;
    errorToastAt: number;

    // Идёт ли сейчас пересортировка (защита от гонки параллельных кликов)
    isReordering: boolean;

    // Хранилище строк содержимого
    store: Store<VideoPlaylistItemRow>;

    /**
     * ***************************************************************************
     * Форма содержимого плейлиста: список видео в позиционном порядке,
     * перемещение строк и удаление из плейлиста.
     * @param data - Данные.
     * @param data.playlistId - Id плейлиста.
     * @param data.playlist - Meta плейлиста.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data: VideoPlaylistDetailData) {

        // Если не передан playlistId
        if (!data?.playlistId) throw new Error("Не передан: playlistId");

        // Поиск открытой формы раздела «Видео»: деталь открывается
        // поверх неё (stack)
        const insertInto: HTMLElement | null = FormsRegistry.get("video")?.content
            || document.querySelector(".cdm-form.home .left");

        // Устанавливаем настройки
        this.options = {
            insertInto,
            ...data?.options
        };

        // Переменные формы
        this.playlistId = data.playlistId;
        this.playlist = data.playlist ?? null;
        this.tpl = null;
        this.modal = null;
        this.content = null;
        this.osListScrollInstance = null;
        this.scrollManager = null;
        this.list = null;
        this.empty = null;
        this.loadMore = null;
        this.itemsState = createPaginationState();
        this.errorToastAt = 0;
        this.isReordering = false;
        this.store = new Store<VideoPlaylistItemRow>();

        // Проверяем, существует ли уже экземпляр
        const opened = FormsRegistry.getOwner<VideoPlaylistDetail>(`video-playlist-detail:${data.playlistId}`);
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

        // Подписываемся на события стора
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

            // Без шаблона открывать форму не из чего
            if (!this.tpl) return;

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: `video-playlist-detail:${this.playlistId}`,
                placement: "stack",
                url: `?video-playlist-detail=${this.playlistId}`,
                insertInto: this.options.insertInto,
                closeOnEsc: false,
                closeOnOverlay: false,
                onBeforeOpen: async () => await this._onBeforeOpen(),
                onOpen: () => this._onOpen(),
                onBeforeClose: () => this._onBeforeClose(),
                openAnimationClass: null,
                closeAnimationClass: null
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
            const close = this.tpl.querySelector(":scope >.header [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

            // Показать ещё (остаток страницы)
            const loadMore = this.tpl.querySelector(":scope >.content [action-load-more]");
            loadMore?.addEventListener("click", () => {
                void getVideoPlaylistItems(this, { direction: "prev" });
            });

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
            this.content = this.tpl.querySelector(":scope >.content");
            this.list = this.tpl.querySelector(":scope >.content [data-list]");
            this.empty = this.tpl.querySelector(":scope >.content [data-empty]");
            this.loadMore = this.tpl.querySelector(":scope >.content [action-load-more]");

            // Инициализируем скролл (скролл-контейнер входит в шаблон)
            const content = this.content;
            if (content) {
                this.osListScrollInstance = OverlayScrollbars(content, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Менеджер якоря скролла: пересортировка меняет порядок узлов
            if (this.osListScrollInstance) {
                this.scrollManager = new ScrollManager(this.osListScrollInstance);
            }

            // Заголовок — meta с карточки (без повторного запроса)
            const title = this.tpl.querySelector<HTMLElement>(":scope >.header [data-title]");
            if (title && this.playlist) title.textContent = this.playlist.name;

            // Первичная загрузка содержимого
            await getVideoPlaylistItems(this);

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Форма открылась.
     * ***************************************************************************
     */
    _onOpen(): void {

        this._handlers();

    }

    /**
     * ***************************************************************************
     * Действия при закрытии формы.
     * ***************************************************************************
     */
    _onBeforeClose(): void {

        // Очищаем хранилище
        this.store?.removeAll();

    }

    /**
     * ***************************************************************************
     * Шаблон формы.
     * ***************************************************************************
     */
    _template(): HTMLElement | null {

        // invariant: корневой .cdm-form входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        return new DOMParser().parseFromString(`

            <div class="cdm-form video-playlist-detail flex flex-col gap-0 ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    <div class="flex flex-row gap-2 items-center min-w-0">
                        ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "ArrowLeft" })}
                        <span data-title class="flex flex-row gap-2 items-center font-semibold text-lg truncate"></span>
                    </div>
                </div>
                 <div class="content w-full h-full flex flex-col gap-2 ${CDM_FORM_CONTENT_CLASSES()}">
                    <div data-list class="grid grid-cols-1 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 p-2 w-full"></div>

                    ${EmptyState.create({
                        title: t("forms.video_playlist_detail.empty.title"),
                        description: t("forms.video_playlist_detail.empty.desc"),
                        icon: "video",
                        compact: true,
                        attributes: ["data-empty"],
                        classes: ["hidden"]
                    }).html}

                    ${Buttons.transparent({
                        text: t("forms.video_playlist_detail.load_more"),
                        icon: "chevron-down",
                        attributes: ["action-load-more"],
                        classes: ["w-full", "m-2", "hidden"]
                    })}
                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form")!;

    }

}