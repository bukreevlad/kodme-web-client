// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { toastError } from "../../../utils/ui/toast_error.js";

// Импортируем components
import { syncListState } from "../../../components/empty_state.js";
import { Icons } from "../../../utils/icons.js";

// Импортируем requests
import { getMusicPlaylistsRequest } from "../../music/requests/get_playlists.js";

// Импортируем handlers
import { pickHandler } from "../handlers/pick.js";

// Импортируем типы
import type { MusicPlaylistPicker } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Загрузка списка плейлистов для выбора: первая страница своих/доступных
 * плейлистов, рендер строк с кликом выбора.
 *
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function loadPlaylists(form: MusicPlaylistPicker): Promise<void> {

    try {

        // Без шаблона рендерить нечего
        const tpl = form.tpl;
        if (!tpl) return;

        const list = tpl.querySelector<HTMLElement>(":scope >.content [data-list]");
        const empty = tpl.querySelector<HTMLElement>(":scope >.content [data-empty]");
        if (!list) return;

        // Первая страница списка плейлистов (пикеру хватает первой сотни)
        const response = await getMusicPlaylistsRequest({
            direction: null,
            cursor_id: null,
            offset: 100
        });

        // Ошибка сервера — тост и выход
        if (!response.status || !Array.isArray(response.data)) {
            toastError(response, {
                context: "[app][music-playlist-picker][load]",
                fallback: t("forms.music_playlist_picker.toasts.load_error")
            });
            return;
        }

        // Очищаем список и рендерим строки выбора
        list.replaceChildren();

        for (const playlist of response.data) {

            if (!playlist?.id) continue;

            // Строка выбора: название, число треков, значок перехода
            const row = document.createElement("div");
            row.className = "flex flex-row gap-2 p-3 items-center justify-between bg-[var(--second-bg)] rounded-lg cursor-pointer transition-colors hover:bg-[var(--form-bg)]";
            row.innerHTML = `
                <span class="flex flex-col gap-0 min-w-0">
                    <span class="font-semibold truncate"></span>
                    <span class="text-secondary text-sm">${playlist.items_count ?? 0}</span>
                </span>
                ${Icons.icon("chevron-right")?.outerHTML ?? ""}
            `;

            // Название текстом (без innerHTML-интерполяции — защита от разметки)
            const name = row.querySelector<HTMLElement>("span span");
            if (name) name.textContent = playlist.name;

            // Выбор плейлиста
            row.addEventListener("click", () => {
                void pickHandler(form, playlist.id);
            });

            list.appendChild(row);

        }

        // Пустое состояние списка
        syncListState(
            { list: list, empty: empty },
            { loaded: true, count: response.data.length }
        );

    } catch (error) {

        Logger.error("[app][music-playlist-picker][load]:", error);
        toastError(error, {
            context: "[app][music-playlist-picker][load]",
            fallback: t("forms.music_playlist_picker.toasts.load_error")
        });

    }

}
