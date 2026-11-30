// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { syncListState } from "../../../components/empty_state.js";

// Импортируем requests
import { removeVideoItemRequest } from "../requests/remove_item.js";

// Импортируем типы
import type { VideoPlaylistDetail } from "../index.js";
import type { VideoPlaylistItemRow } from "../types.js";
import type { Video } from "../../video/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Удаление видео из плейлиста: снимает строку связки; само видео и
 * плейлист остаются. Позиции остальных не пересчитываются — пропуски
 * порядка не ломают (сортировка по position).
 * @param form - Экземпляр формы.
 * @param row - Удаляемая строка.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function removeItem(form: VideoPlaylistDetail, row: VideoPlaylistItemRow): Promise<void> {

    try {

        // Запрос
        await removeVideoItemRequest({
            playlist_id: form.playlistId,
            video_id: row.video_id
        });

        // Удаляем запись (DOM-копию снимет стор) и переключаем пустое состояние
        form.store.remove(row.id);
        syncListState(
            { list: form.list, empty: form.empty },
            { loaded: form.itemsState.isFirstLoaded === true, count: form.store.size }
        );

        // ---------- СЧЕТЧИК КАРТОЧКИ ----------
        // Карточка плейлиста в списке раздела ведёт счёт элементов
        const videoForm = FormsRegistry.getOwner<Video>("video");
        const card = videoForm?.playlistStore.get(form.playlistId);
        if (videoForm && card) {
            videoForm.playlistStore.update(form.playlistId, {
                items_count: Math.max((card.items_count ?? 1) - 1, 0)
            });
        }
        // ---------- СЧЕТЧИК КАРТОЧКИ ----------


    } catch (error) {

        // Тост об ошибке
        Logger.error("[app][video-playlist-detail][remove-item]:", error);
        toastError(error, {
            context: "[app][video-playlist-detail][remove-item]",
            fallback: t("forms.video_playlist_detail.toasts.remove_item_error")
        });

    }

}
