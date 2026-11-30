// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { saveVideoSettingsRequest } from "../requests/save_settings.js";

// Импортируем типы
import type { VideoSettings } from "../index.js";
import type { Video } from "../../video/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Сохранение настроек видео: чтение полей формы, запрос, обновление карточки
 * в списке раздела и закрытие формы при успехе.
 * @param form - Форма.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function saveHandler(form: VideoSettings): Promise<void> {

    // Без шаблона сохранять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Устанавливаем элементы
    const title = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="title"]`);
    const about = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="about"]`);
    const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

    // Поля обязаны входить в шаблон — иначе сохранять и подсвечивать нечего
    if (!title || !about || !isPublic) return;

    // Флаг, что тост уже показан
    let isToastShown = false;

    try {

        // Запрос
        await saveVideoSettingsRequest({
            video_id: form.videoId,
            title: title.value,
            about: about.value,
            is_public: isPublic.checked
        });

        // ---------- СПИСОК РАЗДЕЛА ----------
        // Частичное обновление записи: стор сольёт поля и карточка
        // перерисуется по событию item::updated
        const videoForm = FormsRegistry.getOwner<Video>("video");
        videoForm?.videoStore.update(form.videoId, {
            title: title.value,
            about: about.value,
            is_public: isPublic.checked
        });
        // ---------- СПИСОК РАЗДЕЛА ----------

        // Toast
        Toast.success(t("forms.video_settings.toasts.success_save"));

        // Закрываем форму
        form.modal?.close();

    } catch (error) {
        Logger.error(error);

        // Название не прошло валидацию сервера
        if (getErrorMessage(error).includes("TITLE_REQUIRED") || getErrorMessage(error).includes("INVALID_TITLE")) {
            title.focus();
            Toast.error(t("forms.video_settings.toasts.invalid_title"));
            isToastShown = true;
        }

        // Описание не прошло валидацию сервера
        if (getErrorMessage(error).includes("INVALID_ABOUT")) {
            about.focus();
            Toast.error(t("forms.video_settings.toasts.invalid_about"));
            isToastShown = true;
        }

        // Нет прав на управление видео
        if (getErrorMessage(error).includes("ACCESS_DENIED")) {
            Toast.error(t("forms.video_settings.toasts.access_denied"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("api.errors.server_error"));
        }

    }

}
