// Импортируем справочник типов файлов
import { isKind } from "../../../config/file_types.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { PlatformBridge } from "../../../utils/platform.bridge.js";
import { CacheManager } from "../../../utils/cache_manager.js";
import * as StorageUrl from "../../../utils/network/storage_url.js";
import { getThumbnailSizeQuery } from "../../../utils/helpers/get_thumbnail_size_query.js";

// Импортируем components
import { Icons } from "../../../utils/icons.js";

// Импортируем handlers
import { ContextMenuHandler } from "./handlers/context_menu.js";

// Импортируем типы
import type { ChannelSectionItemData, ChannelProfile } from "../types.js";
import type { AudioPlayerCallback, AudioPlayerTrack } from "../../../utils/audio/audio_player.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * AudioItem - строка вкладки «Аудио» профиля канала.
 * Синхронизируется с глобальным AudioPlayerManager через систему подписок.
 *
 * Конструктор НЕ возвращает DOM-элемент (класс-фабрика — красный флаг
 * миграции): элемент отдаёт поле element, его берёт subscribe_section.
 * ***************************************************************************
 */
export class AudioItem {

    /** Форма-владелец строки. */
    form: ChannelProfile;

    /** Данные вложения (id, token, metadata и т.д.). */
    data: ChannelSectionItemData;

    /** Корневой DOM-элемент строки. */
    element: HTMLElement;

    /** Эквалайзер на обложке (виден при воспроизведении). */
    eqEl: HTMLElement | null = null;

    /** Название трека. */
    titleEl: HTMLElement | null = null;

    /** Исполнитель. */
    artistEl: HTMLElement | null = null;

    /** Длительность/позиция воспроизведения. */
    durationEl: HTMLElement | null = null;

    /** Контроллер жестов (tap/long tap/context menu). */
    gestureController: GestureController | null = null;

    /** Колбэк подписки на глобальный аудиоплейер. */
    playerCallback: AudioPlayerCallback | null = null;

    /** Плейлист, собранный из секции перед запуском плеера. */
    playlist: AudioPlayerTrack[] = [];

    /**
     * ***************************************************************************
     * constructor - Создаёт строку аудио, вешает обработчики и подписки.
     * @param form - Экземпляр формы профиля канала.
     * @param data - Данные вложения.
     * ***************************************************************************
     */
    constructor(form: ChannelProfile, data: ChannelSectionItemData) {

        // Записываем данные
        this.form = form;
        this.data = data;

        // Создаем DOM-элемент из шаблона
        this.element = this._template();

        // Проставляем id элементу: по нему ScrollManager ищет якорь скролла
        // при вставке пачки в начало списка (см. functions/load_section.ts)
        if (data?.id) this.element.setAttribute("data-id", String(data.id));

        // Записываем ссылку на dom элемент
        // Регистрируем DOM-копию строки в реестре стора секции
        this.form.audioStore.registerDomElement(this.data.id, this.element);

        // Функция для обновления данных
        this.data.__update__ = (data) => this.update(data);
        this.data.__getData__ = () => this.getData();

        // Отписка от глобальных событий (аудиоплейер): вызывается из
        // events/store/subscribe_section при удалении строки из Store
        this.data.__destroy__ = () => this.destroy();

        // Устанавливаем начальные данные
        this._setup(this.data);

        // Прикрепляем обработчики событий
        this._actions();

        // Прикрепляем глобальные подписки
        this._globalEvents();

    }

    /**
     * ***************************************************************************
     * Шаблон элемента (Private Method).
     * ***************************************************************************
     */
    _template(): HTMLElement {

        const tpl = new DOMParser().parseFromString(`
            <div class="item audio flex flex-row items-center w-full gap-2 p-1 rounded-lg hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)] cursor-pointer">
                <div data-media class="relative w-12 h-12 shrink-0 rounded-lg overflow-hidden bg-[var(--second-bg)]">
                    <div data-placeholder class="absolute inset-0 flex items-center justify-center text-[var(--text-muted)]">
                        ${Icons.icon("music")?.outerHTML ?? ""}
                    </div>
                    <img data-lqip class="absolute inset-0 w-full h-full object-cover" draggable="false" />
                    <img data-thumbnail class="hidden absolute inset-0 w-full h-full object-cover" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false" />
                    <div data-eq class="hidden absolute bottom-0 w-full h-full justify-center items-end gap-0.5 px-1 py-1 rounded bg-black/55">
                        <span></span><span></span><span></span><span></span><span></span>
                    </div>
                </div>
                <div class="flex flex-col gap-0 justify-center min-w-40 overflow-hidden flex-1">
                    <div class="flex flex-col gap-0">
                        <div class="flex flex-row justify-between items-center gap-2">
                            <span data-title class="font-semibold truncate"></span>
                            <span data-duration class="text-muted text-xs"></span>
                        </div>
                        <span data-artist class="text-sm text-secondary truncate"></span>
                    </div>
                </div>
            </div>
        `, "text/html").querySelector<HTMLElement>(".item");

        // invariant: шаблон выше всегда содержит корневой .item
        if (!tpl) throw new Error("Не удалось разобрать шаблон строки аудио");

        return tpl;

    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных (Private Method).
     * ***************************************************************************
     */
    async _setup(data: ChannelSectionItemData): Promise<void> {

        try {

            // Обновляем данные
            this.data = data;

            // Устанавливаем элементы
            this.titleEl = this.element.querySelector(":scope [data-title]");
            this.artistEl = this.element.querySelector(":scope [data-artist]");
            this.durationEl = this.element.querySelector(":scope [data-duration]");
            this.eqEl = this.element.querySelector(":scope [data-eq]");

            // Текстовые узлы входят в шаблон строки — без них нечего заполнять
            if (!this.titleEl || !this.artistEl || !this.durationEl) return;

            // Подложка обложки: размытый LQIP из метадаты виден сразу
            // и остаётся под обложкой после её загрузки
            const lqipUrl = this.data.metadata?.placeholder;
            const lqipImage = this.element.querySelector<HTMLImageElement>(":scope [data-lqip]");
            if (lqipUrl && lqipImage) lqipImage.src = lqipUrl;

            // Обложка трека: превью встроенной картинки альбома
            this._showCover(this._coverUrl());

            // Извлекаем теги и инфо
            const tags = this.data.metadata?.tags || {};
            const original = this.data.metadata?.original || {};

            // Заполняем текстовые данные
            this.titleEl.textContent = tags.title || this.data.name || "Untitled";
            this.artistEl.textContent = tags.artist || this.data.display_name || "Unknown Artist";

            // Длительность
            if (original.duration) {
                this.durationEl.textContent = this._formatTime(original.duration);
            }

        } catch (error) {
            Logger.error("Setup Error:", error);
        }

    }

    /**
     * ***************************************************************************
     * URL обложки: превью встроенной картинки альбома из metadata.thumbnails.
     * @returns URL обложки либо null, если превью нет.
     * ***************************************************************************
     */
    _coverUrl(): string | null {

        const thumbnails = this.data.metadata?.thumbnails;
        if (!thumbnails?.length) return null;

        // Получение размера миниатюры
        const thumbSize = getThumbnailSizeQuery(thumbnails, 400);
        if (!thumbSize.thumb) return null;

        // Формируем ссылку через CacheManager
        return CacheManager.getMediaSrc({
            url: StorageUrl.forStorage(this.data.id, { size: thumbSize.thumb.width }),
            file_token: this.data.token,
            type: "image"
        });

    }

    /**
     * ***************************************************************************
     * Показывает обложку при её наличии, иначе — плейсхолдер с иконкой.
     * @param coverUrl - URL обложки (null — обложки нет).
     * ***************************************************************************
     */
    _showCover(coverUrl: string | null): void {

        const thumbImage = this.element.querySelector<HTMLImageElement>(":scope [data-thumbnail]");
        const placeholderImage = this.element.querySelector<HTMLElement>(":scope [data-placeholder]");
        if (!thumbImage || !placeholderImage) return;

        // Ошибка самой обложки уводит строку в плейсхолдер, а не в битую картинку
        thumbImage.onerror = () => {
            thumbImage.classList.add("hidden");
            placeholderImage.classList.remove("hidden");
        };

        if (coverUrl) {
            thumbImage.classList.remove("hidden");
            thumbImage.src = coverUrl;
            placeholderImage.classList.add("hidden");
        } else {
            thumbImage.classList.add("hidden");
            placeholderImage.classList.remove("hidden");
        }

    }

    /**
     * ***************************************************************************
     * Обработчики (Private Method).
     * ***************************************************************************
     */
    _actions(): void {

        // GestureController
        this.gestureController = new GestureController(this.element, {
            threshold: 5,
            onContextMenu: (event) => {
                event.preventDefault();
                if (!IsMobile.get()) {
                    ContextMenuHandler(event, this, "audio");
                }
            },
            tap: {
                longTapTimeout: 500,
                onTap: async () => {
                    this.proccessPlayer();
                },
                onLongTap: (event) => {
                    if (IsMobile.get()) {
                        if (event.cancelable) event.preventDefault();
                        ContextMenuHandler(event, this, "audio");
                    }
                }
            }
        });

    }

    /**
     * ***************************************************************************
     * Глобальные обработчики (Private Method).
     * ***************************************************************************
     */
    _globalEvents(): void {

        this.playerCallback = (info) => this._handlePlayerUpdate(info);
        if (window.audioPlayer) {
            // Ключ подписки — строка: id записи приводим к строке и в
            // subscribe, и в unsubscribe, чтобы отписка гарантированно совпала
            window.audioPlayer.subscribe(String(this.data.id), this.playerCallback);
        }

    }

    /**
     * ***************************************************************************
     * Обработка данных от плеера.
     * ***************************************************************************
     */
    _handlePlayerUpdate(info: Parameters<AudioPlayerCallback>[0]): void {

        // Если играет наш трек
        if (info.trackId === this.data.id) {
            this._renderProgress(info);

            // Эквалайзер на обложке; на паузе полоски замирают
            if (this.eqEl) {
                this.eqEl.classList.remove("hidden");
                this.eqEl.classList.add("flex");
                this.eqEl.classList.toggle("paused", !info.isPlaying);
            }
        } else {
            // Если играет что-то другое или плеер закрыт
            this._resetUI();
        }

    }

    /**
     * ***************************************************************************
     * Обновляем данные элемента.
     * ***************************************************************************
     */
    update(data: ChannelSectionItemData): void {
        this._setup(data);
    }

    /**
     * ***************************************************************************
     * Метод для очистки при удалении сообщения из DOM.
     * ***************************************************************************
     */
    destroy(): void {
        this.gestureController?.destroy();
        // Колбэк создаётся в _globalEvents — если подписки не было,
        // отписываться не от чего
        const callback = this.playerCallback;
        if (window.audioPlayer && callback) {
            window.audioPlayer.unsubscribe(String(this.data.id), callback);
        }
    }

    /**
     * ***************************************************************************
     * Загружаем файл и начинаем проигрывание.
     * ***************************************************************************
     */
    proccessPlayer(): void {

        // Если этот трек уже загружен в плеер — просто переключаем Play/Pause
        if (window.audioPlayer.audioData?.id === this.data.id) {
            window.audioPlayer.toggle();
        } else {

            // Иначе собираем плейлист из сообщения и запускаем
            const attachments = this.form?.audioStore?.getAll();
            this.playlist = attachments
                .filter(at => isKind("audio", at.mime_type))
                .map(at => ({
                    ...at,
                    author: at.author || at.metadata?.tags?.artist || this.data.display_name,
                    title: at.title || at.metadata?.tags?.title || at.file_name
                }));

            // Текущий индекс трека
            const index = this.playlist.findIndex(item => item.id === this.data.id);

            // Запускаем плеер с плейлистом
            window.audioPlayer.play(this.playlist, null, { after: true }, index >= 0 ? index : 0);
        }

    }

    /**
     * ***************************************************************************
     * Метод для отрисовки прогресса в конкретном сообщении.
     * ***************************************************************************
     */
    _renderProgress(info: Parameters<AudioPlayerCallback>[0]): void {

        // currentTime опционален в событии — undefined нормализуем к null
        // (textContent сам вычищает значение)
        if (this.durationEl) this.durationEl.textContent = info.currentTime ?? null;

    }

    /**
     * ***************************************************************************
     * Сброс состояния.
     * ***************************************************************************
     */
    _resetUI(): void {

        // Прячем эквалайзер
        if (this.eqEl) {
            this.eqEl.classList.add("hidden");
            this.eqEl.classList.remove("flex");
        }
        const originalDuration = this.data.metadata?.original?.duration;
        if (originalDuration && this.durationEl) this.durationEl.textContent = this._formatTime(originalDuration);

    }

    /**
     * ***************************************************************************
     * Форматирование времени.
     * ***************************************************************************
     */
    _formatTime(seconds: number | null | undefined): string {
        if (!seconds) return "0:00";
        const min = Math.floor(seconds / 60);
        const sec = Math.floor(seconds % 60);
        return `${min}:${sec.toString().padStart(2, "0")}`;
    }

    /**
     * ***************************************************************************
     * Скачивание файла нативным загрузчиком платформы.
     * ***************************************************************************
     */
    async _initDownload(): Promise<void> {

        // Скачивание привязано к документу на сервере: без id URL не построить
        if (this.data.id === undefined || this.data.id === null) return;

        // Нативное скачивание силами платформы (менеджер загрузок)
        const isStarted = PlatformBridge.downloadFile({
            document_id: this.data.id,
            file_token: this.data.token,
            file_name: this.data.file_name,
            mime: this.data.mime_type
        });

        // Старт не удался — сообщаем пользователю
        if (!isStarted) {
            toastError(new Error("Не удалось запустить скачивание"), {
                context: "[app][channel-profile][audio]::download",
                fallback: t("forms.channel_profile.toasts.download_error")
            });
        }

    }

    /**
     * ***************************************************************************
     * Вспомогательные методы.
     * ***************************************************************************
     */
    getData(): ChannelSectionItemData { return this.data; }

}
