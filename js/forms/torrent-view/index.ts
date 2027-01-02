// Импортируем config
import { CDM_FORM_CLASSES, CDM_FORM_HEADER_CLASSES, CDM_FORM_CONTENT_CLASSES, CDM_FORM_SECTION_CLASSES } from "../../config/constants.js";

// Импортируем utils
import { Logger } from "../../utils/logs/logger.js";
import { FormsRegistry } from "../../core/managers/forms_registry.js";
import { Icons } from "../../utils/icons.js";
import { formatBytes } from "../../utils/string/format_bytes.js";

// Импортируем сторонние пакеты
import { OverlayScrollbars } from "overlayscrollbars";

// Импортируем components
import { Overlay } from "../../components/overlay/index.js";
import { Buttons } from "../../components/buttons.js";

// Импортируем functions
import { initPlayer } from "./functions/init_player.js";
import { stopHLSPlayer } from "./functions/stop_hls_player.js";
import { saveProgress } from "./functions/save_progress.js";
import { renderFileInfo } from "./functions/render_file_info.js";

// Импортируем handlers
import { menuHandler } from "./handlers/menu.js";

// Импортируем events
import { subscribeStreamUpdated } from "./events/socket/stream_updated.js";

// Импортируем типы
import type { FileTree } from "../../components/file_tree.js";
import type { TorrentAudioTrackOption, TorrentFileInfo, TorrentItem, TorrentSubtitleTrack } from "../video/types.js";
import type { VideoPlayer } from "../../components/video_player.js";
import type { StreamEngine } from "./types.js";
import { t } from "../../utils/i18n/index.js";

/**
 * Настройки формы просмотра торрента.
 */
export interface TorrentViewOptions {

    /** Куда вставить форму. */
    insertInto?: HTMLElement | null | undefined;

}

/**
 * Данные конструктора формы просмотра торрента.
 */
export interface TorrentViewData {

    /** Карточка торрента. */
    torrent: TorrentItem;

    /** Файл для воспроизведения (по умолчанию — первый видеофайл). */
    file?: TorrentFileInfo | null | undefined;

}

/** Form. */
export class TorrentView {


    /** Настройки формы. */
    options: TorrentViewOptions;

    /** Карточка торрента. */
    torrent: TorrentItem;

    /** Воспроизводимый файл. */
    file: TorrentFileInfo | null;

    /** Звуковые дорожки текущего файла (из последнего get stream). */
    audioTracks: TorrentAudioTrackOption[] = [];

    /** Дорожки внешних субтитров текущего файла (из последнего get stream). */
    subtitleTracks: TorrentSubtitleTrack[] = [];

    /** Индекс активной звуковой дорожки (null — ещё не выбрана). */
    activeAudioTrackIndex: number | null = null;

    /** Индекс активных субтитров (null — выключены). */
    activeSubtitleIndex: number | null = null;

    /** URL стрима текущего файла (для обновления дорожек push-событием). */
    streamUrl: string | null = null;

    /** Формат выдачи текущего файла ("hls" | "progressive"). */
    streamFormat: "hls" | "progressive" | null = null;

    /** Отписка от push-обновлений данных стрима. */
    unsubscribeStreamUpdated: (() => void) | null = null;

    /** Дерево файлов торрента (компонент components/file_tree). */
    fileTree: FileTree | null = null;

    /** Шаблон формы. */
    tpl: HTMLElement | null = null;

    /** Модальное окно. */
    modal: Overlay | null = null;

    /** Контент формы (скролл-контейнер OverlayScrollbars). */
    content: HTMLElement | null = null;

    /** Инстанс OverlayScrollbars контента. */
    osListScrollInstance: OverlayScrollbars | null = null;

    /** Инстанс OverlayScrollbars горизонтальной ленты актёров. */
    osCastScrollInstance: OverlayScrollbars | null = null;

    /** Монтажная точка плеера. */
    videoMount: HTMLElement | null = null;

    /** Видеоплеер (создаётся в functions/init_player). */
    player: VideoPlayer | null = null;

    /** Текущий движок потока (hls.js для mkv/avi и т.п.; см. types.ts). */
    streamEngine: StreamEngine = null;

    /** Привязанный обработчик глобальных медиа-событий (см. functions/global_events). */
    boundGlobalMediaHandler: ((e: Event) => void) | null = null;

    /**
     * ***************************************************************************
     * Форма просмотра торрента: плеер потокового чтения файла (HTTP Range
     * либо HLS) и информация о торренте — обложка, имя, размер, статус и
     * дерево файлов с переключением.
     * @param data - Данные формы.
     * @param data.torrent - Карточка торрента.
     * @param data.file - Файл для воспроизведения (по умолчанию — первый видеофайл).
     * @param options - Настройки формы.
     * @param options.insertInto - Куда вставить форму.
     * ***************************************************************************
     */
    constructor(data: TorrentViewData, options?: TorrentViewOptions) {

        // Если не передан торрент
        if (!data?.torrent) throw new Error("Не передан: torrent");

        // Устанавливаем настройки: форма открывается в центральном контейнере
        // рабочего места
        this.options = {
            insertInto: document.querySelector<HTMLElement>(".cdm-form.home .middle >.form-container"),
            ...options
        };

        // Устанавливаем данные
        this.torrent = data.torrent;
        this.file = data.file ?? data.torrent.files?.find(file => file.is_video) ?? null;

        // Получаем instance: повторный клик поднимает открытую форму
        let instance = FormsRegistry.getOwner<TorrentView>(`torrent-view:${data.torrent.id}`);
        if (instance) {
            void instance.modal?.activate();
            return instance;
        }

        // Инициализация
        this._init();

    }

    /**
     * ***************************************************************************
     * Нативный <video> текущего плеера.
     *
     * Живёт внутри VideoPlayer, но нужен наружу: hls.js подключается
     * именно к нему, а не к UI-обёртке (см. js/components/video_player.ts).
     *
     * @returns <video> или null, если плеера нет.
     * ***************************************************************************
     */
    get video(): HTMLVideoElement | null {
        return this.player?.video || null;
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

            // Форма
            this.modal = new Overlay(this.tpl, {
                type: "form",
                owner: this,
                id: `torrent-view:${this.torrent.id}`,
                placement: "workspace",
                workspace: `torrent-view:${this.torrent.id}`,
                url: `?torrent-view=${this.torrent.id}`,
                insertInto: this.options.insertInto,
                closeOnEsc: true,
                closeOnOverlay: false,
                // Горизонтальная лента актёров скроллится пальцем — без закрытия свайпом
                ignoreSwipeElements: ["[data-tmdb-cast-scroll]"],
                onOpen: () => this._onOpen(),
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

            // Закрыть
            const close = this.tpl.querySelector(":scope >.header [action-close]");
            close?.addEventListener("click", () => this.modal?.close());

            // Контекстное меню
            const menu = this.tpl.querySelector(":scope >.header [action-menu]");
            menu?.addEventListener("click", (event) => menuHandler(event, this));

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

        // Пилюля рабочего места: заголовки живут в записи реестра
        if (this.modal) FormsRegistry.update(this.modal.options.id, {
            title: this.torrent.name,
            subtitle: t("forms.torrent_view.title")
        });

        // Скролл контента (скролл-контейнер входит в шаблон)
        this.content = this.tpl?.querySelector(":scope >.content") ?? null;
        if (this.content) {
            this.osListScrollInstance = OverlayScrollbars(this.content, {
                scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden", y: "scroll" }
            });
        }

        // Монтажная точка плеера: без неё плеер создавать некуда
        this.videoMount = this.tpl?.querySelector<HTMLElement>(":scope [data-video-mount]") ?? null;

        // Информация о торренте (имя, мета, обложка, файлы)
        renderFileInfo(this);

        // Push-уточнения стрима после фоновой пробы (звук и медиаданные)
        this.unsubscribeStreamUpdated = subscribeStreamUpdated(this);

        // Плеер и старт воспроизведения
        initPlayer(this);

        // Обработчики
        this._handlers();

    }

    /**
     * ***************************************************************************
     * Действия при закрытии формы: финальное сохранение прогресса
     * и освобождение плеера.
     * ***************************************************************************
     */
    _onBeforeClose(): void {

        // Сохраняем позицию просмотра перед уходом
        void saveProgress(this, true);

        // Движок потока и плеер освобождаем: потоки чтения и тег видео
        // не должны жить после формы
        stopHLSPlayer(this);

        // Снимаем подписку на уточнения стрима и забываем текущий формат
        this.unsubscribeStreamUpdated?.();
        this.unsubscribeStreamUpdated = null;
        this.streamUrl = null;
        this.streamFormat = null;

        // Дерево файлов и скроллы живут ровно столько же, сколько форма
        this.fileTree?.destroy();
        this.fileTree = null;
        this.osListScrollInstance?.destroy();
        this.osListScrollInstance = null;
        this.osCastScrollInstance?.destroy();
        this.osCastScrollInstance = null;

        // Глобальная подписка координации медиа иначе переживёт форму
        if (this.boundGlobalMediaHandler) {
            window.removeEventListener("[app][audio]::media-play", this.boundGlobalMediaHandler);
            this.boundGlobalMediaHandler = null;
        }

        try {
            this.player?.destroy();
        } catch (error) {
            Logger.error(error);
        }
        this.player = null;

    }

    /**
     * ***************************************************************************
     * Шаблон формы.
     * ***************************************************************************
     */
    _template(): HTMLElement {

        // invariant: корневая .cdm-form входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит её
        return new DOMParser().parseFromString(`

            <div class="cdm-form torrent-view flex flex-col ${CDM_FORM_CLASSES()} w-full">

                <div class="header flex flex-row gap-2 p-2 items-center justify-between ${CDM_FORM_HEADER_CLASSES()}">
                    <div class="flex flex-row gap-2 items-center min-w-0">
                        ${Buttons.circle({ intent: "transparent", attributes: ["action-close"], icon: "ArrowLeft" })}
                        <span data-title class="font-semibold text-lg truncate">${t("forms.torrent_view.title")}</span>
                    </div>
                    <div class="flex flex-row gap-2 items-center">
                        ${Buttons.transparent({ shape: "circle", attributes: ["action-menu"], icon: "dots-vertical" })}
                    </div>
                </div>

                <div class="content w-full h-full flex flex-col ${CDM_FORM_CONTENT_CLASSES()}">
                    <div class="flex flex-col gap-3 p-3 w-full">

                        <!-- Сцена с видео: плеер потокового чтения файла торрента -->
                        <div data-video-wrap class="relative flex flex-col gap-0 w-full mx-auto max-w-[calc(var(--form-max-content-width)*2)] aspect-16/9 rounded-lg overflow-hidden">
                            <div data-video-mount class="absolute inset-0"></div>

                            <!-- Плашка «Продолжить просмотр»: по центру кадра, до выбора -->
                            <div data-resume class="hidden absolute inset-0 z-10 flex-col items-center justify-center bg-black/50">
                                <div class="flex flex-row flex-wrap gap-2 justify-center">
                                    ${Buttons.create({ intent: "primary", text: t("forms.torrent_view.resume"), icon: "player-play", attributes: ["action-resume"] })}
                                    ${Buttons.create({ intent: "transparent", text: t("forms.torrent_view.restart"), icon: "player-skip-back", attributes: ["action-restart"], classes: ["bg-[var(--color-white)]/15", "text-[var(--color-white)]", "hover:bg-[var(--color-white)]/25", "active:bg-[var(--color-white)]/30"] })}
                                </div>
                            </div>
                        </div>

                        <!-- Обложка, имя, мета и описание торрента -->
                        <div class="flex flex-col gap-2 w-full mx-auto max-w-[calc(var(--form-max-content-width)*2)] ${CDM_FORM_SECTION_CLASSES()}">
                            <div class="flex flex-row gap-3">
                                <div data-poster class="relative w-24 sm:w-32 shrink-0 self-start aspect-2/3 rounded-lg overflow-hidden border border-[var(--border-color)] bg-[var(--second-bg)] flex items-center justify-center text-muted">
                                    ${Icons.icon("movie", { settings: { size: 28 } })?.outerHTML ?? ""}
                                </div>
                                <div class="flex flex-col gap-1 min-w-0 flex-1">
                                    <div class="flex flex-row flex-wrap items-center gap-1.5 min-w-0">
                                        <span data-name class="font-semibold"></span>
                                        <span data-tmdb-age class="hidden shrink-0">
                                            <span data-tmdb-age-value class="inline-flex items-center px-1.5 py-0.5 rounded-md border border-[var(--border-color)] text-xs font-semibold text-secondary"></span>
                                        </span>
                                    </div>
                                    <span data-tmdb-original class="hidden text-sm text-muted truncate"></span>
                                    <span data-tmdb-tagline class="hidden text-sm text-secondary italic"></span>
                                    <span class="text-sm text-muted">
                                        <span data-status></span>
                                        <span> · </span>
                                        <span data-size></span>
                                        <span> · </span>
                                        <span data-date></span>
                                    </span>

                                    <!-- Основные пилюли: отделены сверху от текста карточки -->
                                    <div class="flex flex-col gap-1 mt-1">
                                        <!-- Пилюли медиаданных: длительность, разрешение, кодеки -->
                                        <div data-media-info class="flex flex-row flex-wrap gap-1 items-center"></div>

                                        <!-- Пилюли фильма TMDB: год, рейтинг, длительность, жанры -->
                                        <div data-tmdb class="flex flex-row flex-wrap gap-1 items-center"></div>
                                    </div>
                                </div>
                            </div>

                            <!-- Карточка фильма (TMDB): описание, создатели и ссылки -->
                            <div data-tmdb-block class="hidden">
                                <div class="flex flex-col gap-2">
                                    <div data-tmdb-overview-wrap class="hidden">
                                        <span data-tmdb-about class="text-secondary text-sm"></span>
                                    </div>
                                    <div data-tmdb-crew class="hidden">
                                        <div data-tmdb-crew-list class="flex flex-row flex-wrap gap-1 items-center"></div>
                                    </div>
                                    <div data-tmdb-links class="hidden">
                                        <div data-tmdb-links-list class="flex flex-row flex-wrap gap-2 items-center text-xs text-muted">
                                            <span data-tmdb-link-items class="flex flex-row flex-wrap gap-2 items-center"></span>
                                            <span class="ml-auto">${t("forms.torrent_view.tmdb_attribution")}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <span data-about class="text-secondary empty:hidden"></span>
                        </div>

                        <!-- Актёры (TMDB) -->
                        <div data-tmdb-cast-section class="hidden w-full mx-auto max-w-[calc(var(--form-max-content-width)*2)] ${CDM_FORM_SECTION_CLASSES()}">
                            <div class="flex flex-col gap-2">
                                <span class="font-medium">${t("forms.torrent_view.cast")}</span>
                                <div data-tmdb-cast-scroll>
                                    <div data-tmdb-cast class="flex flex-row gap-2 items-start w-max"></div>
                                </div>
                            </div>
                        </div>

                        <!-- Дополнительная информация о фильме (TMDB) -->
                        <div data-tmdb-details-section class="hidden w-full mx-auto max-w-[calc(var(--form-max-content-width)*2)] ${CDM_FORM_SECTION_CLASSES()}">
                            <div class="flex flex-col gap-2">
                                <span class="font-medium">${t("forms.torrent_view.details")}</span>
                                <div data-tmdb-facts-list class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm"></div>
                            </div>
                        </div>

                        <!-- Файлы торрента: переключение воспроизведения -->
                        <div class="flex flex-col gap-1 w-full mx-auto max-w-[calc(var(--form-max-content-width)*2)] ${CDM_FORM_SECTION_CLASSES()}">
                            <span class="font-medium">${t("forms.torrent_view.files")}</span>
                            <div data-files class="flex flex-col gap-1"></div>
                        </div>

                    </div>
                </div>

            </div>

        `, "text/html").querySelector<HTMLElement>(".cdm-form")!;

    }

}
