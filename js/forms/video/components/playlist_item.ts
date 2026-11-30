// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { CacheManager } from "../../../utils/cache_manager.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { getThumbnailSizeQuery } from "../../../utils/helpers/get_thumbnail_size_query.js";
import { Icons } from "../../../utils/icons.js";

// Импортируем forms
import { VideoPlaylistDetail } from "../../video-playlist-detail/index.js";

// Импортируем functions
import { openAuthor } from "../functions/open_author.js";

// Импортируем components
import { Overlay } from "../../../components/overlay/index.js";
import { createPopoverMenu } from "../../../components/overlay/popover_menu.js";

// Импортируем типы popover
import type { PopoverMenuItem } from "../../../components/overlay/popover_menu.js";
import { t } from "../../../utils/i18n/index.js";

// Импортируем типы
import { isPlaylistItem } from "../types.js";
import type { StoreEventName } from "../../../utils/store.js";
import type { Thumbnail } from "../../../utils/helpers/get_thumbnail_size_query.js";
import type { Video } from "../index.js";
import type { VideoPlaylist, VideoPlaylistTopVideo } from "../types.js";

/**
 * ***************************************************************************
 * createPlaylistItem - карточка плейлиста в списке.
 *
 * Медиа-зона всегда 16:9 (название карточек не прыгает): обложка
 * плейлиста, мозаика 2×2 из обложек первых видео, единственная обложка
 * видео либо иконка-заглушка. Счётчик доступных видео прячется при нуле.
 * Открытие содержимого подключается отдельной формой
 * (см. plans/VIDEO.md — решение 12).
 *
 * @param form - Экземпляр формы.
 * @param data - Данные плейлиста.
 * @returns Готовый DOM-элемент карточки.
 * ***************************************************************************
 */
export function createPlaylistItem(form: Video, data: VideoPlaylist): HTMLElement {

    // Записываем данные: setup обновляет карточку при событии стора
    let current = data;

    // Создаем DOM-элемент из шаблона
    const element = template();

    // Проставляем id элементу: по нему ScrollManager ищет якорь скролла
    if (data?.id) element.setAttribute("data-id", data.id);

    // Регистрируем DOM-копию строки в реестре стора
    form.playlistStore.registerDomElement(current.id, element);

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
     * Медиа-зона — всегда 16:9: обложка плейлиста, мозаика 2×2 из обложек
     * первых видео либо иконка-заглушка (слой выбирает renderMedia).
     * @returns DOM-элемент карточки.
     * ***************************************************************************
     */
    function template(): HTMLElement {

        // Ячейка мозаики: обложка видео либо плитка-заглушка с иконкой
        const cell = `
                <div data-cell class="relative overflow-hidden bg-[var(--border-color)]">
                    <img data-cell-img class="hidden absolute inset-0 w-full h-full object-cover" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false" />
                    <div data-cell-icon class="hidden absolute inset-0 items-center justify-center text-[var(--text-muted)]">
                        ${Icons.icon("player-play", { settings: { size: 20 } })?.outerHTML ?? ""}
                    </div>
                </div>`;

        // Слои медиа-зоны скрыты по умолчанию и переключаются парой
        // hidden/flex (grid) из JS: display-утилиты в разметку не кладутся
        return new DOMParser().parseFromString(`
            <div class="item flex flex-col gap-1 p-0 bg-[var(--second-bg)] cursor-pointer rounded-lg overflow-hidden transition-all duration-200 motion-reduce:transition-none motion-safe:hover:scale-[1.02] motion-safe:hover:shadow-md motion-safe:active:scale-[.99]">
                <div data-media class="relative w-full aspect-16/9 bg-[var(--border-color)]">
                    <img data-cover class="hidden absolute inset-0 w-full h-full object-cover" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false" />
                    <div data-grid class="hidden absolute inset-0 grid-cols-2 grid-rows-2 gap-0.5">${cell}${cell}${cell}${cell}</div>
                    <div data-placeholder class="hidden absolute inset-0 items-center justify-center text-[var(--text-muted)]">
                        ${Icons.icon("list", { settings: { size: 48 } })?.outerHTML ?? ""}
                    </div>
                    <span data-count class="absolute top-2 right-2 hidden px-1.5 py-0.5 text-[0.7rem] font-semibold text-white bg-black/60 rounded"></span>
                </div>
                <div class="flex flex-col gap-0 p-2 items-start">
                    <span data-name class="font-semibold truncate w-full"></span>
                    <span data-creator class="truncate w-full text-secondary text-sm hover:text-[var(--color-brand)] transition-colors cursor-pointer"></span>
                </div>
            </div>
        `, "text/html").querySelector<HTMLElement>(".item")!;

    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных.
     * @param next - Новые данные плейлиста.
     * ***************************************************************************
     */
    function setup(next: VideoPlaylist): void {

        try {

            // Сохраняем актуальные данные
            current = next;

            // Элементы карточки: invariant — все data-* селекторы из template()
            const name = element.querySelector<HTMLElement>(":scope [data-name]");
            const creator = element.querySelector<HTMLElement>(":scope [data-creator]");
            const count = element.querySelector<HTMLElement>(":scope [data-count]");

            // Медиа-зона: обложка плейлиста → сетка обложек видео → иконка
            renderMedia(next);

            // Счётчик видео: убирается при нуле (строка могла опустеть)
            if (count) {
                const value = next.items_count ?? 0;
                if (value > 0) {
                    count.classList.remove("hidden");
                    count.textContent = String(value);
                } else {
                    count.classList.add("hidden");
                }
            }

            // Отображаем данные
            if (name) name.textContent = next.name;
            if (creator) creator.textContent = next.created_display_name ?? "";

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * URL обложки плейлиста.
     * @param next - Данные плейлиста.
     * @returns URL обложки либо null, если обложки нет.
     * ***************************************************************************
     */
    function getCoverUrl(next: VideoPlaylist): string | null {

        if (!next.thumbnail) return null;

        // Получение размера миниатюры
        const thumbnails: Thumbnail[] | undefined = next.thumbnail.metadata?.thumbnails;
        const thumbSize = getThumbnailSizeQuery(thumbnails, 400);

        // Формируем ссылку через CacheManager
        return CacheManager.getMediaSrc({
            url: `${window.location.protocol}//${window.location.hostname}/api/v1/storage/${next.thumbnail.id}${thumbSize?.string}`,
            file_token: next.thumbnail.token,
            type: "image"
        });

    }

    /**
     * ***************************************************************************
     * URL превью обложки видео из мозаики карточки.
     * @param video - Видео из top_videos плейлиста.
     * @returns URL превью либо null, если обложки нет.
     * ***************************************************************************
     */
    function getTopVideoCoverUrl(video: VideoPlaylistTopVideo): string | null {

        const thumbnails = video.thumbnails;
        if (!thumbnails?.length) return null;

        // Получение размера миниатюры
        const thumbSize = getThumbnailSizeQuery(thumbnails, 200);

        // Формируем ссылку через CacheManager
        return CacheManager.getMediaSrc({
            url: `${window.location.protocol}//${window.location.hostname}/api/v1/storage/${video.document_id}${thumbSize.string}`,
            file_token: video.token,
            type: "image"
        });

    }

    /**
     * ***************************************************************************
     * Ячейка мозаики: обложка видео либо плитка-заглушка с иконкой.
     * @param cell - Ячейка сетки.
     * @param url - URL обложки видео (null — обложки нет).
     * ***************************************************************************
     */
    function fillCell(cell: HTMLElement, url: string | null): void {

        const image = cell.querySelector<HTMLImageElement>(":scope [data-cell-img]");
        const icon = cell.querySelector<HTMLElement>(":scope [data-cell-icon]");
        if (!image || !icon) return;

        // Плитка-заглушка: обложки нет — показываем иконку
        if (!url) {
            image.onerror = null;
            image.classList.add("hidden");
            icon.classList.remove("hidden");
            icon.classList.add("flex");
            return;
        }

        // Ошибка картинки уводит ячейку в плитку, а не в битую картинку
        image.onerror = () => {
            image.classList.add("hidden");
            icon.classList.remove("hidden");
            icon.classList.add("flex");
        };

        icon.classList.add("hidden");
        icon.classList.remove("flex");
        image.classList.remove("hidden");
        image.src = url;

    }

    /**
     * ***************************************************************************
     * Медиа-зона карточки: всегда 16:9, чтобы название не прыгало между
     * карточками. Приоритет: обложка плейлиста → мозаика 2×2 из обложек
     * первых видео (от двух обложек) → единственная обложка видео → иконка.
     * @param next - Данные плейлиста.
     * ***************************************************************************
     */
    function renderMedia(next: VideoPlaylist): void {

        const coverImage = element.querySelector<HTMLImageElement>(":scope [data-cover]");
        const grid = element.querySelector<HTMLElement>(":scope [data-grid]");
        const placeholder = element.querySelector<HTMLElement>(":scope [data-placeholder]");
        const cells = element.querySelectorAll<HTMLElement>(":scope [data-cell]");
        if (!coverImage || !grid || !placeholder) return;

        // Слои взаимоисключающие; display-утилита идёт парой с hidden
        const hideLayers = () => {
            coverImage.classList.add("hidden");
            grid.classList.add("hidden");
            grid.classList.remove("grid");
            placeholder.classList.add("hidden");
            placeholder.classList.remove("flex");
        };

        // Заглушка с большой иконкой: обложек нет ни у плейлиста, ни у видео
        const showPlaceholder = () => {
            hideLayers();
            placeholder.classList.remove("hidden");
            placeholder.classList.add("flex");
        };

        // Обложка во всю зону; ошибка загрузки уводит в иконку
        const showCover = (url: string) => {
            hideLayers();
            coverImage.onerror = () => showPlaceholder();
            coverImage.classList.remove("hidden");
            coverImage.src = url;
        };

        // ---------- ОБЛОЖКА ПЛЕЙЛИСТА ----------
        const coverUrl = getCoverUrl(next);
        if (coverUrl) {
            showCover(coverUrl);
            return;
        }
        // ---------- ОБЛОЖКА ПЛЕЙЛИСТА ----------

        // Обложки первых видео по позициям: без обложки — null (плитка)
        const covers = (next.top_videos ?? []).slice(0, 4).map((video) => getTopVideoCoverUrl(video));
        const filled = covers.filter((url): url is string => Boolean(url));

        // ---------- МОЗАИКА ВИДЕО ----------
        // От двух обложек — сетка 2×2; все четыре ячейки отрисовываются
        // всегда (без обложек — плитки-заглушки), 16:9 не «схлопывается»
        if (filled.length >= 2) {

            hideLayers();
            grid.classList.remove("hidden");
            grid.classList.add("grid");

            cells.forEach((cell, index) => fillCell(cell, covers[index] ?? null));
            return;
        }
        // ---------- МОЗАИКА ВИДЕО ----------

        // Единственная обложка видео — во всю зону
        const single = filled[0];
        if (single) {
            showCover(single);
            return;
        }

        // Обложек нет — иконка-фолбэк
        showPlaceholder();

    }

    /**
     * ***************************************************************************
     * Обработчики: открытие содержимого плейлиста.
     * ***************************************************************************
     */
    function actions(): void {

        // Клик по имени автора открывает его страницу и не должен
        // открывать плейлист
        const creatorElement = element.querySelector<HTMLElement>(":scope [data-creator]");
        creatorElement?.addEventListener("click", (event) => {
            event.stopPropagation();
            openAuthor(current.owner_id, current.created_display_name);
        });

        /**
         * ***************************************************************************
         * Открыть контекстное меню карточки: переход к автору.
         * ***************************************************************************
         */
        function openCardMenu(): void {

            // menu item
            const goToAuthor: PopoverMenuItem = {
                text: t("forms.video.context_menu.go_to_author"),
                iconName: "user",
                onClick: () => openAuthor(current.owner_id, current.created_display_name)
            };

            // Создание и открытие контекстного меню на карточке
            const contextMenu = new Overlay(createPopoverMenu([goToAuthor]), {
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

                    openCardMenu();

                }
            },
            onContextMenu: (event) => {

                event.preventDefault();

                // На мобильных долгое удержание порождает и contextmenu, и
                // долгий тап — меню открывает только один из них
                if (!IsMobile.get()) {

                    event.stopPropagation();
                    openCardMenu();

                }

            }
        });

        // Жест живёт до удаления строки — стор снимет подписки сам
        form.playlistStore.addItemSubscription(current.id, () => gestureController.destroy());

        // Открыть плейлист: meta карточки уходит в форму — без повторного
        // запроса списка плейлистов
        element.addEventListener("click", () => {
            new VideoPlaylistDetail({
                playlistId: current.id,
                playlist: current,
                options: { insertInto: form.content }
            });
        });

    }

    /**
     * ***************************************************************************
     * Подписка на обновление записи в сторе.
     * ***************************************************************************
     */
    function subscribeToUpdates(): void {

        // Событие обновления конкретной записи
        let itemUpdatedEvent: StoreEventName = `item::updated::${current.id}`;

        // Подписываемся на обновление
        let unsubscribe = form.playlistStore.on(itemUpdatedEvent, (payload) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (isPlaylistItem(payload)) setup(payload);

        });

        // Держим отписку в реестре стора: при удалении записи стор снимает
        // подписку сам (см. utils/store.ts — addItemSubscription)
        form.playlistStore.addItemSubscription(current.id, unsubscribe);

    }

}
