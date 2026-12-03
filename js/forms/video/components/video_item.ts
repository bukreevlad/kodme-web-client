// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { CacheManager } from "../../../utils/cache_manager.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { getThumbnailSizeQuery } from "../../../utils/helpers/get_thumbnail_size_query.js";
import { applyDurationLabel } from "../../../utils/media/apply_duration_label.js";

// Импортируем forms
import { MediaViewer } from "../../media-viewer/index.js";

// Импортируем functions
import { openAuthor } from "../functions/open_author.js";

// Импортируем components
import { openCardMenu } from "./video_item_context_menu.js";

// Импортируем типы
import { isVideoItem } from "../types.js";
import type { StoreEventName } from "../../../utils/store.js";
import type { Thumbnail } from "../../../utils/helpers/get_thumbnail_size_query.js";
import type { MediaItem } from "../../media-viewer/types.js";
import type { Video } from "../index.js";
import type { VideoItem } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * createVideoItem - карточка загруженного видео в списке.
 *
 * Состояния: обложка (документ-обложка либо превью самого файла) или
 * плейсхолдер, бейдж длительности. Карточка кликабельна: открывает
 * просмотрщик MediaViewer со списком текущей вкладки (лист prev/next
 * идёт по загруженным видео, качества — из metadata.renditions).
 *
 * @param form - Экземпляр формы.
 * @param data - Данные видео.
 * @returns Готовый DOM-элемент карточки.
 * ***************************************************************************
 */
export function createVideoItem(form: Video, data: VideoItem): HTMLElement {

    // Записываем данные: setup обновляет карточку при событии стора
    let current = data;

    // Создаем DOM-элемент из шаблона
    const element = template();

    // Картинка карточки: invariant — оба data-* селектора есть в шаблоне
    const thumbImage = element.querySelector<HTMLImageElement>(`:scope [data-thumbnail]`);
    const placeholderImage = element.querySelector<HTMLImageElement>(`:scope [data-img-placeholder]`);

    // Проставляем id элементу: по нему ScrollManager ищет якорь скролла
    if (data?.id) element.setAttribute("data-id", data.id);

    // Регистрируем DOM-копию строки в реестре стора
    form.videoStore.registerDomElement(current.id, element);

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
     * @returns DOM-элемент карточки.
     * ***************************************************************************
     */
    function template(): HTMLElement {

        // Плейсхолдер без обложки — чистая поверхность; бейдж длительности
        // прячется applyDurationLabel, если длительность неизвестна
        return new DOMParser().parseFromString(`
            <div class="item flex flex-col gap-1 p-0 bg-[var(--second-bg)] cursor-pointer rounded-lg overflow-hidden transition-all duration-200 motion-reduce:transition-none motion-safe:hover:scale-[1.02] motion-safe:hover:shadow-md motion-safe:active:scale-[.99]">
                <div data-media class="relative flex flex-col gap-0 self-center w-full h-full aspect-16/9">
                    <img data-thumbnail class="w-full h-full aspect-16/9 object-cover bg-[var(--second-bg)] z-1" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false" />
                    <div data-placeholder class="absolute w-full h-full aspect-16/9 bg-[var(--second-bg)] pointer-events-none">
                        <img data-img-placeholder class="absolute w-full h-full aspect-16/9 object-cover bg-[var(--second-bg)]" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" draggable="false"/>
                    </div>
                    <span data-duration class="absolute bottom-2 right-2 hidden px-1.5 py-0.5 text-[0.7rem] font-semibold text-white bg-black/60 rounded"></span>
                    <div data-progress-wrap class="absolute inset-0 z-3 pointer-events-none"></div>
                </div>
                <div class="flex flex-col gap-0 p-2 items-start">
                    <span data-title class="font-semibold truncate w-full"></span>
                    <span data-creator class="truncate w-full text-secondary text-sm hover:text-[var(--color-brand)] transition-colors cursor-pointer"></span>
                </div>
            </div>
        `, "text/html").querySelector<HTMLElement>(".item")!;

    }

    /**
     * ***************************************************************************
     * Установка/Перерисовка данных.
     * @param next - Новые данные видео.
     * ***************************************************************************
     */
    function setup(next: VideoItem): void {

        try {

            // Сохраняем актуальные данные
            current = next;

            // Элементы карточки: invariant — все data-* селекторы из template()
            const title = element.querySelector<HTMLElement>(":scope [data-title]");
            const creator = element.querySelector<HTMLElement>(":scope [data-creator]");
            const duration = element.querySelector<HTMLElement>(":scope [data-duration]");

            // Обложка: документ-обложка, иначе превью самого файла
            // Подложка обложки: размытый LQIP из метадаты источника обложки
            // виден сразу и прячется после её загрузки
            const lqipUrl = (next.thumbnail ?? next.file)?.metadata?.placeholder;
            const lqipImage = element.querySelector<HTMLImageElement>(`:scope [data-img-placeholder]`);
            if (lqipUrl && lqipImage) lqipImage.src = lqipUrl;

            showCover(getCoverUrl(next));

            // Бейдж длительности (прячется, если длительность неизвестна)
            applyDurationLabel(duration, next.file?.metadata ?? undefined);

            // Отображаем данные
            if (title) title.textContent = next.title;
            if (creator) creator.textContent = next.created_display_name ?? "";

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * URL обложки видео: документ-обложка (при пустых превью — оригинал)
     * либо превью файла.
     * @param next - Данные видео.
     * @returns URL обложки либо null (превью нет — остаётся заглушка).
     * ***************************************************************************
     */
    function getCoverUrl(next: VideoItem): string | null {

        // Приоритет — документ-обложка (может быть выбран вручную)
        const source = next.thumbnail ?? (next.file ? {
            id: next.file.id,
            token: next.file.token,
            metadata: next.file.metadata
        } : null);

        if (!source?.id) return null;

        // Получение размера миниатюры
        const thumbnails: Thumbnail[] | undefined = source.metadata?.thumbnails;

        // Локальное превью ещё не загруженного файла — blob-ссылка из
        // клиентской обработки (канон вложений сообщений)
        const localThumb = thumbnails?.find((thumb) => thumb._url);
        if (localThumb?._url) return String(localThumb._url);

        // Превью нет: документ-обложка показывается оригиналом, а кадр видео
        // оригиналом-картинки не является — остаётся заглушка
        if (!thumbnails?.length && !next.thumbnail) return null;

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
     * Показывает обложку из БД при её наличии, иначе — плейсхолдер.
     * @param coverUrl - URL обложки (null — обложки нет).
     * ***************************************************************************
     */
    function showCover(coverUrl: string | null): void {

        if (!thumbImage || !placeholderImage) return;

        // Ошибка самой обложки уводит карточку в плейсхолдер, а не в битую картинку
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
     * Обработчики: открытие просмотрщика видео.
     * ***************************************************************************
     */
    function actions(): void {

        // Открыть просмотрщик: список вкладки «Видео» целиком, старт —
        // на этой карточке (лист prev/next идёт по загруженным записям)
        element.addEventListener("click", () => {

            // Клик по карточке без файла (не должно случаться — сервер
            // отсекает записи без документа) — не открываем
            const currentFile = current.file;
            if (!currentFile?.token || !currentFile.mime_type) return;

            // Список медиа для просмотрщика: только видео с файлом и MIME
            // (без MIME слот просмотрщика отрисовал бы картинку).
            // invariant: id в MediaItem — id ДОКУМЕНТА: просмотрщик строит
            // по нему адрес /api/v1/storage/<id> и токен обязан ему
            // принадлежать (иначе 403 Document Mismatch)
            const media: MediaItem[] = [];

            for (const video of form.videoStore.getAll()) {

                const file = video.file;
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

        // Клик по имени автора открывает его страницу и не должен
        // открывать просмотрщик этого видео
        const creatorElement = element.querySelector<HTMLElement>(":scope [data-creator]");
        creatorElement?.addEventListener("click", (event) => {
            event.stopPropagation();
            openAuthor(current.owner_id, current.created_display_name);
        });

        // Жест: правый клик (ПК) и долгий тап (мобильные) — одно меню
        const gestureController = new GestureController(element, {
            tap: {
                longTapTimeout: 500,
                onLongTap: (event) => {

                    // Долгий тап — мобильное меню; на ПК то же делает правый клик
                    if (!IsMobile.get()) return;
                    if (event.cancelable) event.preventDefault();

                    openCardMenu(form, current, event);

                }
            },
            onContextMenu: (event) => {

                event.preventDefault();

                // На мобильных долгое удержание порождает и contextmenu, и
                // долгий тап — меню открывает только один из них
                if (!IsMobile.get()) {

                    event.stopPropagation();
                    openCardMenu(form, current, event);

                }

            }
        });

        // Жест живёт до удаления строки — стор снимет подписки сам
        form.videoStore.addItemSubscription(current.id, () => gestureController.destroy());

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
        let unsubscribe = form.videoStore.on(itemUpdatedEvent, (payload) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (isVideoItem(payload)) setup(payload);

        });

        // Держим отписку в реестре стора: при удалении записи стор снимает
        // подписку сам (см. utils/store.ts — addItemSubscription)
        form.videoStore.addItemSubscription(current.id, unsubscribe);

    }

}
