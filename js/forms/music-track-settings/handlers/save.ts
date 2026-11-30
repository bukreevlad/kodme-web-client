// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { saveMusicTrackSettingsRequest } from "../requests/save_settings.js";

// Импортируем типы
import type { MusicTrackSettings } from "../index.js";
import type { Music } from "../../music/index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Сохранение настроек трека: чтение полей формы, запрос, обновление строки
 * в списке раздела и закрытие формы при успехе.
 * @param form - Форма.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function saveHandler(form: MusicTrackSettings): Promise<void> {

    // Без шаблона сохранять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Устанавливаем элементы
    const title = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="title"]`);
    const artist = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="artist"]`);
    const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

    // Поля обязаны входить в шаблон — иначе сохранять и подсвечивать нечего
    if (!title || !artist || !isPublic) return;

    // Флаг, что тост уже показан
    let isToastShown = false;

    try {

        // Запрос
        await saveMusicTrackSettingsRequest({
            track_id: form.trackId,
            title: title.value,
            artist: artist.value.trim(),
            is_public: isPublic.checked
        });

        // ---------- СПИСОК РАЗДЕЛА ----------
        // Частичное обновление записи: стор сольёт поля и строка
        // перерисуется по событию item::updated
        const musicForm = FormsRegistry.getOwner<Music>("music");
        musicForm?.trackStore.update(form.trackId, {
            title: title.value,
            artist: artist.value.trim(),
            is_public: isPublic.checked
        });
        // ---------- СПИСОК РАЗДЕЛА ----------

        // Toast
        Toast.success(t("forms.music_track_settings.toasts.success_save"));

        // Закрываем форму
        form.modal?.close();

    } catch (error) {
        Logger.error(error);

        // Название не прошло валидацию сервера
        if (getErrorMessage(error).includes("TITLE_REQUIRED") || getErrorMessage(error).includes("INVALID_TITLE")) {
            title.focus();
            Toast.error(t("forms.music_track_settings.toasts.invalid_title"));
            isToastShown = true;
        }

        // Исполнитель не прошёл валидацию сервера
        if (getErrorMessage(error).includes("INVALID_ARTIST")) {
            artist.focus();
            Toast.error(t("forms.music_track_settings.toasts.invalid_artist"));
            isToastShown = true;
        }

        // Нет прав на управление треком
        if (getErrorMessage(error).includes("ACCESS_DENIED")) {
            Toast.error(t("forms.music_track_settings.toasts.access_denied"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("api.errors.server_error"));
        }

    }

}
