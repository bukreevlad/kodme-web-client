// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { formatBytes } from "../../../utils/string/format_bytes.js";
import { getStorageImageSource } from "../../../utils/media/torrent_image.js";
import { GestureController } from "../../../utils/gesture_controller.js";
import { IsMobile } from "../../../utils/helpers/is_mobile.js";

// Импортируем components
import { Icons } from "../../../utils/icons.js";
import { Toast } from "../../../components/toast.js";

// Импортируем forms
import { TorrentView } from "../../torrent-view/index.js";

// Импортируем handlers
import { openTorrentCardMenu } from "./torrent_item_context_menu.js";

// Импортируем типы
import { isTorrentItem } from "../types.js";
import type { StoreEventName } from "../../../utils/store.js";
import type { Video } from "../index.js";
import type { TorrentItem } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * createTorrentItem - карточка торрента в списке вкладки «Торренты».
 *
 * Плашка-плейсхолдер вместо постера (пока обложки нет), имя торрента и
 * мета-строка (статус и суммарный размер).
 * Карточка обновляется по точечному событию стора `item::updated::<id>`.
 *
 * @param form - Экземпляр формы.
 * @param data - Данные торрента.
 * @returns Готовый DOM-элемент карточки.
 * ***************************************************************************
 */
export function createTorrentItem(form: Video, data: TorrentItem): HTMLElement {

    // Актуальные данные элемента (переприсваиваются при обновлении)
    let current = data;

    // Создаем DOM-элемент из шаблона
    const element = template();

    /**
     * ***************************************************************************
     * Установка/перерисовка данных.
     * @param itemData - Данные торрента.
     * ***************************************************************************
     */
    const setup = (itemData: TorrentItem): void => {

        try {

            // Сохраняем актуальные данные
            current = itemData;

            // Устанавливаем элементы
            const name = element.querySelector(":scope [data-name]");
            const status = element.querySelector(":scope [data-status]");
            const size = element.querySelector(":scope [data-size]");
            const poster = element.querySelector<HTMLImageElement>(":scope [data-poster]");

            // Отображаем данные
            if (name) name.textContent = itemData.name;
            if (status) status.textContent = t(`forms.video.torrents.statuses.${itemData.status}`);
            if (size) size.textContent = formatBytes(itemData.total_size);

            // Картинка фильма: обложка из хранилища (S3) с LQIP, старый
            // TMDB URL — фолбэк для карточек без документа обложки
            const posterLqip = element.querySelector<HTMLElement>(":scope [data-poster-lqip]");
            const posterSource = getStorageImageSource(itemData.poster, 400);
            const fallbackUrl = itemData.tmdb_meta?.poster_url ?? itemData.tmdb_meta?.backdrop_url ?? null;
            const imageUrl = posterSource?.url ?? fallbackUrl;
            if (poster && posterLqip) {
                if (imageUrl) {
                    if (posterSource?.placeholder) {
                        posterLqip.style.backgroundImage = `url("${posterSource.placeholder}")`;
                        posterLqip.classList.remove("hidden");
                    } else {
                        posterLqip.style.backgroundImage = "";
                        posterLqip.classList.add("hidden");
                    }
                    poster.onload = () => { posterLqip.classList.add("hidden"); };
                    poster.onerror = () => {
                        if (posterSource && fallbackUrl && poster.getAttribute("src") !== fallbackUrl) {
                            poster.src = fallbackUrl;
                            return;
                        }
                        poster.classList.add("hidden");
                    };
                    if (poster.getAttribute("src") !== imageUrl) poster.src = imageUrl;
                    poster.classList.remove("hidden");
                } else {
                    poster.classList.add("hidden");
                    poster.removeAttribute("src");
                    posterLqip.classList.add("hidden");
                }
            }

        } catch (error) {
            Logger.error(error);
        }

    };

    /**
     * ***************************************************************************
     * Подписка на точечное событие обновления элемента в сторе.
     * ***************************************************************************
     */
    const subscribeToUpdates = (): void => {

        try {

            // Формируем уникальное имя события
            const itemUpdatedEvent: StoreEventName = `item::updated::${current.id}`;

            // Подписываемся и сохраняем функцию отписки
            const unsubscribe = form.torrentStore.on(itemUpdatedEvent, (payload) => {

                // Стор шлёт payload как unknown — сверяемся guard'ом
                if (!isTorrentItem(payload)) return;

                // Обновляем данные
                setup(payload);

            });

            // Запоминаем отписку в сторе — она вызовется при удалении элемента
            form.torrentStore.addItemSubscription(current.id, unsubscribe);

        } catch (error) {
            Logger.error(error);
        }

    };

    // Регистрируем DOM-копию в реестре стора
    form.torrentStore.registerDomElement(current.id, element);

    // Устанавливаем начальные данные
    setup(current);

    // Подписываемся на обновление
    subscribeToUpdates();

    // Клик по карточке — открытие формы просмотра торрента
    element.addEventListener("click", () => {

        const first = current.files?.find(file => file.is_video) ?? null;
        if (!first) {
            Toast.error(t("forms.video.torrents.toasts.no_files"));
            return;
        }

        new TorrentView({ torrent: current, file: first });

    });

    // Жест: правый клик (ПК) и долгий тап (мобильные) — контекстное меню
    const gestureController = new GestureController(element, {
        tap: {
            longTapTimeout: 500,
            onLongTap: (event) => {

                // Долгий тап — мобильное меню; на ПК то же делает правый клик
                if (!IsMobile.get()) return;
                if (event.cancelable) event.preventDefault();

                openTorrentCardMenu(form, current, event);

            }
        },
        onContextMenu: (event) => {

            event.preventDefault();

            // На мобильных долгое удержание порождает и contextmenu, и
            // долгий тап — меню открывает только один из них
            if (!IsMobile.get()) {

                event.stopPropagation();
                openTorrentCardMenu(form, current, event);

            }

        }
    });

    // Жест живёт до удаления карточки — стор снимет подписки сам
    form.torrentStore.addItemSubscription(current.id, () => gestureController.destroy());

    // Возвращаем сам элемент для вставки в DOM
    return element;

}

/**
 * ***************************************************************************
 * Шаблон карточки торрента: DOMParser для безопасного создания DOM без innerHTML.
 * @returns DOM-элемент карточки.
 * ***************************************************************************
 */
function template(): HTMLElement {

    const element = new DOMParser().parseFromString(`
        <div class="item flex flex-col gap-2 p-2 rounded-lg hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)] cursor-pointer">
            <div class="relative w-full overflow-hidden rounded-lg border border-[var(--border-color)]" style="aspect-ratio: 2 / 3">
                <div class="absolute inset-0 flex items-center justify-center bg-[var(--second-bg)] text-muted">
                    ${Icons.icon("download", { settings: { size: 24 } })?.outerHTML ?? ""}
                </div>
                <div data-poster-lqip class="absolute inset-0 bg-cover bg-center hidden"></div>
                <img data-poster class="absolute inset-0 w-full h-full object-cover hidden" draggable="false" />
            </div>
            <div class="flex flex-row gap-2 items-center">
                <div class="flex flex-col gap-0.5 w-full min-w-0">
                    <span data-name class="font-medium truncate"></span>
                    <span class="text-xs text-muted truncate">
                        <span data-status></span>
                        <span> · </span>
                        <span data-size></span>
                    </span>
                </div>
            </div>
        </div>
    `, "text/html").querySelector<HTMLElement>(".item");

    // Своя разметка всегда содержит «.item» — без него элемент списка не создаётся
    if (!element) throw new Error("Не найден шаблон: .item");

    return element;

}
