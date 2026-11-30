// Импортируем utils
import { Logger } from "../../../../utils/logs/logger.js";

// Импортируем components
import { createMusicPlaylistItem } from "../../components/playlist_item.js";
import { createTrackRow } from "../../components/track.js";

// Импортируем functions
import { updateEmptyState } from "../../functions/update_empty_state.js";

// Импортируем типы
import { hasDirection, isMusicPlaylist, isMusicTrack } from "../../types.js";
import type { Music } from "../../index.js";

/**
 * ***************************************************************************
 * Подписки сторов вкладок «Треки» и «Плейлисты» на события добавления
 * и удаления записей.
 *
 * Механика вставки — как у трансляций: direction "next" — prepend
 * (пачка новее maxId), остальное — append. DOM-копии при удалении снимает
 * стор; форме остаётся своё пустое состояние, а строка трека дополнительно
 * отписывается от глобального плеера (канон channel-profile/строк аудио).
 *
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeTabStores(form: Music): void {

    try {

        // ---------- TRACKS ----------

        form.trackStore.on("item::added", (data, options) => {

            // Эмитим всегда, но payload может быть не записью
            if (!isMusicTrack(data)) return;

            // Создаем DOM-элемент строки
            const item = createTrackRow(form, data);

            // Добавляем в список с учётом направления
            if (hasDirection(options) && options.direction === "next") {
                form.trackList?.prepend(item);
            } else {
                form.trackList?.appendChild(item);
            }

        });

        form.trackStore.on("item::removed", (data) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (!isMusicTrack(data)) return;

            // Отписка от глобального плеера: колбэк строки пишет в DOM,
            // который сейчас снимут (вызывается и при removeAll формы)
            if (typeof data.__destroy__ === "function") {
                data.__destroy__();
                data.__destroy__ = null;
            }

            // Последняя запись убрана — показываем пустое состояние вкладки
            updateEmptyState(form, "tracks");

        });

        // ---------- PLAYLISTS ----------

        form.playlistStore.on("item::added", (data, options) => {

            // Эмитим всегда, но payload может быть не записью
            if (!isMusicPlaylist(data)) return;

            // Создаем DOM-элемент карточки
            const item = createMusicPlaylistItem(form, data);

            // Добавляем в список с учётом направления
            if (hasDirection(options) && options.direction === "next") {
                form.playlistList?.prepend(item);
            } else {
                form.playlistList?.appendChild(item);
            }

        });

        form.playlistStore.on("item::removed", (data) => {

            // Стор шлёт payload как unknown — сверяемся guard'ом
            if (!isMusicPlaylist(data)) return;

            // Последняя запись убрана — показываем пустое состояние вкладки
            updateEmptyState(form, "playlists");

        });

    } catch (error) {
        Logger.error(error);
    }

}
