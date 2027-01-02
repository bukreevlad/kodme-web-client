// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";

// Импортируем components
import { createPlaylistItem } from "../../components/playlist_item.js";
import { createTorrentItem } from "../../components/torrent_item.js";
import { createVideoItem } from "../../components/video_item.js";

// Импортируем functions
import { updateEmptyState } from "../../functions/update_empty_state.js";

// Импортируем типы
import { hasDirection, isPlaylistItem, isTorrentItem, isVideoItem } from "../../types.js";
import type { Video } from "../../index.js";

/**
 * ***************************************************************************
 * Подписки сторов вкладок «Видео» и «Плейлисты» на события добавления
 * и удаления записей.
 *
 * Механика вставки — как у трансляций (см. events/store/item_added.ts):
 * direction "next" — prepend (пачка новее maxId), остальное — append.
 * DOM-копии карточек при удалении снимает стор, формы остаётся только
 * своё пустое состояние.
 *
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeTabStores(form: Video): void {

    try {

        // ---------- VIDEOS ----------

        form.videoStore.on("item::added", (data, options) => {

            // Эмитим всегда, но payload может быть не записью
            if (!isVideoItem(data)) return;

            // Создаем DOM-элемент
            let item = createVideoItem(form, data);

            // Добавляем в список с учётом направления
            if (hasDirection(options) && options.direction === "next") {
                form.videoList?.prepend(item);
            } else {
                form.videoList?.appendChild(item);
            }

        });

        form.videoStore.on("item::removed", (data) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (!isVideoItem(data)) return;

            // Последняя запись убрана — показываем пустое состояние вкладки
            updateEmptyState(form, "videos");

        });

        // ---------- PLAYLISTS ----------

        form.playlistStore.on("item::added", (data, options) => {

            // Эмитим всегда, но payload может быть не записью
            if (!isPlaylistItem(data)) return;

            // Создаем DOM-элемент
            let item = createPlaylistItem(form, data);

            // Добавляем в список с учётом направления
            if (hasDirection(options) && options.direction === "next") {
                form.playlistList?.prepend(item);
            } else {
                form.playlistList?.appendChild(item);
            }

        });

        form.playlistStore.on("item::removed", (data) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (!isPlaylistItem(data)) return;

            // Последняя запись убрана — показываем пустое состояние вкладки
            updateEmptyState(form, "playlists");

        });

        // ---------- TORRENTS ----------

        form.torrentStore.on("item::added", (data, options) => {

            // Эмитим всегда, но payload может быть не записью
            if (!isTorrentItem(data)) return;

            // Создаем DOM-элемент
            let item = createTorrentItem(form, data);

            // Добавляем в список с учётом направления
            if (hasDirection(options) && options.direction === "next") {
                form.torrentList?.prepend(item);
            } else {
                form.torrentList?.appendChild(item);
            }

        });

        form.torrentStore.on("item::removed", (data) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (!isTorrentItem(data)) return;

            // Последняя запись убрана — показываем пустое состояние вкладки
            updateEmptyState(form, "torrents");

        });

    } catch (error) {
        Logger.error(error);
    }

}
