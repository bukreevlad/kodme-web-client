// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { addTrackItemAtRequest } from "../requests/add_item.js";

// Импортируем functions
import { getMusicPlaylistItems } from "../../music-playlist-detail/functions/get_playlist_items.js";

// Импортируем типы
import type { MusicPlaylistPicker } from "../index.js";
import type { MusicPlaylistDetail } from "../../music-playlist-detail/index.js";
import type { Music } from "../../music/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Выбор плейлиста: добавление трека в выбранный плейлист и закрытие
 * пикера при успехе.
 * @param form - Экземпляр формы.
 * @param playlistId - Id выбранного плейлиста.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function pickHandler(form: MusicPlaylistPicker, playlistId: string): Promise<void> {

    try {

        // Запрос добавления (повторное добавление сервер принимает как no-op)
        await addTrackItemAtRequest({
            playlist_id: playlistId,
            track_id: form.trackId
        });

        // ---------- СЧЕТЧИК КАРТОЧКИ ----------
        // Карточка плейлиста в списке раздела ведёт счёт элементов
        const musicForm = FormsRegistry.getOwner<Music>("music");
        const card = musicForm?.playlistStore.get(playlistId);
        if (musicForm && card) {
            musicForm.playlistStore.update(playlistId, {
                items_count: (card.items_count ?? 0) + 1
            });
        }
        // ---------- СЧЕТЧИК КАРТОЧКИ ----------

        // ---------- ОТКРЫТОЕ СОДЕРЖИМОЕ ----------
        // Если содержимое этого плейлиста открыто — перезагружаем его,
        // чтобы новая строка появилась со своей позицией
        const detail = FormsRegistry.getOwner<MusicPlaylistDetail>(`music-playlist-detail:${playlistId}`);
        if (detail && detail.playlistId === playlistId) {

            detail.store.removeAll();
            detail.itemsState.isFirstLoaded = false;
            detail.itemsState.isLoadingFirst = false;
            detail.itemsState.isLoadingPrev = false;
            detail.itemsState.hasMorePrev = true;
            await getMusicPlaylistItems(detail);

        }
        // ---------- ОТКРЫТОЕ СОДЕРЖИМОЕ ----------

        // Toast
        Toast.success(t("forms.music_playlist_picker.toasts.success_add"));

        // Закрываем форму выбора
        form.modal?.close();

    } catch (error) {
        Logger.error(error);

        // Прочая ошибка сервера (в т.ч. ACCESS_DENIED — плейлист не тот)
        Toast.error(t("forms.music_playlist_picker.toasts.add_error"));

    }

}
