// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES } from "../../config/constants.js";
import { isMusicTabEnabled, isMusicButtonVisible } from "../../config/modules.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { Store } from "../../utils/store.js";

// Импортируем core
import { ScrollManager } from "../../core/managers/scroll_manager.js";
import { Tabs } from "../../components/tabs.js";

// Импортируем functions
import { getMusicPlaylists } from "./functions/get_playlists.js";
import { tabsMarkup, panesMarkup } from "./functions/template_markup.js";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";

// Импортируем events
import { subscribeTabStores } from "./events/store/tab_items.js";

// Импортируем handlers
import { menuHandler } from "./handlers/menu.js";
import { onTabSwitchHandler } from "./handlers/on_tab_switch.js";
import { onPlaylistsScrollHandler, onTracksScrollHandler } from "./handlers/on_tabs_scroll.js";

// Импортируем формы
import { MusicCreate } from "../music-create/index.js";
import { MusicPlaylistCreate } from "../music-playlist-create/index.js";

// Импортируем config формы
import { MUSIC_TABS, MUSIC_TAB_IDS } from "./config/tabs.js";

// Импортируем типы
import { createPaginationState } from "./types.js";
import type { MusicTabId } from "./config/tabs.js";
import type { MusicPlaylist, MusicTrack, TabPaginationState } from "./types.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы «Музыка».
 */
export interface MusicOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null;

}

/**
 * Данные конструктора формы.
 */
export interface MusicData {

    /** Режим страницы автора: id владельца контента (без него — раздел). */
    ownerId?: string | null;

    /** Имя автора с карточки (fallback до загрузки профиля). */
    displayName?: string | null;

    /** Настройки формы. */
    options?: MusicOptions;

}

/** Form. */
export class Music {


    /**
     * ***************************************************************************
     * Форма «Музыка»: вкладки «Треки / Плейлисты», очередь глобального плеера.
     * @param data - Данные.
     * @param data.ownerId - Режим страницы автора.
     * @param data.displayName - Имя автора с карточки.
     * @param data.options - Настройки формы.
     * @param data.options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data?: MusicData) {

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
        this.activeTab = "tracks";
        this.panes = {};

        // ---------- Режим страницы автора ----------
        // Заполняется до дедупликации: id/workspace зависят от владельца
        this.ownerId = data?.ownerId ?? null;
        this.displayName = data?.displayName ?? null;

        // ---------- Вкладка «Треки» ----------
        this.trackList = null;
        this.trackEmpty = null;
        this.osTrackInstance = null;
        this.trackScrollManager = null;
        this._offScrollTracks = null;
        this.tracksState = createPaginationState();
        this.tracksErrorToastAt = 0;
        this.trackStore = new Store<MusicTrack>();

        // ---------- Вкладка «Плейлисты» ----------
        this.playlistList = null;
        this.playlistEmpty = null;
        this.osPlaylistInstance = null;
        this.playlistScrollManager = null;
        this._offScrollPlaylists = null;
        this.playlistsState = createPaginationState();
        this.playlistsErrorToastAt = 0;
        this.playlistStore = new Store<MusicPlaylist>();

        // Проверяем, существует ли уже экземпляр (страницы авторов не
        // схлопываются с разделом и друг с другом)
        const registryId = this.ownerId ? `music:${this.ownerId}` : "music";
        const opened = FormsRegistry.getOwner<Music>(registryId);
        if (opened) return opened;

        // Инициализация
        this._init();

    }

    // Настройки формы
    options: MusicOptions;

    // Каркас: шаблон, модалка, контент
    tpl: HTMLElement | null = null;
    modal: Overlay | null = null;
    content: HTMLElement | null = null;

    // Вкладки: компонент, активная вкладка, панели по id
    tabs: Tabs | null;
    activeTab: MusicTabId;
    panes: Partial<Record<MusicTabId, HTMLElement | null>>;

    // Режим страницы автора: null — обычный раздел «Музыка»
    ownerId: string | null;
    displayName: string | null;

    // Список треков: узлы, скролл, отписка, состояние, стор
    trackList: HTMLElement | null;
    trackEmpty: HTMLElement | null;
    osTrackInstance: OverlayScrollbars | null;
    trackScrollManager: ScrollManager | null;
    _offScrollTracks: (() => void) | null;
    tracksState: TabPaginationState;
    tracksErrorToastAt: number;
    trackStore: Store<MusicTrack>;

    // Список плейлистов: узлы, скролл, отписка, состояние, стор
    playlistList: HTMLElement | null;
    playlistEmpty: HTMLElement | null;
    osPlaylistInstance: OverlayScrollbars | null;
    playlistScrollManager: ScrollManager | null;
    _offScrollPlaylists: (() => void) | null;
    playlistsState: TabPaginationState;
    playlistsErrorToastAt: number;
    playlistStore: Store<MusicPlaylist>;

    /**
     * ***************************************************************************
     * Инициализация.
     * ***************************************************************************
     */
    async _init(): Promise<void> {

        // Подписываемся на события сторов вкладок
        subscribeTabStores(this);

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
            if (!isMusicButtonVisible()) {
                Logger.warn("[app][music]: раздел «Музыка» недоступен, форма не открыта");
                return;
            }

            // Шаблон формы
            this.tpl = this._template();

            // Без шаблона открывать форму не из чего
            if (!this.tpl) return;

            // Форма: id/workspace зависят от режима (раздел или страница автора)
            const registryId = this.ownerId ? `music:${this.ownerId}` : "music";
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: registryId,
                placement: "workspace",
                workspace: registryId,
                url: this.ownerId ? `?music-author=${this.ownerId}` : `?music`,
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

            // Контекстное меню: загрузка трека и создание плейлиста
            const menu = this.tpl.querySelector(":scope >.header [action-menu]");
            menu?.addEventListener("click", (event) => menuHandler(event, this));

            // Кнопка «Загрузить трек» в пустом состоянии вкладки «Треки»
            const uploadTrack = this.tpl.querySelector(":scope >.content [action-upload-track]");
            uploadTrack?.addEventListener("click", () => new MusicCreate());

            // Кнопка «Создать плейлист» в пустом состоянии вкладки «Плейлисты»
            const createPlaylist = this.tpl.querySelector(":scope >.content [action-create-playlist]");
            createPlaylist?.addEventListener("click", () => new MusicPlaylistCreate());

            // Переключение вкладок: Tabs сам переключает панели, здесь —
            // запоминание активной вкладки и ленивая первая загрузка
            const links = this.tpl.querySelector<HTMLElement>(":scope >[data-tabs] >[data-tabs-list]");
            links?.addEventListener("click", (event) => {

                const target = event.target instanceof HTMLElement
                    ? event.target.closest<HTMLElement>(".item[data-target]")
                    : null;
                const id = target?.getAttribute("data-target");

                if (id === "tracks" || id === "playlists") {
                    void onTabSwitchHandler(this, id);
                }

            });

            // =========================

            // При скролле панелей: троттлинг, проверка краёв и защита от
            // параллельных запросов — внутри обработчиков
            this._offScrollTracks = onTracksScrollHandler(this, this.osTrackInstance);
            this._offScrollPlaylists = onPlaylistsScrollHandler(this, this.osPlaylistInstance);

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

            // Устанавливаем элементы (контент — контейнер для stack-форм:
            // настройки трека и пикер плейлиста)
            this.content = this.tpl.querySelector(":scope >.content");

            // Панели вкладок: узел каждой вкладки хранится по её id
            const panesRoot = this.tpl.querySelector<HTMLElement>(":scope >.content .cdm-tabs-content");
            for (const id of MUSIC_TAB_IDS) {
                this.panes[id] = panesRoot?.querySelector<HTMLElement>(`:scope >[data-target="${id}"]`) ?? null;
            }

            // Списки и пустые состояния — скоупом по своей панели
            const tracksPane = this.panes.tracks;
            const playlistsPane = this.panes.playlists;

            this.trackList = tracksPane?.querySelector<HTMLElement>(":scope [data-list]") ?? null;
            this.trackEmpty = tracksPane?.querySelector<HTMLElement>(":scope [data-empty]") ?? null;
            this.playlistList = playlistsPane?.querySelector<HTMLElement>(":scope [data-list]") ?? null;
            this.playlistEmpty = playlistsPane?.querySelector<HTMLElement>(":scope [data-empty]") ?? null;

            // Скролл-инстансы панелей: каждая панель скроллится сама
            if (tracksPane) {
                this.osTrackInstance = OverlayScrollbars(tracksPane, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }
            if (playlistsPane) {
                this.osPlaylistInstance = OverlayScrollbars(playlistsPane, {
                    scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
                });
            }

            // Менеджеры якоря скролла: вставка пачки в начало списка
            // сдвигала бы видимую часть вниз (см. functions/get_*.ts)
            if (this.osTrackInstance) {
                this.trackScrollManager = new ScrollManager(this.osTrackInstance);
            }
            if (this.osPlaylistInstance) {
                this.playlistScrollManager = new ScrollManager(this.osPlaylistInstance);
            }

            // Компонент вкладок: переключение панелей и подсветка табов
            const links = this.tpl.querySelector<HTMLElement>(":scope >[data-tabs] >[data-tabs-list]");
            if (links && panesRoot) {
                this.tabs = new Tabs([{ tabs: links, scrollType: "horizontal" }], panesRoot, { isSlider: false });
            }

            // Вкладки выключенных подразделов скрываем (флаги модулей)
            for (const tab of MUSIC_TABS) {
                if (!isMusicTabEnabled(tab.id)) this.tabs?.hiddenTab(tab.id);
            }

            // Стартовая вкладка — первая доступная
            const startTab = MUSIC_TABS.find((tab) => isMusicTabEnabled(tab.id));
            if (!startTab) return;

            this.tabs?.activateTab(startTab.id);

            // Пилюля рабочего места: заголовки живут в записи реестра;
            // у страницы автора заголовок — его имя (fallback приходит с
            // карточки), подпись — название раздела
            if (this.modal) FormsRegistry.update(this.modal.options.id, {
                title: this.ownerId ? (this.displayName ?? t("forms.music.title")) : t("forms.music.title"),
                subtitle: this.ownerId ? t("forms.music.title") : null
            });

            // На странице автора действия создания не дублируются:
            // скрываем кнопку меню и CTA пустых состояний
            if (this.ownerId) {
                const actions = this.tpl.querySelectorAll<HTMLElement>(
                    "[action-menu], [action-upload-track], [action-create-playlist]"
                );
                for (const action of actions) action.classList.add("hidden");
            }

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
        this._offScrollTracks?.();
        this._offScrollTracks = null;
        this._offScrollPlaylists?.();
        this._offScrollPlaylists = null;

        // Очищаем хранилища
        this.trackStore?.removeAll();
        this.playlistStore?.removeAll();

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

            <div class="cdm-form music flex flex-col ${CDM_FORM_CLASSES()} w-full">
                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    <div class="flex flex-row gap-2 items-center min-w-0">
                        ${Buttons.transparent({ shape: "circle", attributes: ["action-close"], icon: "ArrowLeft" })}
                        <span data-title class="flex flex-row gap-2 items-center font-semibold text-lg truncate">${t("forms.music.title")}</span>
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

    }

}
