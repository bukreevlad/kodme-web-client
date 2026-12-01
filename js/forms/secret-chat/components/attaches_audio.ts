// Импортируем справочник типов файлов
import { isKind } from "../../../config/file_types.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";
import { CacheManager } from "../../../utils/cache_manager.js";
import { getThumbnailSizeQuery } from "../../../utils/helpers/get_thumbnail_size_query.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { PlatformBridge } from "../../../utils/platform.bridge.js";
import * as StorageUrl from "../../../utils/network/storage_url.js";

// Импортируем components
import { Icons } from "../../../utils/icons.js";

// Импортируем handlers
import { audioContextMenuHandler } from "./handlers/audio_context_menu.js";

// Импортируем типы
import type { AudioPlayerCallback, AudioPlayerState, AudioPlayerTrack } from "../../../utils/audio/audio_player.js";
import { normalizeAttachments } from "./types.js";
import type { AttachParent, AttachmentData } from "./types.js";
import type { Thumbnail } from "../../../utils/helpers/get_thumbnail_size_query.js";

/**
 * ***************************************************************************
 * createAudioItem - строка аудио сообщения: обложка (или заглушка с иконкой),
 * название, исполнитель и длительность.
 *
 * Живой эквалайзер на обложке показывает играющий трек (как в разделе
 * «Музыка»); скачивание — нативное, силами платформы (см.
 * PlatformBridge.downloadFile).
 * Синхронизируется с глобальным AudioPlayerManager через систему подписок.
 * @param message - Родительское сообщение.
 * @param data - Данные вложения (id, name, metadata и т.д.).
 * @returns DOM-элемент вложения.
 * ***************************************************************************
 */
export function createAudioItem(message: AttachParent, data: AttachmentData): HTMLElement {

    // Актуальные данные вложения: __update__ может подменить объект
    let current = data;

    // Состояние воспроизведения
    let playlist: AudioPlayerTrack[] = [];
    let durationEl: HTMLElement | null = null;
    let eq: HTMLElement | null = null;

    /**
     * ***************************************************************************
     * Шаблон элемента.
     * ***************************************************************************
     */
    function template(): HTMLElement {

        // invariant: корневой .item входит в сам шаблон — querySelector
        // с текстовым HTML всегда находит его
        return new DOMParser().parseFromString(`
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
                <div class="flex flex-col gap-0 justify-center min-w-0 flex-1">
                    <span data-title class="font-semibold truncate"></span>
                    <span data-artist class="text-sm text-secondary truncate"></span>
                </div>
                <span data-duration class="text-muted text-xs shrink-0"></span>
            </div>
        `, "text/html").querySelector<HTMLElement>(".item")!;
    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных.
     * ***************************************************************************
     */
    function setup(data: AttachmentData): void {

        try {

            // Обновляем данные
            current = data;

            // Устанавливаем элементы
            const titleEl = element.querySelector<HTMLElement>(":scope [data-title]");
            const artistEl = element.querySelector<HTMLElement>(":scope [data-artist]");
            durationEl = element.querySelector<HTMLElement>(":scope [data-duration]");
            eq = element.querySelector<HTMLElement>(":scope [data-eq]");

            // Текстовые узлы входят в шаблон — без них нечего заполнять
            if (!titleEl || !artistEl || !durationEl) return;

            // Извлекаем теги и инфо
            const tags = current.metadata?.tags;
            const original = current.metadata?.original;

            // Заполняем текстовые данные
            titleEl.textContent = tags?.title || current.name || "Untitled";
            artistEl.textContent = tags?.artist || message.data.display_name || "Unknown Artist";

            // Длительность
            if (original?.duration) {
                durationEl.textContent = formatTime(original.duration);
            }

            // Обложка: превью встроенной картинки альбома из metadata.thumbnails
            // Подложка обложки: размытый LQIP из метадаты виден сразу
            // и остаётся под обложкой после её загрузки
            const lqipUrl = current.metadata?.placeholder;
            const lqipImage = element.querySelector<HTMLImageElement>(`:scope [data-lqip]`);
            if (lqipUrl && lqipImage) lqipImage.src = lqipUrl;

            showCover(getCoverUrl(current));

        } catch (error) {
            Logger.error("Setup Error:", error);
        }

    }

    /**
     * ***************************************************************************
     * URL обложки: превью встроенной картинки альбома из metadata.thumbnails.
     * @param data - Данные вложения.
     * @returns URL обложки либо null, если обложки нет.
     * ***************************************************************************
     */
    function getCoverUrl(data: AttachmentData): string | null {

        const thumbnails: Thumbnail[] | undefined = data.metadata?.thumbnails;
        if (!thumbnails?.length) return null;

        // Получение размера миниатюры
        const thumbSize = getThumbnailSizeQuery(thumbnails, 400);
        if (!thumbSize.thumb) return null;

        // Локальное превью ещё не загруженного файла — blob-ссылка из
        // клиентской обработки (канон вложений сообщений)
        if (thumbSize.thumb._file instanceof File || thumbSize.thumb._file instanceof Blob) {
            // invariant: у локальной миниатюры есть blob-ссылка _url
            const localUrl = thumbSize.thumb._url;
            return typeof localUrl === "string" && localUrl ? localUrl : null;
        }

        // Без id хранилище не найдёт файл — обложки не будет
        if (data.id == null) return null;

        // Формируем ссылку через CacheManager
        return CacheManager.getMediaSrc({
            url: StorageUrl.forStorage(data.id, { size: thumbSize.thumb.width }),
            file_token: data.token,
            type: "image"
        });

    }

    /**
     * ***************************************************************************
     * Показывает обложку при её наличии, иначе — плейсхолдер с иконкой.
     * @param coverUrl - URL обложки (null — обложки нет).
     * ***************************************************************************
     */
    function showCover(coverUrl: string | null): void {

        const thumbImage = element.querySelector<HTMLImageElement>(":scope [data-thumbnail]");
        const placeholderImage = element.querySelector<HTMLElement>(":scope [data-placeholder]");
        if (!thumbImage || !placeholderImage) return;

        // Ошибка самой обложки уводит строку в плейсхолдер, а не в битую картинку
        thumbImage.onerror = () => showPlaceholder();

        if (coverUrl) {
            thumbImage.classList.remove("hidden");
            thumbImage.src = coverUrl;
            placeholderImage.classList.add("hidden");
        } else {
            showPlaceholder();
        }

    }

    /**
     * ***************************************************************************
     * Показывает плейсхолдер вместо обложки.
     * ***************************************************************************
     */
    function showPlaceholder(): void {

        const thumbImage = element.querySelector<HTMLImageElement>(":scope [data-thumbnail]");
        const placeholderImage = element.querySelector<HTMLElement>(":scope [data-placeholder]");
        thumbImage?.classList.add("hidden");
        placeholderImage?.classList.remove("hidden");

    }

    /**
     * ***************************************************************************
     * Обработчики.
     * ***************************************************************************
     */
    function actions(): void {

        // GestureController
        new GestureController(element, {
            threshold: 5,
            onContextMenu: (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!IsMobile.get()) {
                    audioContextMenuHandler(event, { initDownload });
                }
            },
            tap: {
                longTapTimeout: 500,
                onTap: async (event) => {
                    proccessPlayer(event);
                },
                onLongTap: (event) => {

                    // Если мобильная версия
                    if (IsMobile.get()) {
                        if (event.cancelable) event.preventDefault();
                        event.stopPropagation();
                        audioContextMenuHandler(event, { initDownload });
                    }

                }
            }
        });

    }

    /**
     * ***************************************************************************
     * Глобальные обработчики.
     * ***************************************************************************
     */
    function globalEvents(): void {

        // Ключ подписки — идентификатор вложения: рассылка идёт всем
        // подписчикам, компонент фильтрует состояние по trackId сам
        const playerCallback: AudioPlayerCallback = (info) => handlePlayerUpdate(info);
        if (window.audioPlayer) {
            window.audioPlayer.subscribe(String(current.id), playerCallback);
        }

    }

    /**
     * ***************************************************************************
     * Обработка данных от плеера.
     * ***************************************************************************
     */
    function handlePlayerUpdate(info: Partial<AudioPlayerState>): void {

        // Если играет наш трек
        if (info.trackId === current.id) {

            renderProgress(info);

            // Эквалайзер на обложке; на паузе полоски замирают
            if (eq) {
                eq.classList.remove("hidden");
                eq.classList.add("flex");
                eq.classList.toggle("paused", !info.isPlaying);
            }

        } else {
            // Если играет что-то другое или плеер закрыт
            resetUI();
        }

    }

    /**
     * ***************************************************************************
     * Метод для отрисовки прогресса в конкретном сообщении.
     * ***************************************************************************
     */
    function renderProgress(info: Partial<AudioPlayerState>): void {

        // currentTime опционален в событии — undefined нормализуем к null
        if (durationEl) durationEl.textContent = info.currentTime ?? null;

    }

    /**
     * ***************************************************************************
     * Сброс состояния.
     * ***************************************************************************
     */
    function resetUI(): void {

        // Прячем эквалайзер
        if (eq) {
            eq.classList.add("hidden");
            eq.classList.remove("flex");
        }

        const originalDuration = current.metadata?.original?.duration;
        if (originalDuration && durationEl) durationEl.textContent = formatTime(originalDuration);

    }

    /**
     * ***************************************************************************
     * Форматирование времени.
     * ***************************************************************************
     */
    function formatTime(seconds: number): string {
        if (!seconds) return "0:00";
        const min = Math.floor(seconds / 60);
        const sec = Math.floor(seconds % 60);
        return `${min}:${sec.toString().padStart(2, "0")}`;
    }

    /**
     * ***************************************************************************
     * Скачивание расшифрованного файла нативным загрузчиком платформы
     * (контекстное меню): у секретных чатов серверного хранилища нет.
     * ***************************************************************************
     */
    async function initDownload(): Promise<void> {

        // Файл ещё не принят (оригинал летит чанками) — скачивать нечего
        if (!(current._file instanceof File || current._file instanceof Blob)) return;

        PlatformBridge.downloadFile({
            file: current._file,
            file_name: current.file_name
        });

    }

    /**
     * ***************************************************************************
     * Логика запуска плеера.
     * ***************************************************************************
     */
    function proccessPlayer(event: Event): void {

        // Локальный файл (секретные чаты) ещё не принят: без _file и серверного
        // токена плееру нечего играть — ждём file::done
        if (!(current._file instanceof File || current._file instanceof Blob) && !current.token) return;

        // Если этот трек уже загружен в плеер — просто переключаем Play/Pause
        if (window.audioPlayer.audioData?.id === current.id) {
            window.audioPlayer.toggle();
        } else {

            // Иначе собираем плейлист из сообщения и запускаем.
            // Нормализуем: сервер отдаёт массив, локальные (temp/pending) — объект-мап.
            const attachments = normalizeAttachments(message.data?.attachments);
            playlist = attachments
                .filter(at => isKind("audio", at.mime_type || at.type))
                .map(at => ({
                    ...at,
                    // Контракт плеера требует строки — без имени оставляем пусто
                    author: at.author || at.metadata?.tags?.artist || message.data.display_name || "",
                    title: at.title || at.metadata?.tags?.title || at.file_name || ""
                }));

            // Текущий индекс трека
            const index = playlist.findIndex(item => item.id === current.id);

            // Запускаем плеер с плейлистом
            window.audioPlayer.play(playlist, null, { after: true }, index >= 0 ? index : 0);
        }

    }

    // Создаем DOM-элемент из шаблона
    const element = template();

    // Записываем ссылку на dom элемент
    if (!data.__domElements__) {
        data.__domElements__ = [];
    }
    data.__domElements__.push(element);

    // Функции обновления и чтения данных (хуки для загрузчика)
    data.__update__ = (next) => setup(next);
    data.__getData__ = () => current;

    // Устанавливаем начальные данные
    setup(data);

    // Прикрепляем обработчики событий
    actions();

    // Подписываемся на глобальный плеер
    globalEvents();

    // Возвращаем сам элемент для вставки в DOM
    return element;

}
