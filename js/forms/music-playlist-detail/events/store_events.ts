// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { syncListState } from "../../../components/empty_state.js";
import { createMusicPlaylistItemRow } from "../components/item_row.js";

// Импортируем functions
import { resortItems } from "../functions/get_playlist_items.js";

// Импортируем типы
import { isMusicPlaylistItemRow } from "../types.js";
import type { MusicPlaylistDetail } from "../index.js";

/**
 * ***************************************************************************
 * Подписки стора формы музыкального плейлиста на события добавления
 * и удаления строк.
 *
 * Строки вставляются в конец, фактический порядок задаёт сортировка
 * по позициям (см. functions/get_playlist_items.ts). DOM-копии при
 * удалении снимает стор, форме остаётся своё пустое состояние.
 *
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeStoreEvents(form: MusicPlaylistDetail): void {

    try {

        // Новая строка: отрисовка + пересортировка по позициям
        form.store.on("item::added", (data) => {

            // Эмитим всегда, но payload может быть не записью
            if (!isMusicPlaylistItemRow(data)) return;

            // Создаем DOM-элемент и вставляем в конец
            const item = createMusicPlaylistItemRow(form, data);
            form.list?.appendChild(item);

            // Порядок в плейлисте — по позициям, а не по порядку прихода
            resortItems(form);

        });

        // Строка удалена: DOM-копию снимет стор — переключаем пустое состояние
        form.store.on("item::removed", (data) => {

            if (!isMusicPlaylistItemRow(data)) return;

            syncListState(
                { list: form.list, empty: form.empty },
                { loaded: form.itemsState.isFirstLoaded === true, count: form.store.size }
            );

        });

    } catch (error) {
        Logger.error(error);
    }

}
