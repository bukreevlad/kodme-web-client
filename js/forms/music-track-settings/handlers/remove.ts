// Импортируем utils
import { FormsRegistry } from "../../../core/managers/forms_registry.js";
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { removeMusicRequest } from "../requests/remove.js";

// Импортируем dialogs
import { RemoveMusic } from "../dialogs/remove/index.js";

// Импортируем типы
import type { MusicTrackSettings } from "../index.js";
import type { Music } from "../../music/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Удаление трека: открывает диалог подтверждения, выполняет запрос
 * и убирает строку из списка раздела при успехе.
 * @param form - Форма.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function removeHandler(form: MusicTrackSettings): Promise<void> {

    // Флаг идущего удаления: защита от повторного запуска по двойному тапу
    let isRemoving = false;

    try {

        // Открываем диалог подтверждения
        const dialogConfirm = new RemoveMusic({
            trackId: form.trackId,
            callback: async (confirmed) => {
                if (!confirmed) return;

                // Удаление уже идёт — повторный запуск не строим
                if (isRemoving) return;
                isRemoving = true;

                try {

                    // Запрос
                    await removeMusicRequest({ track_id: form.trackId });

                } catch (error) {
                    Logger.error(error);

                    // Если нет доступа
                    if (getErrorMessage(error).includes("ACCESS_DENIED")) {
                        Toast.error(t("forms.music_track_settings.toasts.access_denied"));
                    } else {
                        // Прочая ошибка сервера
                        Toast.error(t("forms.music_track_settings.toasts.remove_error"));
                    }

                    // Позволяем повторить удаление
                    isRemoving = false;

                    return;
                }

                // Toast
                Toast.success(t("forms.music_track_settings.toasts.success_remove"));

                // Закрываем модальное окно подтверждения
                dialogConfirm?.modal?.close();

                // Закрываем форму настроек
                form.modal?.close();

                // Убираем строку из списка раздела (стор снимет DOM-копию сам)
                const musicForm = FormsRegistry.getOwner<Music>("music");
                musicForm?.trackStore.remove(form.trackId);
            }
        });

    } catch (error) {
        Logger.error(error);
    }

}
