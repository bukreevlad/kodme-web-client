// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { syncListState } from "../../../components/empty_state.js";

// Импортируем requests
import { removeMusicItemRequest } from "../requests/remove_item.js";

// Импортируем типы
import type { MusicPlaylistDetail } from "../index.js";
import type { MusicPlaylistItemRow } from "../types.js";
import type { Music } from "../../music/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Удаление трека из плейлиста: снимает строку связки; сам трек и
 * плейлист остаются. Позиции остальных не пересчитываются — пропуски
 * порядка не ломают (сортировка по position).
 * @param form - Экземпляр формы.
 * @param row - Удаляемая строка.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function removeItem(form: MusicPlaylistDetail, row: MusicPlaylistItemRow): Promise<void> {

    try {

        // Запрос
        await removeMusicItemRequest({
            playlist_id: form.playlistId,
            track_id: row.track_id
        });

        // Удаляем запись (DOM-копию снимет стор) и переключаем пустое состояние
        form.store.remove(row.id);
        syncListState(
            { list: form.list, empty: form.empty },
            { loaded: form.itemsState.isFirstLoaded === true, count: form.store.size }
        );

        // ---------- СЧЕТЧИК КАРТОЧКИ ----------
        // Карточка плейлиста в списке раздела ведёт счёт элементов
        const musicForm = FormsRegistry.getOwner<Music>("music");
        const card = musicForm?.playlistStore.get(form.playlistId);
        if (musicForm && card) {
            musicForm.playlistStore.update(form.playlistId, {
                items_count: Math.max((card.items_count ?? 1) - 1, 0)
            });
        }
        // ---------- СЧЕТЧИК КАРТОЧКИ ----------

    } catch (error) {

        // Тост об ошибке
        Logger.error("[app][music-playlist-detail][remove-item]:", error);
        toastError(error, {
            context: "[app][music-playlist-detail][remove-item]",
            fallback: t("forms.music_playlist_detail.toasts.remove_item_error")
        });

    }

}
