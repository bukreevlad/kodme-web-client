// Импортируем utils
import { toastError } from "../../../utils/ui/toast_error.js";

// Импортируем requests
import { getTorrentsRequest } from "../requests/get_torrents.js";

// Импортируем functions
import { updateEmptyState } from "./update_empty_state.js";

// Импортируем типы
import type { StoreId } from "../../../utils/store.js";
import type { BroadcastStoreAddOptions } from "../types.js";
import type { Video } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/** Количество торрентов на странице. */
const TORRENTS_PAGE_SIZE = 35;

/**
 * Минимальный интервал между одинаковыми тостами ошибки списка торрентов (мс).
 * Подгрузка по скроллу идёт без участия пользователя: без подавления
 * недоступный сервер давал бы тост на каждый тик прокрутки.
 */
const ERROR_TOAST_REPEAT_MS = 10000;

/**
 * Опции загрузки страницы торрентов.
 */
export interface GetTorrentsOptions {

    /**
     * Направление ["prev" | "next"]. Отсутствует — первая страница.
     */
    direction?: "prev" | "next";

}

/**
 * ***************************************************************************
 * Загрузка страницы списка торрентов вкладки «Торренты».
 *
 * Механика — как у списка видео (см. functions/get_video_items.ts):
 * keyset-пагинация по крайним id стора, флаги состояния вкладки
 * (form.torrentsState), якорь скролла, пустое состояние вкладки.
 *
 * @param form - Экземпляр формы.
 * @param options - Опции.
 * @param options.direction - Направление ["prev" | "next"]. Отсутствует —
 *   первая страница.
 * @returns Promise без значения.
 ***************************************************************************
 */
export async function getTorrents(form: Video, options: GetTorrentsOptions = {}): Promise<void> {

    // Направление: undefined — первая страница
    const direction = options?.direction;
    const state = form.torrentsState;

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
        if (direction === "prev") cursorId = form.torrentStore.minId;
        if (direction === "next") cursorId = form.torrentStore.maxId;

        // Запрос
        let response = await getTorrentsRequest({
            cursor_id: cursorId,
            direction: direction,
            offset: TORRENTS_PAGE_SIZE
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
        form.torrentScrollManager?.saveAnchor();

        // Опции добавления: направление уходит в стор и дальше — в карточку
        const addOptions: BroadcastStoreAddOptions = { direction: direction };

        // Проходим по массиву и добавляем в Store
        response.data.forEach(item => {

            // Записи без id в Store не встанут — пропускаем
            if (!item?.id) return;

            // Существующая запись обновляется, новая — добавляется с направлением
            let isStore = form.torrentStore.get(item.id);
            if (isStore) {
                form.torrentStore.update(item.id, item);
            } else {
                form.torrentStore.add(item, addOptions);
            }

        });

        // Восстанавливаем якорь после пачки
        form.torrentScrollManager?.update();
        form.torrentScrollManager?.restoreAnchor();

        // Показываем/прячем пустое состояние вкладки
        updateEmptyState(form, "torrents");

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
 * Приватное: тост ошибки загрузки не чаще раза в ERROR_TOAST_REPEAT_MS.
 * @param form - Экземпляр формы.
 * @param error - Ошибка из catch.
 ***************************************************************************
 */
function toastErrorOnce(form: Video, error: unknown): void {

    const now = Date.now();
    if (now - form.torrentErrorToastAt < ERROR_TOAST_REPEAT_MS) return;
    form.torrentErrorToastAt = now;

    toastError(error, {
        context: "[app][video][get-torrents]",
        fallback: t("forms.video.torrents.toasts.load_error")
    });

}
