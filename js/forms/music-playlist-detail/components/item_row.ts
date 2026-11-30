// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { CacheManager } from "../../../utils/cache_manager.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { getThumbnailSizeQuery } from "../../../utils/helpers/get_thumbnail_size_query.js";
import { applyDurationLabel } from "../../../utils/media/apply_duration_label.js";
import { shareDocuments } from "../../../utils/messages/share_documents.js";

// Импортируем handlers
import { moveItem } from "../handlers/move_item.js";
import { removeItem } from "../handlers/remove_item.js";

// Импортируем functions
import { toPlayerMetadata } from "../../music/functions/play_queue.js";

// Импортируем components
import { Buttons } from "../../../components/buttons.js";
import { Icons } from "../../../utils/icons.js";
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем типы
import { isMusicPlaylistItemRow } from "../types.js";
import type { AudioPlayerTrack } from "../../../utils/audio/audio_player.js";
import type { StoreEventName } from "../../../utils/store.js";
import type { Thumbnail } from "../../../utils/helpers/get_thumbnail_size_query.js";
import type { MusicPlaylistDetail } from "../index.js";
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import { t } from "../../../utils/i18n/index.js";
import type { MusicPlaylistItemRow } from "../types.js";

/**
 * ***************************************************************************
 * createMusicPlaylistItemRow - строка содержимого музыкального плейлиста.
 *
 * Строка трека + панель действий (↑ / ↓ / убрать). Клик по строке
 * ставит в плеер всю содержимое плейлиста в позиционном порядке;
 * кнопки останавливают всплытие и двигают/удаляют строку.
 *
 * @param form - Экземпляр формы.
 * @param data - Строка содержимого.
 * @returns Готовый DOM-элемент строки.
 * ***************************************************************************
 */
export function createMusicPlaylistItemRow(form: MusicPlaylistDetail, data: MusicPlaylistItemRow): HTMLElement {

    // Записываем данные: setup обновляет строку при событии стора
    let current = data;

    // Создаем DOM-элемент из шаблона
    const element = template();

    // Картинка строки: invariant — data-* селекторы есть в шаблоне
    const thumbImage = element.querySelector<HTMLImageElement>(`:scope [data-thumbnail]`);
    const placeholderImage = element.querySelector<HTMLElement>(`:scope [data-placeholder]`);
    const durationEl = element.querySelector<HTMLElement>(":scope [data-duration]");

    // Проставляем id и позицию: id — якорь скролла, позиция — сортировка
    if (data?.id) element.setAttribute("data-id", data.id);
    element.setAttribute("data-position", String(data.position));

    // Регистрируем DOM-копию строки в реестре стора
    form.store.registerDomElement(current.id, element);

    // Устанавливаем начальные данные
    setup(current);

    // Прикрепляем обработчики событий
    actions();

    // Подписываем на обновление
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

        // invariant: шаблон выше — наши строки, .item в нём всегда есть
        return new DOMParser().parseFromString(`
            <div class="item flex flex-row gap-2 p-1 items-center  hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)] cursor-pointer rounded-lg">
                <div data-media class="relative w-12 h-12 shrink-0 rounded-lg overflow-hidden bg-[var(--second-bg)]">
                    <img data-thumbnail class="hidden w-full h-full object-cover" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false" />
                    <div data-placeholder class="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                        ${Icons.icon("music")?.outerHTML ?? ""}
                    </div>
                </div>
                <div class="flex flex-col gap-0 justify-center min-w-0 flex-1">
                    <span data-title class="font-semibold truncate"></span>
                    <span data-artist class="text-sm text-secondary truncate"></span>
                </div>
                <span data-duration class="text-muted text-xs shrink-0"></span>
                <div class="flex flex-row gap-1 shrink-0 items-center">
                    ${Buttons.transparent({
                        shape: "circle",
                        attributes: [
                            "action-move-up",
                            { name: "title", value: t("forms.music_playlist_detail.position_up") },
                            { name: "aria-label", value: t("forms.music_playlist_detail.position_up") }
                        ],
                        icon: "chevron-up"
                    })}
                    ${Buttons.transparent({
                        shape: "circle",
                        attributes: [
                            "action-move-down",
                            { name: "title", value: t("forms.music_playlist_detail.position_down") },
                            { name: "aria-label", value: t("forms.music_playlist_detail.position_down") }
                        ],
                        icon: "chevron-down"
                    })}
                    ${Buttons.transparent({
                        shape: "circle",
                        attributes: [
                            "action-remove-item",
                            { name: "title", value: t("forms.music_playlist_detail.remove_item") },
                            { name: "aria-label", value: t("forms.music_playlist_detail.remove_item") }
                        ],
                        icon: "minus"
                    })}
                </div>
            </div>
        `, "text/html").querySelector<HTMLElement>(".item")!;

    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных.
     * @param next - Новые данные строки.
     * ***************************************************************************
     */
    function setup(next: MusicPlaylistItemRow): void {

        try {

            // Сохраняем актуальные данные
            current = next;

            // Позиция обновляется — по ней сортируется список
            element.setAttribute("data-position", String(next.position));

            // Элементы строки: invariant — все data-* из template()
            const title = element.querySelector<HTMLElement>(":scope [data-title]");
            const artist = element.querySelector<HTMLElement>(":scope [data-artist]");

            // Теги файла — первоисточник названия/исполнителя, фолбэк — поля записи
            const track = next.track;
            const tags = track.file?.metadata?.tags;

            // Обложка: превью встроенной картинки альбома из metadata.thumbnails
            showCover(getCoverUrl(next));

            // Длительность из метадаты (бейдж прячется, если её нет)
            applyDurationLabel(durationEl, durationMetadata(next));

            // Отображаем данные
            if (title) title.textContent = tags?.title ?? track.title ?? "";
            if (artist) artist.textContent = tags?.artist ?? track.artist ?? "";

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * URL обложки трека строки: превью из metadata.thumbnails по ширине.
     * @param next - Данные строки.
     * @returns URL обложки либо null, если обложки нет.
     * ***************************************************************************
     */
    function getCoverUrl(next: MusicPlaylistItemRow): string | null {

        const file = next.track.file;
        if (!file?.id || !file.token) return null;

        const thumbnails = file.metadata?.thumbnails;
        if (!thumbnails?.length) return null;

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
     * Показывает плейсхолдер вместо картинки строки.
     * ***************************************************************************
     */
    function showPlaceholder(): void {

        thumbImage?.classList.add("hidden");
        placeholderImage?.classList.remove("hidden");

    }

    /**
     * ***************************************************************************
     * Обработчики: очередь плеера и действия над строкой.
     * ***************************************************************************
     */
    function actions(): void {

        // Клик по строке: содержимое плейлиста уходит в плеер очередью
        // в позиционном порядке
        element.addEventListener("click", () => playQueue());

        /**
         * ***************************************************************************
         * Открыть контекстное меню строки: поделиться треком.
         * ***************************************************************************
         */
        function openRowMenu(): void {

            // menu item: поделиться треком — сообщением с вложением в каналы
            const share: PopoverMenuItem = {
                text: t("forms.music.context_menu.share"),
                iconName: "share",
                onClick: () => shareDocuments(form.content, current.track.file?.id ? [current.track.file.id] : [], {
                    success: t("forms.music.toasts.share_success"),
                    not_found: t("forms.music.toasts.share_document_not_found")
                })
            };

            // Создание и открытие контекстного меню на строке
            const contextMenu = new Overlay(createPopoverMenu([share]), {
                type: "popover",
                targetNode: element,
                targetNodeDirection: "bottom"
            });

            // Открываем меню
            contextMenu.open();

        }

        // Жест: правый клик (ПК) и долгий тап (мобильные) — одно меню
        const gestureController = new GestureController(element, {
            tap: {
                longTapTimeout: 500,
                onLongTap: (event) => {

                    // Долгий тап — мобильное меню; на ПК то же делает правый клик
                    if (!IsMobile.get()) return;
                    if (event.cancelable) event.preventDefault();

                    openRowMenu();

                }
            },
            onContextMenu: (event) => {

                event.preventDefault();

                // На мобильных долгое удержание порождает и contextmenu, и
                // долгий тап — меню открывает только один из них
                if (!IsMobile.get()) {

                    event.stopPropagation();
                    openRowMenu();

                }

            }
        });

        // Жест живёт до удаления строки — стор снимет подписки сам
        form.store.addItemSubscription(current.id, () => gestureController.destroy());

        // Переместить вверх: всплытие клика не доходит до очереди
        const moveUp = element.querySelector<HTMLElement>(":scope [action-move-up]");
        moveUp?.addEventListener("click", (event) => {
            event.stopPropagation();
            void moveItem(form, current, -1);
        });

        // Переместить вниз
        const moveDown = element.querySelector<HTMLElement>(":scope [action-move-down]");
        moveDown?.addEventListener("click", (event) => {
            event.stopPropagation();
            void moveItem(form, current, 1);
        });

        // Убрать из плейлиста
        const remove = element.querySelector<HTMLElement>(":scope [action-remove-item]");
        remove?.addEventListener("click", (event) => {
            event.stopPropagation();
            void removeItem(form, current);
        });

    }

    /**
     * ***************************************************************************
     * Запуск воспроизведения содержимого плейлиста: строки в позиционном
     * порядке становятся очередью глобального плеера. Повторный клик по
     * играющему треку переключает паузу.
     * ***************************************************************************
     */
    function playQueue(): void {

        const currentFile = current.track.file;

        // Этот же трек уже играет — переключаем Play/Pause
        if (currentFile?.id && window.audioPlayer.audioData?.id === currentFile.id) {
            void window.audioPlayer.toggle();
            return;
        }

        // Список строк в порядке позиций
        const rows = form.store.getAll().slice().sort((a, b) => a.position - b.position);

        // Контракт трека плеера: id — id документа, token — доступ к файлу
        const tracks: AudioPlayerTrack[] = [];

        for (const row of rows) {

            const file = row.track.file;
            if (!file?.id || !file.token) continue;

            const tags = file.metadata?.tags;
            const track: AudioPlayerTrack = {
                id: file.id,
                token: file.token,
                title: tags?.title ?? row.track.title ?? undefined,
                author: tags?.artist ?? row.track.artist ?? undefined
            };

            // Метадата (обложка, волна, теги) — по ним плеер рисует
            // картинку и осциллограмму
            const metadata = toPlayerMetadata(file);
            if (metadata) track.metadata = metadata;

            tracks.push(track);

        }

        // Стартовый индекс — кликнутая строка; если её нет — первая
        const index = Math.max(0, tracks.findIndex((track) => track.id === currentFile?.id));

        // Запуск очереди
        void window.audioPlayer.play(tracks, null, { after: true }, index);

    }

    /**
     * ***************************************************************************
     * Подписка на обновление строки в сторе.
     * ***************************************************************************
     */
    function subscribeToUpdates(): void {

        // Событие обновления конкретной строки
        let itemUpdatedEvent: StoreEventName = `item::updated::${current.id}`;

        // Подписываемся на обновление
        let unsubscribe = form.store.on(itemUpdatedEvent, (payload) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (isMusicPlaylistItemRow(payload)) setup(payload);

        });

        // Держим отписку в реестре стора: при удалении строки стор снимает
        // подписку сам (см. utils/store.ts — addItemSubscription)
        form.store.addItemSubscription(current.id, unsubscribe);

    }

}

/**
 * ***************************************************************************
 * Метадата длительности для бейджа строки: форма приводится к контракту
 * applyDurationLabel (null-duration нормализуется, null-блок убирается).
 * @param row - Данные строки.
 * @returns Метадата с длительностью либо undefined (бейдж спрячется).
 * ***************************************************************************
 */
function durationMetadata(row: MusicPlaylistItemRow): { original: { duration: string | number | null } } | undefined {

    const original = row.track.file?.metadata?.original;
    if (!original) return undefined;

    return { original: { duration: original.duration ?? null } };

}
