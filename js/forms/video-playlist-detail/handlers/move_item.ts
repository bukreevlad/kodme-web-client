// Загружаем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";

// Импортируем functions
import { resortItems } from "../functions/get_playlist_items.js";

// Импортируем requests
import { reorderVideoItemsRequest } from "../requests/reorder_items.js";

// Импортируем типы
import type { VideoPlaylistDetail } from "../index.js";
import type { VideoPlaylistItemRow } from "../types.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Перемещение элемента плейлиста вверх/вниз: меняет позиции соседней пары
 * одним запросом и пересортировывает список по новым позициям.
 *
 * Обновление оптимистичное: карточки меняются местами сразу, при ошибке
 * сервера позиции откатываются. Все значения фиксируются ДО первых
 * обновлений — стор хранит записи по ссылке и update мутирует их на месте
 * (чтение поля после первого update дало бы уже новое значение и свело бы
 * обе позиции к одной — карточки не двигались бы).
 *
 * @param form - Экземпляр формы.
 * @param row - Перемещаемая строка.
 * @param delta - Направление: -1 вверх, +1 вниз.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function moveItem(form: VideoPlaylistDetail, row: VideoPlaylistItemRow, delta: -1 | 1): Promise<void> {

    // Идёт пересортировка — новые клики не принимаем (защита от гонок)
    if (form.isReordering) return;

    // Список строк в порядке позиций (порядок — источник истины)
    const rows = form.store.getAll().slice().sort((a, b) => a.position - b.position);

    // Индекс перемещаемой строки и соседа по направлению
    const index = rows.findIndex((item) => item.id === row.id);
    const neighbor = index !== -1 ? rows[index + delta] : undefined;
    if (!neighbor) return;

    // Фиксация значений ДО любых обновлений: они нужны и запросу, и откату,
    // а ссылки на записи стора мутируют при update
    const rowId = row.id;
    const neighborId = neighbor.id;
    const rowVideoId = row.video_id;
    const neighborVideoId = neighbor.video_id;
    const rowOldPosition = row.position;
    const neighborOldPosition = neighbor.position;
    const rowNewPosition = neighborOldPosition;
    const neighborNewPosition = rowOldPosition;

    // Пара позиций для сервера (обмен сос позициями, часть списка — можно)
    const reorderItems = [
        { video_id: rowVideoId, position: rowNewPosition },
        { video_id: neighborVideoId, position: neighborNewPosition }
    ];

    form.isReordering = true;

    try {

        // ---------- ОПТИМИЗМ ----------
        // Карточки меняются местами сразу, не дожидаясь ответа
        form.store.update(rowId, { position: rowNewPosition });
        form.store.update(neighborId, { position: neighborNewPosition });
        resortItems(form);
        // ---------- ОПТИМИЗМ ----------

        // Запрос: серверу уходит только эта пара
        await reorderVideoItemsRequest({
            playlist_id: form.playlistId,
            items: reorderItems
        });

    } catch (error) {

        // Откат: сервер не принял — возвращаем прежние позиции пары
        form.store.update(rowId, { position: rowOldPosition });
        form.store.update(neighborId, { position: neighborOldPosition });
        resortItems(form);

        // Тост об ошибке пересортировки
        Logger.error("[app][video-playlist-detail][move-item]:", error);
        toastError(error, {
            context: "[app][video-playlist-detail][move-item]",
            fallback: t("forms.video_playlist_detail.toasts.reorder_error")
        });

    } finally {

        // Снимаем флаг всегда: иначе после ошибки кнопки «залипнут»
        form.isReordering = false;

    }

}
