// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";

// Импортируем functions
import { syncListState } from "../../../components/empty_state.js";

// Импортируем requests
import { getMusicPlaylistItemsRequest } from "../requests/get_items.js";

// Импортируем типы
import { isMusicPlaylistItemRow } from "../types.js";
import type { StoreId } from "../../../utils/store.js";
import type { MusicDirection, MusicStoreAddOptions } from "../../music/types.js";
import type { MusicPlaylistItemRow } from "../types.js";
import type { MusicPlaylistDetail } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * Минимальный интервал между одинаковыми тостами ошибки содержимого (мс).
 */
const ERROR_TOAST_REPEAT_MS = 10000;

/**
 * Опции загрузки страницы содержимого музыкального плейлиста.
 */
export interface GetMusicPlaylistItemsOptions {

    /** Направление ["prev"]. Отсутствует — первая страница. */
    direction?: MusicDirection;

}

/**
 * Приватное: сортировка узлов списка по позиции (порядок воспроизведения
 * задаёт поле position, а не порядок добавления).
 * @param form - Экземпляр формы.
 */
function resortByPosition(form: MusicPlaylistDetail): void {

    const list = form.list;
    if (!list) return;

    // Якорь скролла до перестановки: порядок меняется по позициям и
    // видимая часть могла бы поехать
    form.scrollManager?.saveAnchor();

    // Сортировка по позиции ИЗ СТОРА (data-id строки): позиция в сторе —
    // источник истины, атрибут карточки же обновляется подпиской и мог бы
    // не успеть (узлы-неэлементы не участвуют)
    const sorted = Array.from(list.children)
        .filter((node): node is HTMLElement => node instanceof HTMLElement)
        .sort((a, b) => {
            const positionA = form.store.get(a.dataset.id ?? "")?.position ?? 0;
            const positionB = form.store.get(b.dataset.id ?? "")?.position ?? 0;
            return positionA - positionB;
        });

    // Переставляем узлы в отсортированном порядке
    for (const node of sorted) list.appendChild(node);

    form.scrollManager?.update();
    form.scrollManager?.restoreAnchor();

}

/**
 * ***************************************************************************
 * Сортировка списка формы по позициям (вызывается и из хендлеров
 * перемещения — позиция строки изменилась).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function resortItems(form: MusicPlaylistDetail): void {

    try {
        resortByPosition(form);
    } catch (error) {
        Logger.debug("[app][music-playlist-detail][resort]:", error);
    }

}

/**
 * ***************************************************************************
 * Загрузка страницы содержимого музыкального плейлиста.
 *
 * Первая страница — newest-first по id (сервер), после каждого прихода
 * узлы пересортировываются по position — виден порядок воспроизведения,
 * а не порядок добавления.
 *
 * @param form - Экземпляр формы.
 * @param options - Опции.
 * @returns Promise без значения.
 ***************************************************************************
 */
export async function getMusicPlaylistItems(
    form: MusicPlaylistDetail,
    options: GetMusicPlaylistItemsOptions = {}
): Promise<void> {

    // Направление: undefined — первая страница
    const direction = options?.direction;
    const state = form.itemsState;

    // Проверка процесса: это направление уже грузится или данные исчерпаны
    if (direction === "prev" && (state.isLoadingPrev || state.hasMorePrev === false)) return;
    if (!direction && (state.isLoadingFirst || state.isFirstLoaded)) return;

    // Помечаем начало загрузки (снимается в finally)
    if (direction === "prev") state.isLoadingPrev = true;
    else state.isLoadingFirst = true;

    try {

        // Устанавливаем cursorId: prev — крайний старый id строки
        let cursorId: StoreId | null = null;
        if (direction === "prev") cursorId = form.store.minId;

        // Запрос
        const response = await getMusicPlaylistItemsRequest({
            playlist_id: form.playlistId,
            cursor_id: cursorId,
            direction: direction,
            offset: 50
        });

        // Неожиданный ответ — не гасим направление, просто выходим
        if (!Array.isArray(response?.data)) return;

        // ---------- HAS_MORE ----------
        if (direction === "prev") {
            state.hasMorePrev = response.has_more === true;
        } else {
            state.hasMorePrev = response.has_more === true;
            state.isFirstLoaded = true;
        }
        // ---------- HAS_MORE ----------

        // Опции добавления: направление уходит в стор (все вставки — в конец,
        // порядок задаёт сортировка по позициям)
        const addOptions: MusicStoreAddOptions = { direction: direction };

        // Проходим по массиву и добавляем в Store (сервер отдаёт
        // item_id + meta трека — нормализуем к записи стора)
        response.data.forEach((payload) => {

            if (!payload?.item_id || !payload.track?.id) return;

            const row: MusicPlaylistItemRow = {
                id: payload.item_id,
                track_id: payload.track_id,
                position: payload.position,
                added_at: payload.added_at,
                track: payload.track
            };

            const isStore = form.store.get(row.id);
            if (isStore) {
                form.store.update(row.id, row);
            } else {
                form.store.add(row, addOptions);
            }

        });

        // Пересортировка по позициям и пустое состояние
        resortByPosition(form);
        syncListState(
            { list: form.list, empty: form.empty },
            { loaded: state.isFirstLoaded === true, count: form.store.size }
        );

        // Кнопка «Показать ещё» видна только при продолжении
        form.loadMore?.classList.toggle("hidden", state.hasMorePrev !== true);

    } catch (error) {

        // Тост с троттлингом
        toastErrorOnce(form, error);

    } finally {

        // Флаги снимаем всегда
        if (direction === "prev") state.isLoadingPrev = false;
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
function toastErrorOnce(form: MusicPlaylistDetail, error: unknown): void {

    try {

        // Не чаще ERROR_TOAST_REPEAT_MS на форму
        const now = Date.now();
        const lastToastAt = form.errorToastAt || 0;
        if (now - lastToastAt < ERROR_TOAST_REPEAT_MS) return;
        form.errorToastAt = now;

        toastError(error, {
            context: "[app][music-playlist-detail][get-items]",
            fallback: t("forms.music_playlist_detail.toasts.load_error")
        });

    } catch (toastError) {
        Logger.error("[app][music-playlist-detail][get-items][toast]:", toastError);
    }

}
