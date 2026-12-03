// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { CacheManager } from "../../../utils/cache_manager.js";
import { getThumbnailSizeQuery } from "../../../utils/helpers/get_thumbnail_size_query.js";

// Импортируем forms
import { MediaViewer } from "../../media-viewer/index.js";

// Импортируем handlers
import { moveItem } from "../handlers/move_item.js";
import { removeItem } from "../handlers/remove_item.js";

// Импортируем components
import { Buttons } from "../../../components/buttons.js";

// Импортируем типы
import { isVideoPlaylistItemRow } from "../types.js";
import type { StoreEventName } from "../../../utils/store.js";
import type { Thumbnail } from "../../../utils/helpers/get_thumbnail_size_query.js";
import type { MediaItem } from "../../media-viewer/types.js";
import type { VideoPlaylistDetail } from "../index.js";
import { t } from "../../../utils/i18n/index.js";
import type { VideoPlaylistItemRow } from "../types.js";

/**
 * ***************************************************************************
 * createVideoPlaylistItemRow - строка содержимого плейлиста в детальном просмотре.
 *
 * Карточка видео + панель действий (↑ / ↓ / убрать). Клик по медиа-зоне
 * открывает MediaViewer со списком плейлиста в позиционном порядке;
 * кнопки останавливают всплытие и двигают/удаляют строку.
 *
 * @param form - Экземпляр формы.
 * @param data - Строка содержимого.
 * @returns Готовый DOM-элемент строки.
 * ***************************************************************************
 */
export function createVideoPlaylistItemRow(form: VideoPlaylistDetail, data: VideoPlaylistItemRow): HTMLElement {

    // Записываем данные: setup обновляет строку при событии стора
    let current = data;

    // Создаем DOM-элемент из шаблона
    const element = template();

    // Картинка карточки: invariant — data-* селекторы есть в шаблоне
    const thumbImage = element.querySelector<HTMLImageElement>(`:scope [data-thumbnail]`);
    const placeholderImage = element.querySelector<HTMLImageElement>(`:scope [data-img-placeholder]`);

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
            <div class="item flex flex-col gap-1 p-0 bg-[var(--second-bg)] cursor-pointer rounded-lg overflow-hidden">
                <div data-media class="relative flex flex-col gap-0 self-center w-full h-full aspect-16/9">
                    <img data-thumbnail class="w-full h-full aspect-16/9 object-cover bg-[var(--second-bg)] z-1" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false" />
                    <div data-placeholder class="absolute w-full h-full aspect-16/9 bg-[var(--second-bg)] pointer-events-none">
                        <img data-img-placeholder class="absolute w-full h-full aspect-16/9 object-cover bg-[var(--second-bg)]" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false"/>
                    </div>
                </div>
                <div class="flex flex-col gap-0 p-2 items-start">
                    <span data-title class="font-semibold truncate w-full"></span>
                    <span data-creator class="truncate w-full text-secondary text-sm"></span>
                </div>
                <div class="flex flex-row gap-1 p-2 justify-end items-center">
                    ${Buttons.transparent({
                        shape: "circle",
                        attributes: [
                            "action-move-up",
                            { name: "title", value: t("forms.video_playlist_detail.position_up") },
                            { name: "aria-label", value: t("forms.video_playlist_detail.position_up") }
                        ],
                        icon: "chevron-up"
                    })}
                    ${Buttons.transparent({
                        shape: "circle",
                        attributes: [
                            "action-move-down",
                            { name: "title", value: t("forms.video_playlist_detail.position_down") },
                            { name: "aria-label", value: t("forms.video_playlist_detail.position_down") }
                        ],
                        icon: "chevron-down"
                    })}
                    ${Buttons.transparent({
                        shape: "circle",
                        attributes: [
                            "action-remove-item",
                            { name: "title", value: t("forms.video_playlist_detail.remove_item") },
                            { name: "aria-label", value: t("forms.video_playlist_detail.remove_item") }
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
    function setup(next: VideoPlaylistItemRow): void {

        try {

            // Сохраняем актуальные данные
            current = next;

            // Позиция обновляется — по ней сортируется список
            element.setAttribute("data-position", String(next.position));

            // Элементы карточки: invariant — все data-* из template()
            const title = element.querySelector<HTMLElement>(":scope [data-title]");
            const creator = element.querySelector<HTMLElement>(":scope [data-creator]");

            // Обложка: документ-обложка видео, иначе превью файла
            // Подложка обложки: размытый LQIP из метадаты источника обложки
            // виден сразу и прячется после её загрузки
            const lqipUrl = (next.video.thumbnail ?? next.video.file)?.metadata?.placeholder;
            const lqipImage = element.querySelector<HTMLImageElement>(`:scope [data-img-placeholder]`);
            if (lqipUrl && lqipImage) lqipImage.src = lqipUrl;

            showCover(getCoverUrl(next));

            // Отображаем данные
            if (title) title.textContent = next.video.title;
            if (creator) creator.textContent = next.video.created_display_name ?? "";

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * URL обложки видео строки: документ-обложка (при пустых превью — оригинал)
     * либо превью файла.
     * @param next - Данные строки.
     * @returns URL обложки либо null (превью нет — остаётся заглушка).
     * ***************************************************************************
     */
    function getCoverUrl(next: VideoPlaylistItemRow): string | null {

        // Приоритет — документ-обложка (может быть выбран вручную)
        const source = next.video.thumbnail ?? (next.video.file ? {
            id: next.video.file.id,
            token: next.video.file.token,
            metadata: next.video.file.metadata
        } : null);

        if (!source?.id) return null;

        // Получение размера миниатюры
        const thumbnails: Thumbnail[] | undefined = source.metadata?.thumbnails;

        // Превью нет: документ-обложка показывается оригиналом, а кадр видео
        // оригиналом-картинки не является — остаётся заглушка
        if (!thumbnails?.length && !next.video.thumbnail) return null;

        const thumbSize = getThumbnailSizeQuery(thumbnails, 400);

        // Формируем ссылку через CacheManager
        return CacheManager.getMediaSrc({
            url: `${window.location.protocol}//${window.location.hostname}/api/v1/storage/${source.id}${thumbSize?.string}`,
            file_token: source.token,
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

            // Плейсхолдер с LQIP остаётся под обложкой и прячется
            // после её загрузки
            thumbImage.onload = () => placeholderImage.classList.add("hidden");
            thumbImage.src = coverUrl;

        } else {
            showPlaceholder();
        }

    }

    /**
     * ***************************************************************************
     * Показывает плейсхолдер вместо картинки карточки.
     * ***************************************************************************
     */
    function showPlaceholder(): void {

        thumbImage?.classList.add("hidden");
        placeholderImage?.classList.remove("hidden");

    }

    /**
     * ***************************************************************************
     * Обработчики: просмотрщик видео и действия над строкой.
     * ***************************************************************************
     */
    function actions(): void {

        // Открыть просмотрщик: список плейлиста в позиционном порядке
        element.addEventListener("click", () => {

            // Клик по строке без файла — не открываем
            const currentFile = current.video.file;
            if (!currentFile?.token || !currentFile.mime_type) return;

            // Список медиа: строки в порядке позиций, только видео с файлом.
            // invariant: id в MediaItem — id ДОКУМЕНТА: просмотрщик строит
            // по нему адрес /api/v1/storage/<id> и токен обязан ему
            // принадлежать (иначе 403 Document Mismatch)
            const media: MediaItem[] = [];

            for (const row of form.store.getAll().sort((a, b) => a.position - b.position)) {

                const file = row.video.file;
                if (!file?.id || !file.token || !file.mime_type) continue;

                const item: MediaItem = { id: file.id, mime_type: file.mime_type, token: file.token };
                if (file.metadata) item.metadata = file.metadata;
                media.push(item);

            }

            // Находим индекс элемента, на который кликнули
            const startIndex = media.findIndex((item) => item.id === currentFile.id);

            // Открываем просмотрщик
            new MediaViewer({
                media: media,
                options: {
                    startIndex: startIndex !== -1 ? startIndex : 0
                }
            });

        });

        // Переместить вверх: всплытие клика не доходит до просмотрщика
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
     * Подписка на обновление строки в сторе.
     * ***************************************************************************
     */
    function subscribeToUpdates(): void {

        // Событие обновления конкретной строки
        let itemUpdatedEvent: StoreEventName = `item::updated::${current.id}`;

        // Подписываемся на обновление
        let unsubscribe = form.store.on(itemUpdatedEvent, (payload) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (isVideoPlaylistItemRow(payload)) setup(payload);

        });

        // Держим отписку в реестре стора: при удалении строки стор снимает
        // подписку сам (см. utils/store.ts — addItemSubscription)
        form.store.addItemSubscription(current.id, unsubscribe);

    }

}
