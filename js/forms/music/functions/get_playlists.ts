// Импортируем config
import { BROADCASTS_PAGE_SIZE } from "../../../config/constants.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";

// Импортируем functions
import { updateEmptyState } from "./update_empty_state.js";

// Импортируем requests
import { getMusicPlaylistsRequest } from "../requests/get_playlists.js";

// Импортируем типы
import type { StoreId } from "../../../utils/store.js";
import type { MusicDirection, MusicStoreAddOptions } from "../types.js";
import type { Music } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * Минимальный интервал между одинаковыми тостами ошибки списка плейлистов (мс).
 */
const ERROR_TOAST_REPEAT_MS = 10000;

/**
 * Опции загрузки страницы музыкальных плейлистов.
 */
export interface GetMusicPlaylistsOptions {

    /**
     * Направление ["prev" | "next"]. Отсутствует — первая страница.
     */
    direction?: MusicDirection;

}

/**
 * ***************************************************************************
 * Загрузка страницы списка плейлистов вкладки «Плейлисты».
 *
 * Механика — как у списка трансляций (см. video/functions/get_video_items.ts).
 *
 * @param form - Экземпляр формы.
 * @param options - Опции.
 * @param options.direction - Направление ["prev" | "next"]. Отсутствует —
 *   первая страница.
 * @returns Promise без значения.
 ***************************************************************************
 */
export async function getMusicPlaylists(form: Music, options: GetMusicPlaylistsOptions = {}): Promise<void> {

    // Направление: undefined — первая страница
    const direction = options?.direction;
    const state = form.playlistsState;

    // Проверка процесса: это направление уже грузится или данные исчерпаны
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
        if (direction === "prev") cursorId = form.playlistStore.minId;
        if (direction === "next") cursorId = form.playlistStore.maxId;

        // Запрос
        let response = await getMusicPlaylistsRequest({
            cursor_id: cursorId,
            direction: direction,
            offset: BROADCASTS_PAGE_SIZE,
            owner_id: form.ownerId
        });

        // Неожиданный ответ — не гасим направление, просто выходим
        if (!Array.isArray(response?.data)) return;

        // ---------- HAS_MORE ----------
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

        // Якорь скролла ДО пачки
        form.playlistScrollManager?.saveAnchor();

        // Опции добавления: направление уходит в стор и дальше — в карточку
        const addOptions: MusicStoreAddOptions = { direction: direction };

        // Проходим по массиву и добавляем в Store
        response.data.forEach(item => {

            // Записи без id в Store не встанут — пропускаем
            if (!item?.id) return;

            // Существующая запись обновляется, новая — добавляется с направлением
            let isStore = form.playlistStore.get(item.id);
            if (isStore) {
                form.playlistStore.update(item.id, item);
            } else {
                form.playlistStore.add(item, addOptions);
            }

        });

        // Восстанавливаем якорь после пачки
        form.playlistScrollManager?.update();
        form.playlistScrollManager?.restoreAnchor();

        // Показываем/прячем пустое состояние вкладки
        updateEmptyState(form, "playlists");

    } catch (error) {

        // Тост с троттлингом
        toastErrorOnce(form, error);

    } finally {

        // Флаги снимаем всегда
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
function toastErrorOnce(form: Music, error: unknown): void {

    try {

        // Не чаще ERROR_TOAST_REPEAT_MS на вкладку
        const now = Date.now();
        const lastToastAt = form.playlistsErrorToastAt || 0;
        if (now - lastToastAt < ERROR_TOAST_REPEAT_MS) return;
        form.playlistsErrorToastAt = now;

        // Показываем тост (коды ошибок разбирает сам toastError)
        toastError(error, {
            context: "[app][music][get-playlists]",
            fallback: t("forms.music.toasts.load_error")
        });

    } catch (toastError) {
        Logger.error("[app][music][get-playlists][toast]:", toastError);
    }

}
