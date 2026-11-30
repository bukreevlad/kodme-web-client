// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { createVideoPlaylistRequest } from "../requests/create.js";

// Импортируем functions
import { updateEmptyState } from "../../video/functions/update_empty_state.js";
import { onTabSwitchHandler } from "../../video/handlers/on_tab_switch.js";

// Импортируем типы
import type { VideoPlaylistCreate } from "../index.js";
import type { BroadcastStoreAddOptions } from "../../video/types.js";
import type { Video } from "../../video/index.js";
import { t } from "../../../utils/i18n/index.js";

// Формы с идущим созданием: защита от повторного запуска по двойному тапу
const creating = new WeakSet<VideoPlaylistCreate>();

/**
 * ***************************************************************************
 * Создание плейлиста: чтение полей формы, запрос и закрытие формы при успехе;
 * новая карточка добавляется в список вкладки «Плейлисты».
 * @param form - Форма.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function createHandler(form: VideoPlaylistCreate): Promise<void> {

    // Без шаблона сохранять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Создание уже идёт — повторный запуск не строим (дубликаты плейлистов)
    if (creating.has(form)) return;
    creating.add(form);

    // Устанавливаем элементы
    const name = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="name"]`);
    const about = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="about"]`);
    const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

    // Поля обязаны входить в шаблон — иначе сохранять и подсвечивать нечего
    if (!name || !about || !isPublic) return;

    // Флаг, что тост уже показан
    let isToastShown = false;

    try {

        // Запрос
        const response = await createVideoPlaylistRequest({
            name: name.value,
            about: about.value,
            is_public: isPublic.checked
        });

        // Проверка запроса
        if (response.status && response.data) {

            // ---------- СПИСОК РАЗДЕЛА ----------
            // Переключаемся на вкладку «Плейлисты» и добавляем карточку
            // новой записи (хук стора отрисует её; при незагруженной
            // вкладке первая страница подтянет её сама)
            const videoForm = FormsRegistry.getOwner<Video>("video");
            if (videoForm) {

                videoForm.tabs?.activateTab("playlists");
                void onTabSwitchHandler(videoForm, "playlists");

                // Опции добавления: направление уходит в стор и дальше — в карточку
                const addOptions: BroadcastStoreAddOptions = { direction: "next" };

                if (videoForm.playlistsState.isFirstLoaded) {
                    videoForm.playlistStore.add(response.data, addOptions);
                    updateEmptyState(videoForm, "playlists");
                }

            }
            // ---------- СПИСОК РАЗДЕЛА ----------

            // Toast
            Toast.success(t("forms.video_playlist_create.toasts.success_create"));

            // Закрываем форму
            form.modal?.close();

        } else {

            // Ответ без записи — сервер отклонил: показываем ошибку
            Toast.error(t("api.errors.server_error"));

        }

    } catch (error) {
        Logger.error(error);

        // Название обязательно
        if (getErrorMessage(error).includes("NAME_REQUIRED")) {
            name.classList.add("invalid");
            Toast.error(t("forms.video_playlist_create.toasts.name_required"));
            isToastShown = true;
        }

        // Название не подходит по формату
        if (getErrorMessage(error).includes("NAME_INVALID")) {
            name.classList.add("invalid");
            Toast.error(t("forms.video_playlist_create.toasts.name_invalid"));
            isToastShown = true;
        }

        // Описание не подходит по формату
        if (getErrorMessage(error).includes("ABOUT_INVALID")) {
            about.classList.add("invalid");
            Toast.error(t("forms.video_playlist_create.toasts.about_invalid"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("api.errors.server_error"));
        }

    } finally {

        // Снимаем защиту от повторного запуска
        creating.delete(form);

    }

}
