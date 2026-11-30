// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { addVideoItemAtRequest } from "../requests/add_item.js";

// Импортируем functions
import { getVideoPlaylistItems } from "../../video-playlist-detail/functions/get_playlist_items.js";

// Импортируем типы
import type { VideoPlaylistPicker } from "../index.js";
import type { VideoPlaylistDetail } from "../../video-playlist-detail/index.js";
import type { Video } from "../../video/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Выбор плейлиста: добавление видео в выбранный плейлист, обновление
 * открытого содержимого плейлиста и закрытие пикера при успехе.
 * @param form - Экземпляр формы.
 * @param playlistId - Id выбранного плейлиста.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function pickHandler(form: VideoPlaylistPicker, playlistId: string): Promise<void> {

    try {

        // Запрос добавления (повторное добавление сервер принимает как no-op)
        await addVideoItemAtRequest({
            playlist_id: playlistId,
            video_id: form.videoId
        });

        // ---------- СЧЕТЧИК КАРТОЧКИ ----------
        // Карточка плейлиста в списке раздела ведёт счёт элементов
        const videoForm = FormsRegistry.getOwner<Video>("video");
        const card = videoForm?.playlistStore.get(playlistId);
        if (videoForm && card) {
            videoForm.playlistStore.update(playlistId, {
                items_count: (card.items_count ?? 0) + 1
            });
        }
        // ---------- СЧЕТЧИК КАРТОЧКИ ----------


        // ---------- ОТКРЫТОЕ СОДЕРЖИМОЕ ----------
        // Если содержимое этого плейлиста открыто — перезагружаем его,
        // чтобы новая строка появилась со своей позицией
        const detail = FormsRegistry.getOwner<VideoPlaylistDetail>(`video-playlist-detail:${playlistId}`);
        if (detail && detail.playlistId === playlistId) {

            detail.store.removeAll();
            detail.itemsState.isFirstLoaded = false;
            detail.itemsState.isLoadingFirst = false;
            detail.itemsState.isLoadingPrev = false;
            detail.itemsState.hasMorePrev = true;
            await getVideoPlaylistItems(detail);

        }
        // ---------- ОТКРЫТОЕ СОДЕРЖИМОЕ ----------

        // Toast
        Toast.success(t("forms.video_playlist_picker.toasts.success_add"));

        // Закрываем форму выбора
        form.modal?.close();

    } catch (error) {
        Logger.error(error);

        // Прочая ошибка сервера (в т.ч. ACCESS_DENIED — плейлист не тот)
        Toast.error(t("forms.video_playlist_picker.toasts.add_error"));

    }

}
