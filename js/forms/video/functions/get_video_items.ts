// Импортируем config
import { BROADCASTS_PAGE_SIZE } from "../../../config/constants.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";

// Импортируем functions
import { updateEmptyState } from "./update_empty_state.js";

// Импортируем requests
import { getVideoItemsRequest } from "../requests/get_video_items.js";

// Импортируем типы
import type { StoreId } from "../../../utils/store.js";
import type { BroadcastDirection, BroadcastStoreAddOptions } from "../types.js";
import type { Video } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * Минимальный интервал между одинаковыми тостами ошибки списка видео (мс).
 * Подгрузка по скроллу идёт без участия пользователя: без подавления
 * недоступный сервер давал бы тост на каждый тик прокрутки.
 */
const ERROR_TOAST_REPEAT_MS = 10000;

/**
 * Опции загрузки страницы видео.
 */
export interface GetVideoItemsOptions {

    /**
     * Направление ["prev" | "next"]. Отсутствует — первая страница.
     */
    direction?: BroadcastDirection;

}

/**
 * ***************************************************************************
 * Загрузка страницы списка видео вкладки «Видео».
 *
 * Механика — как у списка трансляций (см. functions/get_casts.ts):
 * keyset-пагинация по крайним id стора, флаги состояния вкладки
 * (form.videosState), якорь скролла, пустое состояние вкладки.
 *
 * @param form - Экземпляр формы.
 * @param options - Опции.
 * @param options.direction - Направление ["prev" | "next"]. Отсутствует —
 *   первая страница.
 * @returns Promise без значения.
 ***************************************************************************
 */
export async function getVideoItems(form: Video, options: GetVideoItemsOptions = {}): Promise<void> {

    // Направление: undefined — первая страница
    const direction = options?.direction;
    const state = form.videosState;

    // Проверка процесса: это направление уже грузится или его данные исчерпаны
    if (direction === "prev" && (state.isLoadingPrev || state.hasMorePrev === false)) return;
    if (direction === "next" && (state.isLoadingNext || state.hasMoreNext === false)) return;
    if (!direction && (state.isLoadingFirst || state.isFirstLoaded)) return;

    // Помечаем начало загрузки (снимается в finally)
    if (direction === "prev") state.isLoadingPrev = true;
    else if (direction === "next") state.isLoadingNext = true;
    else state.isLoadingFirst = true;

    try {

        // Устанавливаем cursorId: prev — крайний старый id, next — крайний новый
        let cursorId: StoreId | null = null;
        if (direction === "prev") cursorId = form.videoStore.minId;
        if (direction === "next") cursorId = form.videoStore.maxId;

        // Запрос
        let response = await getVideoItemsRequest({
            cursor_id: cursorId,
            direction: direction,
            offset: BROADCASTS_PAGE_SIZE,
            owner_id: form.ownerId
        });

        // Неожиданный ответ — не гасим направление, просто выходим.
        // Ответ status: false отклоняется сокетом и попадает в catch ниже
        if (!Array.isArray(response?.data)) return;

        // ---------- HAS_MORE ----------
        // Сервер считает has_more по запрошенному направлению; для первой
        // страницы — «есть ли более старые записи ниже». Сторону next
        // держим открытой: новые записи могли появиться после загрузки
        if (direction === "prev") {
            state.hasMorePrev = response.has_more === true;
        } else if (direction === "next") {
            state.hasMoreNext = response.has_more === true;
        } else {
            state.hasMorePrev = response.has_more === true;
            state.hasMoreNext = true;
            state.isFirstLoaded = true;
        }
        // ---------- HAS_MORE ----------

        // Якорь скролла ДО пачки: вставка в начало сдвинула бы
        // видимую часть списка вниз
        form.videoScrollManager?.saveAnchor();

        // Опции добавления: направление уходит в стор и дальше — в карточку
        const addOptions: BroadcastStoreAddOptions = { direction: direction };

        // Проходим по массиву и добавляем в Store
        response.data.forEach(item => {

            // Записи без id в Store не встанут — пропускаем
            if (!item?.id) return;

            // Существующая запись обновляется, новая — добавляется с направлением
            let isStore = form.videoStore.get(item.id);
            if (isStore) {
                form.videoStore.update(item.id, item);
            } else {
                form.videoStore.add(item, addOptions);
            }

        });

        // Восстанавливаем якорь после пачки
        form.videoScrollManager?.update();
        form.videoScrollManager?.restoreAnchor();

        // Показываем/прячем пустое состояние вкладки
        updateEmptyState(form, "videos");

    } catch (error) {

        // Тост с троттлингом: фоновая догрузка не должна заливать экран
        toastErrorOnce(form, error);

    } finally {

        // Флаги снимаем всегда: иначе после первой ошибки направление
        // не догружалось бы никогда
        if (direction === "prev") state.isLoadingPrev = false;
        else if (direction === "next") state.isLoadingNext = false;
        else state.isLoadingFirst = false;

    }

}

/**
 * ***************************************************************************
 * Приватный: показ ошибки загрузки с троттлингом.
 * @param form - Экземпляр формы (хранит время последнего тоста).
 * @param error - Ошибка запроса из catch.
 ***************************************************************************
 */
function toastErrorOnce(form: Video, error: unknown): void {

    try {

        // Не чаще ERROR_TOAST_REPEAT_MS на вкладку
        const now = Date.now();
        const lastToastAt = form.videoErrorToastAt || 0;
        if (now - lastToastAt < ERROR_TOAST_REPEAT_MS) return;
        form.videoErrorToastAt = now;

        // Показываем тост (коды ошибок разбирает сам toastError)
        toastError(error, {
            context: "[app][video][get-items]",
            fallback: t("forms.video.toasts.load_error")
        });

    } catch (toastError) {
        Logger.error("[app][video][get-items][toast]:", toastError);
    }

}
