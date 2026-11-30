// Импортируем utils
import { FormsRegistry } from "../../../core/managers/forms_registry.js";
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { removeVideoRequest } from "../requests/remove.js";

// Импортируем dialogs
import { RemoveVideo } from "../dialogs/remove/index.js";

// Импортируем типы
import type { VideoSettings } from "../index.js";
import type { Video } from "../../video/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Удаление видео: открывает диалог подтверждения, выполняет запрос
 * и убирает карточку из списка раздела при успехе.
 * @param form - Форма.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function removeHandler(form: VideoSettings): Promise<void> {

    // Флаг идущего удаления: защита от повторного запуска по двойному тапу
    let isRemoving = false;

    try {

        // Открываем диалог подтверждения
        const dialogConfirm = new RemoveVideo({
            videoId: form.videoId,
            callback: async (confirmed) => {
                if (!confirmed) return;

                // Удаление уже идёт — повторный запуск не строим
                if (isRemoving) return;
                isRemoving = true;

                try {

                    // Запрос
                    await removeVideoRequest({ video_id: form.videoId });

                } catch (error) {
                    Logger.error(error);

                    // Если нет доступа
                    if (getErrorMessage(error).includes("ACCESS_DENIED")) {
                        Toast.error(t("forms.video_settings.toasts.access_denied"));
                    } else {
                        // Прочая ошибка сервера
                        Toast.error(t("forms.video_settings.toasts.remove_error"));
                    }

                    // Позволяем повторить удаление
                    isRemoving = false;

                    return;
                }

                // Toast
                Toast.success(t("forms.video_settings.toasts.success_remove"));

                // Закрываем модальное окно подтверждения
                dialogConfirm?.modal?.close();

                // Закрываем форму настроек
                form.modal?.close();

                // Убираем карточку из списка раздела (стор снимет DOM-копию сам)
                const videoForm = FormsRegistry.getOwner<Video>("video");
                videoForm?.videoStore.remove(form.videoId);
            }
        });

    } catch (error) {
        Logger.error(error);
    }

}
