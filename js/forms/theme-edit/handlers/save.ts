// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";
import { ColorPicker } from "../../../components/color_picker.js";

// Импортируем requests
import { saveThemeRequest } from "../requests/save.js";

// Импортируем типы
import type { ThemeEdit } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Сохранение темы оформления: название и карта цветов из пикеров,
 * разбор кодов ошибок сервера при неудаче.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export async function saveHandler(form: ThemeEdit): Promise<void> {

    // Без шаблона сохранять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Устанавливаем элементы
    const name = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="name"]`);
    const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

    // Поля обязаны входить в форму — иначе сохранять и подсвечивать нечего
    if (!name || !isPublic) return;

    // Карта цветов темы из пикеров (null — есть невалидные значения)
    const colors = ColorPicker.read(tpl);

    try {

        // Запрос
        const response = await saveThemeRequest({
            theme_id: form.themeId,
            name: name.value,
            colors: colors ?? {},
            is_public: isPublic.checked
        });

        // Проверка запроса
        if (response.status) {

            // Toast
            Toast.success(t("forms.theme_edit.toasts.success_save"));

            // Закрываем форму
            form.modal?.close();

        }

    } catch (error) {
        Logger.error(error);

        // Флаг, что тост уже показан
        let isToastShown = false;

        // Невалидные цвета (проверка до запроса)
        if (!colors) {
            Toast.error(t("forms.theme_edit.toasts.error_colors"));
            isToastShown = true;
        }

        // Название обязательно
        if (getErrorMessage(error).includes("NAME_REQUIRED")) {
            name.classList.add("invalid");

            // Toast
            Toast.error(t("forms.theme_edit.toasts.name_required"));
            isToastShown = true;
        }

        // Название не подходит по формату
        if (getErrorMessage(error).includes("NAME_INVALID")) {
            name.classList.add("invalid");

            // Toast
            Toast.error(t("forms.theme_edit.toasts.name_invalid"));
            isToastShown = true;
        }

        // Если неверные цвета темы
        if (getErrorMessage(error).includes("COLORS_REQUIRED") || getErrorMessage(error).includes("COLORS_INVALID")) {

            // Toast
            Toast.error(t("forms.theme_edit.toasts.error_colors"));
            isToastShown = true;

        }

        // Баг сервера: при сохранении темы сервер иногда отдаёт обработчик
        // с текстом ошибки "undefined" вместо кода errors. Ловим это отдельно,
        // чтобы ошибка не была «тихой»
        if (getErrorMessage(error).includes("undefined")) {

            // Toast
            Toast.error(t("forms.theme_edit.toasts.error"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("api.errors.server_error"));
        }

    }

}
