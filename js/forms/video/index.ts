// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES } from "../../config/constants.js";
import { isVideoTabEnabled, isVideosButtonVisible } from "../../config/modules.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { Store } from "../../utils/store.js";

// Импортируем core
import { ScrollManager } from "../../core/managers/scroll_manager.js";
import { Tabs } from "../../components/tabs.js";

// Импортируем functions
import { tabsMarkup, panesMarkup } from "./functions/template_markup.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";
import type { Avatars } from "../../components/avatars.js";

// Импортируем functions
import { loadAuthorProfile } from "./functions/load_author_profile.js";

// Импортируем events
import { subscribeStoreEvents } from "./events/store/store_events.js";
import { subscribeTabStores } from "./events/store/tab_items.js";
import { subscribeSocketEvents } from "./events/socket/socket_events.js";

// Импортируем handlers
import { menuHandler } from "./handlers/menu.js";
import { createCastHandler } from "./handlers/create_cast.js";
import { onCastsScrollHandler } from "./handlers/on_casts_scroll.js";
import { onPlaylistsScrollHandler, onTorrentsScrollHandler, onVideosScrollHandler } from "./handlers/on_tab_scroll.js";
import { onTabSwitchHandler } from "./handlers/on_tab_switch.js";

// Импортируем forms
import { VideoCreate } from "../video-create/index.js";
import { TorrentAdd } from "../torrent-add/index.js";
import { VideoPlaylistCreate } from "../video-playlist-create/index.js";

// Импортируем config формы
import { VIDEO_TABS, VIDEO_TAB_IDS } from "./config/tabs.js";

// Импортируем типы
import { createPaginationState } from "./types.js";
import type { VideoTabId } from "./config/tabs.js";
import type { BroadcastCast, TabPaginationState, TorrentItem, VideoItem, VideoPlaylist } from "./types.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы «Видео».
 */
export interface VideoOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/**
 * Данные конструктора формы.
 */
export interface VideoData {

    /** Callback: вместо открытия воспроизведения вызывается с записью списка. */
    callback?: ((data: BroadcastCast) => void) | null;

    /** Режим страницы автора: id владельца контента (без него — раздел «Видео»). */
    ownerId?: string | null;

    /** Имя автора с карточки (fallback до загрузки профиля). */
    displayName?: string | null | undefined;

    /** Настройки формы. */
    options?: VideoOptions;

}

/** Form. */
export class Video {


    /**
     * ***************************************************************************
     * Форма «Видео»: вкладки «Трансляции / Видео / Плейлисты».
     * @param data - Данные.
     * @param data.callback - Callback.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data?: VideoData) {

        // Устанавливаем настройки
        this.options = {
            insertInto: document.querySelector<HTMLElement>(".cdm-form.home .middle >.form-container"),
            ...data?.options
        }

        // Каркас формы
        this.tpl = null;
        this.modal = null;
        this.content = null;

        // Вкладки: компонент, активная вкладка, панели
        this.tabs = null;
        this.activeTab = "casts";
        this.panes = {};

        // ---------- Вкладка «Трансляции» (существующий список) ----------
        this.list = null;
        this.empty = null;
        this.osListScrollInstance = null;
        this.listScrollManager = null;
        this._offScrollCasts = null;

        // Состояние пагинации списка трансляций (см. functions/get_casts.ts)
        this.isFirstLoaded = false;
        this.isLoadingFirst = false;
        this.isLoadingPrev = false;
        this.isLoadingNext = false;
        this.hasMorePrev = true;
        this.hasMoreNext = true;

        // Хранилище списка трансляций
        this.store = new Store<BroadcastCast>();

        // Очистки hover-превью по id записи (см. functions/hover_preview.ts)
        this.hoverPreviews = new Map();

        // ---------- Вкладка «Видео» ----------
        this.videoList = null;
        this.videoEmpty = null;
        this.osVideoInstance = null;
        this.videoScrollManager = null;
        this._offScrollVideos = null;
        this.videosState = createPaginationState();
        this.videoErrorToastAt = 0;
        this.videoStore = new Store<VideoItem>();

        // ---------- Вкладка «Плейлисты» ----------
        this.playlistList = null;
        this.playlistEmpty = null;
        this.osPlaylistInstance = null;
        this.playlistScrollManager = null;
        this._offScrollPlaylists = null;
        this.playlistsState = createPaginationState();
        this.playlistErrorToastAt = 0;
        this.playlistStore = new Store<VideoPlaylist>();

        // ---------- Вкладка «Торренты» ----------
        this.torrentList = null;
        this.torrentEmpty = null;
        this.osTorrentsInstance = null;
        this.torrentScrollManager = null;
        this._offScrollTorrents = null;
        this.torrentsState = createPaginationState();
        this.torrentErrorToastAt = 0;
        this.torrentStore = new Store<TorrentItem>();

        // Время последнего тоста ошибки списка трансляций
        this.lastErrorToastAt = 0;

        // Переменные формы
        this.callback = data?.callback || null;

        // Режим страницы автора: свой id/workspace у каждой страницы,
        // основной раздел остаётся под ключом "video"
        this.ownerId = data?.ownerId ?? null;
        this.displayName = data?.displayName ?? null;
        this.authorAvatar = null;

        // Проверяем, существует ли уже экземпляр (страницы авторов
        // не схлопываются с разделом и друг с другом)
        const registryId = this.ownerId ? `video:${this.ownerId}` : "video";
        const opened = FormsRegistry.getOwner<Video>(registryId);
        if (opened) return opened;

        // Инициализация
        this._init();

    }

    // Настройки формы
    options: VideoOptions;

    // Каркас: шаблон, модалка, контент
    tpl: HTMLElement | null = null;
    modal: Overlay | null = null;
    content: HTMLElement | null = null;

    // Вкладки: компонент, активная вкладка, панели по id
    tabs: Tabs | null;
    activeTab: VideoTabId;
    panes: Partial<Record<VideoTabId, HTMLElement | null>>;

    // Список трансляций: узлы, скролл, отписка
    list: HTMLElement | null;
    empty: HTMLElement | null;
    osListScrollInstance: OverlayScrollbars | null;
    listScrollManager: ScrollManager | null;
    _offScrollCasts: (() => void) | null;

    // Состояние пагинации списка трансляций
    isFirstLoaded: boolean;
    isLoadingFirst: boolean;
    isLoadingPrev: boolean;
    isLoadingNext: boolean;
    hasMorePrev: boolean;
    hasMoreNext: boolean;
    lastErrorToastAt: number;

    // Хранилище списка трансляций
    store: Store<BroadcastCast>;

    // Очистки активных hover-превью: id записи → функция остановки плеера
    hoverPreviews: Map<string, () => void>;

    // Список видео: узлы, скролл, отписка, состояние, стор
    videoList: HTMLElement | null;
    videoEmpty: HTMLElement | null;
    osVideoInstance: OverlayScrollbars | null;
    videoScrollManager: ScrollManager | null;
    _offScrollVideos: (() => void) | null;
    videosState: TabPaginationState;
    videoErrorToastAt: number;
    videoStore: Store<VideoItem>;

    // Список плейлистов: узлы, скролл, отписка, состояние, стор
    playlistList: HTMLElement | null;
    playlistEmpty: HTMLElement | null;
    osPlaylistInstance: OverlayScrollbars | null;
    playlistScrollManager: ScrollManager | null;
    _offScrollPlaylists: (() => void) | null;
    playlistsState: TabPaginationState;
    playlistErrorToastAt: number;

    playlistStore: Store<VideoPlaylist>;

    // Список торрентов: узлы, скролл, отписка, состояние, стор
    torrentList: HTMLElement | null;
    torrentEmpty: HTMLElement | null;
    osTorrentsInstance: OverlayScrollbars | null;
    torrentScrollManager: ScrollManager | null;
    _offScrollTorrents: (() => void) | null;
    torrentsState: TabPaginationState;
    torrentErrorToastAt: number;
    torrentStore: Store<TorrentItem>;

    // Callback: вместо открытия воспроизведения вызывается с записью списка
    callback: ((data: BroadcastCast) => void) | null;

    // Режим страницы автора: null — обычный раздел «Видео»
    ownerId: string | null;
    displayName: string | null;

    // Аватар автора в шапке (создаётся после загрузки профиля)
    authorAvatar: Avatars | null;

    /**
     * ***************************************************************************
     * Инициализация.
     * ***************************************************************************
     */
    async _init(): Promise<void> {

        // Подписываемся на события сторов (трансляции и вкладки)
        subscribeStoreEvents(this);
        subscribeTabStores(this);

        // Подписываемся на события сокета (обновления карточек торрентов)
        subscribeSocketEvents();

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

            // Выключенный модуль — форма не открывается ниоткуда (включая deep-link)
            if (!isVideosButtonVisible()) {
                Logger.warn("[app][video]: раздел «Видео» недоступен, форма не открыта");
                return;
            }

            // Шаблон формы
            this.tpl = this._template();

            // Без шаблона открывать форму не из чего
            if (!this.tpl) return;

            // Форма: id/workspace зависят от режима (раздел или страница автора)
            const registryId = this.ownerId ? `video:${this.ownerId}` : "video";
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: registryId,
                placement: "workspace",
                workspace: registryId,
                url: this.ownerId ? `?video-author=${this.ownerId}` : `?video`,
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
            let close = this.tpl.querySelector(":scope >.header [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

            // Контекстное меню
            let menu = this.tpl.querySelector(":scope >.header [action-menu]");
            menu?.addEventListener("click", (event) => menuHandler(event, this));

            // Кнопка «Создать трансляцию» в пустом состоянии
            let create = this.tpl.querySelector(":scope >.content [action-create-cast]");
            create?.addEventListener("click", () => createCastHandler(this));

            // Добавление торрента в пустом состоянии вкладки «Торренты»
            let addTorrent = this.tpl.querySelector(":scope >.content [action-add-torrent]");
            addTorrent?.addEventListener("click", () => new TorrentAdd());

            // Кнопка «Загрузить видео» в пустом состоянии вкладки «Видео»
            let uploadVideo = this.tpl.querySelector(":scope >.content [action-upload-video]");
            uploadVideo?.addEventListener("click", () => new VideoCreate());

            // Кнопка «Создать плейлист» в пустом состоянии вкладки «Плейлисты»
            let createPlaylist = this.tpl.querySelector(":scope >.content [action-create-playlist]");
            createPlaylist?.addEventListener("click", () => new VideoPlaylistCreate());

            // Переключение вкладок: Tabs сам переключает панели, здесь —
            // запоминание активной вкладки и ленивая первая загрузка
            const links = this.tpl.querySelector<HTMLElement>(":scope >[data-tabs] >[data-tabs-list]");
            links?.addEventListener("click", (event) => {

                const target = event.target instanceof HTMLElement
                    ? event.target.closest<HTMLElement>(".item[data-target]")
                    : null;
                const id = target?.getAttribute("data-target");

                if (id && VIDEO_TAB_IDS.includes(id as VideoTabId)) {
                    void onTabSwitchHandler(this, id as VideoTabId);
                }

            });

            // =========================

            // При скролле панелей: троттлинг, проверка краёв и защита от
            // параллельных запросов — внутри обработчиков
            this._offScrollCasts = onCastsScrollHandler(this, this.osListScrollInstance);
            this._offScrollVideos = onVideosScrollHandler(this, this.osVideoInstance);
            this._offScrollPlaylists = onPlaylistsScrollHandler(this, this.osPlaylistInstance);
            this._offScrollTorrents = onTorrentsScrollHandler(this, this.osTorrentsInstance);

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

            // Панели вкладок: узел каждой вкладки хранится по её id
            const panesRoot = this.tpl.querySelector<HTMLElement>(":scope >.content .cdm-tabs-content");
            for (const id of VIDEO_TAB_IDS) {
                this.panes[id] = panesRoot?.querySelector<HTMLElement>(`:scope >[data-target="${id}"]`) ?? null;
            }

            // Списки и пустые состояния — скоупом по своей панели (у каждой
            // панели свои data-list/data-empty)
            const castsPane = this.panes.casts;
            const videosPane = this.panes.videos;
            const playlistsPane = this.panes.playlists;
            const torrentsPane = this.panes.torrents;

            this.list = castsPane?.querySelector<HTMLElement>(":scope [data-list]") ?? null;
            this.empty = castsPane?.querySelector<HTMLElement>(":scope [data-empty]") ?? null;
            this.videoList = videosPane?.querySelector<HTMLElement>(":scope [data-list]") ?? null;
            this.videoEmpty = videosPane?.querySelector<HTMLElement>(":scope [data-empty]") ?? null;
            this.playlistList = playlistsPane?.querySelector<HTMLElement>(":scope [data-list]") ?? null;
            this.playlistEmpty = playlistsPane?.querySelector<HTMLElement>(":scope [data-empty]") ?? null;
            this.torrentList = torrentsPane?.querySelector<HTMLElement>(":scope [data-list]") ?? null;
            this.torrentEmpty = torrentsPane?.querySelector<HTMLElement>(":scope [data-empty]") ?? null;

            // Скролл-инстансы панелей: каждая панель скроллится сама
            if (castsPane) {
                this.osListScrollInstance = OverlayScrollbars(castsPane, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }
            if (videosPane) {
                this.osVideoInstance = OverlayScrollbars(videosPane, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }
            if (playlistsPane) {
                this.osPlaylistInstance = OverlayScrollbars(playlistsPane, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }
            if (torrentsPane) {
                this.osTorrentsInstance = OverlayScrollbars(torrentsPane, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Менеджеры якоря скролла: вставка пачки в начало списка
            // сдвигала бы видимую часть вниз (см. functions/get_*.ts)
            if (this.osListScrollInstance) {
                this.listScrollManager = new ScrollManager(this.osListScrollInstance);
            }
            if (this.osVideoInstance) {
                this.videoScrollManager = new ScrollManager(this.osVideoInstance);
            }
            if (this.osPlaylistInstance) {
                this.playlistScrollManager = new ScrollManager(this.osPlaylistInstance);
            }
            if (this.osTorrentsInstance) {
                this.torrentScrollManager = new ScrollManager(this.osTorrentsInstance);
            }

            // Компонент вкладок: переключение панелей и подсветка табов
            const links = this.tpl.querySelector<HTMLElement>(":scope >[data-tabs] >[data-tabs-list]");
            if (links && panesRoot) {
                this.tabs = new Tabs([{ tabs: links, scrollType: "horizontal" }], panesRoot, { isSlider: false });
            }

            // Вкладки выключенных подразделов скрываем (флаги модулей)
            for (const tab of VIDEO_TABS) {
                if (!isVideoTabEnabled(tab.module)) this.tabs?.hiddenTab(tab.id);
            }

            // Стартовая вкладка — первая доступная
            const startTab = VIDEO_TABS.find((tab) => isVideoTabEnabled(tab.module));
            if (!startTab) return;

            this.tabs?.activateTab(startTab.id);

            // Пилюля рабочего места: заголовки живут в записи реестра;
            // у страницы автора заголовок — его имя (fallback приходит с
            // карточки), подпись — название раздела
            if (this.modal) FormsRegistry.update(this.modal.options.id, {
                title: this.ownerId ? (this.displayName ?? t("forms.video.title")) : t("forms.video.title"),
                subtitle: this.ownerId ? t("forms.video.title") : null
            });

            // Страница автора: шапка с профилем, без действий создания
            if (this.ownerId) await loadAuthorProfile(this);

            // Первая страница стартовой вкладки (остальные грузатся лениво
            // при переключении — см. handlers/on_tab_switch.ts)
            await onTabSwitchHandler(this, startTab.id);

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

        // Снимаем подписки скролла (внутри — отписка и cancel троттлинга)
        this._offScrollCasts?.();
        this._offScrollCasts = null;
        this._offScrollVideos?.();
        this._offScrollVideos = null;
        this._offScrollPlaylists?.();
        this._offScrollPlaylists = null;
        this._offScrollTorrents?.();
        this._offScrollTorrents = null;

        // Очищаем хранилища
        this.store?.removeAll();
        this.videoStore?.removeAll();
        this.playlistStore?.removeAll();
        this.torrentStore?.removeAll();

    }

    /**
     * ***************************************************************************
     * Шаблон формы.
     * ***************************************************************************
     */
    _template(): HTMLElement | null {

        // invariant: корневой .cdm-form входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        const root = new DOMParser().parseFromString(`

            <div class="cdm-form video flex flex-col ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    <div class="flex flex-row gap-2 items-center min-w-0">
                        ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "ArrowLeft" })}
                        ${this.ownerId
                            ? `<div class="cdm-avatar relative shrink-0" data-author-avatar></div>
                               <span data-title class="font-semibold text-lg truncate"></span>`
                            : `<span data-title class="flex flex-row gap-2 items-center font-semibold text-lg">${t("forms.video.title")}</span>`}
                    </div>
                    ${Buttons.transparent({ shape: "circle", attributes: ["action-menu"], icon: "dots-vertical" })}
                </div>

                <div data-tabs class="flex w-full pt-[var(--form-header-height)]">
                    <div data-tabs-list class="cdm-tabs flex flex-row gap-1 w-full p-1 overflow-x-auto scrollbar-none">
                        ${tabsMarkup()}
                    </div>
                </div>

                 <div class="content w-full flex flex-col gap-0 overflow-hidden flex-1 min-h-0">

                    <div class="cdm-tabs-content flex h-full w-full">
                        ${panesMarkup()}
                    </div>

                </div>
            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form")!;

        // Имя автора — пользовательские данные: вставляем только текстом,
        // не в HTML-шаблон (XSS)
        if (this.ownerId) {
            const title = root.querySelector<HTMLElement>(":scope >.header [data-title]");
            if (title) title.textContent = this.displayName ?? t("forms.video.title");
        }

        return root;

    }

}
