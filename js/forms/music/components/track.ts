// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { CacheManager } from "../../../utils/cache_manager.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { getThumbnailSizeQuery } from "../../../utils/helpers/get_thumbnail_size_query.js";
import { applyDurationLabel } from "../../../utils/media/apply_duration_label.js";
import { shareDocuments } from "../../../utils/messages/share_documents.js";

// Импортируем components
import { Icons } from "../../../utils/icons.js";
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем forms
import { MusicTrackSettings } from "../../music-track-settings/index.js";
import { MusicPlaylistPicker } from "../../music-playlist-picker/index.js";

// Импортируем functions
import { playTrackQueue } from "../functions/play_queue.js";
import { openAuthor } from "../functions/open_author.js";

// Импортируем типы
import type { AudioPlayerCallback } from "../../../utils/audio/audio_player.js";
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import type { StoreEventName } from "../../../utils/store.js";
import type { Music } from "../index.js";
import { isMusicTrack } from "../types.js";
import type { MusicTrack } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Метадата длительности для бейджа строки: форма приводится к контракту
 * applyDurationLabel (null-duration нормализуется, null-блок убирается).
 * @param track - Данные трека.
 * @returns Метадата с длительностью либо undefined (бейдж спрячется).
 * ***************************************************************************
 */
function durationMetadata(track: MusicTrack): { original: { duration: string | number | null } } | undefined {

    const original = track.file?.metadata?.original;
    if (!original) return undefined;

    return { original: { duration: original.duration ?? null } };

}

/**
 * ***************************************************************************
 * createTrackRow - строка трека в списке раздела «Музыка».
 *
 * Состояния: обложка (превью из metadata.thumbnails) или
 * плейсхолдер с иконкой, длительность, реакция на глобальный плеер
 * (живой эквалайзер на обложке и текущее время в бейдже).
 *
 * Клик по строке передаёт всю вкладку в плеер как очередь
 * (см. functions/play_queue.ts).
 *
 * @param form - Экземпляр формы.
 * @param data - Данные трека.
 * @returns Готовый DOM-элемент строки.
 * ***************************************************************************
 */
export function createTrackRow(form: Music, data: MusicTrack): HTMLElement {

    // Записываем данные: setup обновляет строку при событии стора
    let current = data;

    // Подписка на глобальный плеер
    let playerCallback: AudioPlayerCallback | null = null;

    // Жест контекстного меню (правый клик / долгий тап)
    let gestureController: GestureController | null = null;

    // Создаем DOM-элемент из шаблона
    const element = template();

    // Картинка строки: invariant — все data-* селекторы есть в шаблоне
    const thumbImage = element.querySelector<HTMLImageElement>(`:scope [data-thumbnail]`);
    const placeholderImage = element.querySelector<HTMLElement>(`:scope [data-placeholder]`);
    const durationEl = element.querySelector<HTMLElement>(":scope [data-duration]");
    const eq = element.querySelector<HTMLElement>(":scope [data-eq]");

    // Проставляем id элементу: по нему ScrollManager ищет якорь скролла
    if (data?.id) element.setAttribute("data-id", data.id);

    // Регистрируем DOM-копию строки в реестре стора
    form.trackStore.registerDomElement(current.id, element);

    // Отписка от глобального плеера при удалении строки: стор зовёт её
    // в item::removed и removeAll (канон channel-profile/строк аудио)
    current.__destroy__ = () => destroy();

    // Устанавливаем начальные данные
    setup(current);

    // Прикрепляем обработчики событий
    actions();

    // Подписываемся на глобальный плеер
    subscribeToPlayer();

    // Подписываемся на обновление строки в сторе
    subscribeToUpdates();

    // Возвращаем сам элемент для вставки в DOM
    return element;

    /**
     * ***************************************************************************
     * Шаблон элемента: DOMParser создаёт DOM без innerHTML.
     * @returns DOM-элемент строки.
     * ***************************************************************************
     */
    function template(): HTMLElement {

        return new DOMParser().parseFromString(`
            <div class="item audio flex flex-row items-center w-full gap-2 p-1 rounded-lg hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)] cursor-pointer">
                <div data-media class="relative w-12 h-12 shrink-0 rounded-lg overflow-hidden bg-[var(--second-bg)]">
                    <img data-thumbnail class="hidden w-full h-full object-cover" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false" />
                    <div data-placeholder class="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                        ${Icons.icon("music")?.outerHTML ?? ""}
                    </div>
                    <div data-eq class="hidden absolute bottom-0 w-full h-full justify-center items-end gap-0.5 px-1 py-1 rounded bg-black/55">
                        <span></span><span></span><span></span><span></span><span></span>
                    </div>
                    <div data-progress-wrap class="absolute inset-0 z-2 pointer-events-none"></div>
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
     * @param next - Новые данные трека.
     * ***************************************************************************
     */
    function setup(next: MusicTrack): void {

        try {

            // Сохраняем актуальные данные
            current = next;

            // Текстовые узлы входят в шаблон строки
            const title = element.querySelector<HTMLElement>(":scope [data-title]");
            const artist = element.querySelector<HTMLElement>(":scope [data-artist]");

            // Теги файла — первоисточник названия/исполнителя, фолбэк — поля записи
            const tags = next.file?.metadata?.tags;

            if (title) title.textContent = tags?.title ?? next.title ?? "";
            if (artist) artist.textContent = tags?.artist ?? next.artist ?? "";

            // Длительность из метадаты (бейдж прячется, если её нет)
            applyDurationLabel(durationEl, durationMetadata(next));

            // Обложка: превью встроенной картинки альбома из metadata.thumbnails
            showCover(getCoverUrl(next));

        } catch (error) {
            Logger.error("[app][music][track-row]:", error);
        }

    }

    /**
     * ***************************************************************************
     * URL обложки трека: превью из metadata.thumbnails по ширине.
     * @param next - Данные трека.
     * @returns URL обложки либо null, если обложки нет.
     * ***************************************************************************
     */
    function getCoverUrl(next: MusicTrack): string | null {

        // Обложка живёт в metadata файла (её обработал сервер)
        const file = next.file;
        const thumbnails = file?.metadata?.thumbnails;
        if (!thumbnails?.length) return null;

        // Локальное превью ещё не загруженного файла — blob-ссылка из
        // клиентской обработки (канон вложений сообщений)
        const localThumb = thumbnails.find((thumb) => thumb._url);
        if (localThumb?._url) return String(localThumb._url);

        if (!file?.id || !file.token) return null;

        // Получение размера миниатюры
        const thumbSize = getThumbnailSizeQuery(thumbnails, 400);

        // Формируем ссылку через CacheManager
        return CacheManager.getMediaSrc({
            url: `${window.location.protocol}//${window.location.hostname}/api/v1/storage/${file.id}${thumbSize?.string}`,
            file_token: file.token,
            type: "image"
        });

    }

    /**
     * ***************************************************************************
     * Показывает обложку при её наличии, иначе — плейсхолдер.
     * @param coverUrl - URL обложки (null — обложки нет).
     * ***************************************************************************
     */
    function showCover(coverUrl: string | null): void {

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

        thumbImage?.classList.add("hidden");
        placeholderImage?.classList.remove("hidden");

    }

    /**
     * ***************************************************************************
     * Обработчики: запуск очереди вкладки и контекстное меню строки.
     * ***************************************************************************
     */
    function actions(): void {

        // Клик по строке: вся вкладка становится очередью глобального плеера
        element.addEventListener("click", () => {

            // Строка идущей загрузки не воспроизводится — файла ещё нет
            if (current.is_pending) return;

            playTrackQueue(form, current);
        });

        /**
         * ***************************************************************************
         * Открыть контекстное меню строки: автор, добавление в плейлист,
         * настройки трека.
         * ***************************************************************************
         */
        function openTrackMenu(): void {

            // Над строкой идущей загрузки меню не открываем: настройки,
            // шаринг и плейлисты требуют сохранённую запись
            if (current.is_pending) return;

            // Определение списка элементов меню
            const menuItems: PopoverMenuItem[] = [];

            // menu item: переход на страницу автора трека
            const goToAuthor: PopoverMenuItem = {
                text: t("forms.music.context_menu.go_to_author"),
                iconName: "user",
                onClick: () => openAuthor(current.owner_id, current.created_display_name)
            };

            // menu item: добавление трека в музыкальный плейлист
            const addToPlaylist: PopoverMenuItem = {
                text: t("forms.music.context_menu.add_to_playlist"),
                iconName: "List",
                onClick: () => new MusicPlaylistPicker({ trackId: current.id, options: { insertInto: form.content } })
            };

            // menu item: поделиться треком — сообщением с вложением в каналы
            const share: PopoverMenuItem = {
                text: t("forms.music.context_menu.share"),
                iconName: "share",
                onClick: () => shareDocuments(form.content, current.file?.id ? [current.file.id] : [], {
                    success: t("forms.music.toasts.share_success"),
                    not_found: t("forms.music.toasts.share_document_not_found")
                })
            };

            // menu item: настройки трека
            const settings: PopoverMenuItem = {
                text: t("forms.music.context_menu.track_settings"),
                iconName: "Settings",
                onClick: () => new MusicTrackSettings({ trackId: current.id, options: { insertInto: form.content } })
            };

            menuItems.push(goToAuthor);
            menuItems.push(addToPlaylist);
            menuItems.push(share);
            menuItems.push(settings);

            // Создание и открытие контекстного меню на строке
            const contextMenu = new Overlay(createPopoverMenu(menuItems), {
                type: "popover",
                targetNode: element,
                targetNodeDirection: "bottom"
            });

            // Открываем меню
            contextMenu.open();

        }

        // Жест: правый клик (ПК) и долгий тап (мобильные) — одно меню
        gestureController = new GestureController(element, {
            tap: {
                longTapTimeout: 500,
                onLongTap: (event) => {

                    // Долгий тап — мобильное меню; на ПК то же делает правый клик
                    if (!IsMobile.get()) return;
                    if (event.cancelable) event.preventDefault();

                    openTrackMenu();

                }
            },
            onContextMenu: (event) => {

                event.preventDefault();

                // На мобильных долгое удержание порождает и contextmenu, и
                // долгий тап — меню открывает только один из них
                if (!IsMobile.get()) {

                    event.stopPropagation();
                    openTrackMenu();

                }

            }
        });

    }

    /**
     * ***************************************************************************
     * Подписка на глобальный плеер: эквалайзер активного трека.
     * Ключ подписки — id документа (в нём плеер сверяет активность строк).
     * ***************************************************************************
     */
    function subscribeToPlayer(): void {

        playerCallback = (info) => {

            const fileId = current.file?.id;

            // Наш трек в плеере — эквалайзер на обложке и текущее время в
            // бейдже; на паузе полоски замирают вместе с треком
            if (fileId && info.trackId === fileId) {

                if (eq) {
                    eq.classList.remove("hidden");
                    eq.classList.add("flex");
                    eq.classList.toggle("paused", !info.isPlaying);
                }

                if (durationEl && info.currentTime) {
                    durationEl.classList.remove("hidden");
                    durationEl.textContent = info.currentTime;
                }

                return;

            }

            // В плеере другой трек — прячем эквалайзер и возвращаем длительность
            if (eq) {
                eq.classList.add("hidden");
                eq.classList.remove("flex");
            }
            applyDurationLabel(durationEl, durationMetadata(current));

        };

        if (window.audioPlayer) {
            window.audioPlayer.subscribe(String(current.file?.id ?? current.id), playerCallback);
        }

    }

    /**
     * ***************************************************************************
     * Отписка от глобального плеера (вызывает стор в item::removed).
     * ***************************************************************************
     */
    function destroy(): void {

        // Жест контекстного меню больше не нужен
        gestureController?.destroy();
        gestureController = null;

        const callback = playerCallback;
        if (window.audioPlayer && callback) {
            window.audioPlayer.unsubscribe(String(current.file?.id ?? current.id), callback);
        }
        playerCallback = null;

    }

    /**
     * ***************************************************************************
     * Подписка на обновление строки в сторе.
     * ***************************************************************************
     */
    function subscribeToUpdates(): void {

        // Событие обновления конкретной записи
        let itemUpdatedEvent: StoreEventName = `item::updated::${current.id}`;

        // Подписываемся на обновление
        let unsubscribe = form.trackStore.on(itemUpdatedEvent, (payload) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (isMusicTrack(payload)) setup(payload);

        });

        // Держим отписку в реестре стора: при удалении записи стор снимает
        // подписку сам (см. utils/store.ts — addItemSubscription)
        form.trackStore.addItemSubscription(current.id, unsubscribe);

    }

}
