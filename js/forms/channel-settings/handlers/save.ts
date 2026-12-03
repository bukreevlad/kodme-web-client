// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем shared
import { isEditInfoOnlyError, resolveSettingsAccess } from "../functions/settings_access.js";

// Импортируем requests
import { saveSettingsRequest } from "../requests/save_settings.js";

// Импортируем типы
import type { ChannelSettings } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Сохранение настроек канала: чтение полей формы, запрос и закрытие при
 * успехе. Модератор с правом редактирования отправляет только название
 * и описание — поля создателя в запрос не попадают.
 * @param form - Форма.
 * ***************************************************************************
 */
export async function saveHandler(form: ChannelSettings): Promise<void> {

    // Без шаблона сохранять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Устанавливаем элементы
    let name = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="name"]`);
    let about = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="about"]`);

    // Поля обязаны входить в шаблон — иначе сохранять и подсвечивать нечего
    if (!name || !about) return;

    try {

        // Уровень доступа: создатель меняет любые поля, модератор — только
        // название и описание (поля создателя в запрос не попадают)
        const isOwner = resolveSettingsAccess(form.settings) === "owner";

        // Поля создателя читаем только в режиме создателя
        let visibility: "public" | "private" | undefined;
        let posting_mode: "all" | "admins" | undefined;
        let is_commenting: boolean | undefined;
        if (isOwner) {
            let isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);
            let isPosting = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-posting"]:checked`);
            let isCommenting = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-commenting"]`);

            // Поля обязаны входить в шаблон — иначе сохранять нечего
            if (!isPublic || !isPosting || !isCommenting) return;
            visibility = isPublic.checked ? "public" : "private";
            posting_mode = isPosting.value === "true" ? "all" : "admins";
            is_commenting = isCommenting.checked;
        }

        // Запрос (частичное обновление: присланные поля меняются)
        let response = await saveSettingsRequest({
            channel_id: form.channelId,
            name: name.value,
            about: about.value,
            ...(isOwner ? { visibility, posting_mode, is_commenting } : {})
        });

        // Проверка запроса
        if (response.status) {

            // Toast
            Toast.success(t("forms.channel_settings.toasts.success_save"));

            // Закрываем форму
            form.modal?.close();

        }

    } catch (error) {
        Logger.error(error);

        // Флаг, что тост уже показан
        let isToastShown = false;

        // Если название не прошло валидацию сервера
        if (getErrorMessage(error).includes("NAME_REQUIRED") || getErrorMessage(error).includes("NAME_INVALID")) {

            // Фокусируемся на поле названия
            name.focus();

            // Toast
            Toast.error(t("forms.channel_settings.toasts.invalid_name"));
            isToastShown = true;
        }

        // Если описание не прошло валидацию сервера
        if (getErrorMessage(error).includes("ABOUT_INVALID")) {

            // Фокусируемся на поле описания
            about.focus();

            // Toast
            Toast.error(t("forms.channel_settings.toasts.invalid_about"));
            isToastShown = true;
        }

        // Модератор попытался изменить поле, доступное только создателю
        if (!isToastShown && isEditInfoOnlyError(error)) {
            Toast.error(t("api.errors.edit_info_only"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("api.errors.server_error"));
        }

    }

}
