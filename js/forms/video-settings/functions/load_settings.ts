// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";
import { Toggle } from "../../../components/toggle.js";

// Импортируем requests
import { getVideoSettingsRequest } from "../requests/get_settings.js";

// Импортируем типы
import type { VideoSettings } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Загрузка настроек видео: запрос meta и заполнение полей формы.
 * Ошибка запроса показывается тостом: с пустыми полями сохранять нельзя.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function loadSettings(form: VideoSettings): Promise<void> {

    // Без шаблона заполнять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    try {

        // Заполняем поля meta-данными видео (запрос — до гидратации
        // переключателя: checked ставится в атрибут)
        const response = await getVideoSettingsRequest({ video_id: form.videoId });
        const video = response.status ? response.data : null;
        if (!video) {

            // Сервер не отдал запись — сообщаем, поля остаются пустыми
            Toast.error(t("forms.video_settings.toasts.load_error"));
            return;

        }

        const title = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="title"]`);
        const about = tpl.querySelector<HTMLTextAreaElement>(`:scope >.content [name="about"]`);
        const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

        if (title) title.value = video.title;
        if (about) about.value = video.about ?? "";
        if (isPublic) isPublic.checked = video.is_public === true;

        // Активируем переключатели
        Toggle.hydrate(tpl);

    } catch (error) {
        Logger.error(error);

        // Fallback-тост обязателен
        Toast.error(t("forms.video_settings.toasts.load_error"));
    }

}
