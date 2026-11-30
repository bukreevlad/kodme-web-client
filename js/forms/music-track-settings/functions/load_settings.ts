// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";
import { Toggle } from "../../../components/toggle.js";

// Импортируем requests
import { getMusicTrackSettingsRequest } from "../requests/get_settings.js";

// Импортируем типы
import type { MusicTrackSettings } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Загрузка настроек трека: запрос meta и заполнение полей формы.
 * Ошибка запроса показывается тостом: с пустыми полями сохранять нельзя.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function loadSettings(form: MusicTrackSettings): Promise<void> {

    // Без шаблона заполнять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    try {

        // Заполняем поля meta-данными трека (запрос — до гидратации
        // переключателя: checked ставится в атрибут)
        const response = await getMusicTrackSettingsRequest({ track_id: form.trackId });
        const track = response.status ? response.data : null;
        if (!track) {

            // Сервер не отдал запись — сообщаем, поля остаются пустыми
            Toast.error(t("forms.music_track_settings.toasts.load_error"));
            return;

        }

        const title = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="title"]`);
        const artist = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="artist"]`);
        const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

        if (title) title.value = track.title;
        if (artist) artist.value = track.artist ?? "";
        if (isPublic) isPublic.checked = track.is_public === true;

        // Активируем переключатели
        Toggle.hydrate(tpl);

    } catch (error) {
        Logger.error(error);

        // Fallback-тост обязателен
        Toast.error(t("forms.music_track_settings.toasts.load_error"));
    }

}
