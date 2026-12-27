// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";
import { ColorPicker } from "../../../components/color_picker.js";

// Импортируем requests
import { createThemeRequest } from "../requests/create.js";

// Импортируем типы
import type { ThemeCreate } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Создание темы оформления по данным формы: название и карта цветов
 * из пикеров.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export async function themeCreateHandler(form: ThemeCreate): Promise<void> {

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
        const response = await createThemeRequest({
            name: name.value,
            colors: colors ?? {},
            is_public: isPublic.checked
        });

        // Проверка запроса
        if (response.status) {

            // Toast
            Toast.success(t("forms.theme_create.toasts.success_create"));

            // Закрываем форму
            form.modal?.close();

        }

    } catch (error) {
        Logger.error(error);

        // Флаг, что тост уже показан
        let isToastShown = false;

        // Невалидные цвета (проверка до запроса)
        if (!colors) {
            Toast.error(t("forms.theme_create.toasts.error_colors"));
            isToastShown = true;
        }

        // Название обязательно
        if (getErrorMessage(error).includes("NAME_REQUIRED")) {
            name.classList.add("invalid");

            // Toast
            Toast.error(t("forms.theme_create.toasts.name_required"));
            isToastShown = true;
        }

        // Название не подходит по формату
        if (getErrorMessage(error).includes("NAME_INVALID")) {
            name.classList.add("invalid");

            // Toast
            Toast.error(t("forms.theme_create.toasts.name_invalid"));
            isToastShown = true;
        }

        // Если неверные цвета темы
        if (getErrorMessage(error).includes("COLORS_REQUIRED") || getErrorMessage(error).includes("COLORS_INVALID")) {

            // Toast
            Toast.error(t("forms.theme_create.toasts.error_colors"));
            isToastShown = true;

        }

        // Баг сервера: при создании темы сервер иногда отдаёт обработчик
        // с текстом ошибки "undefined" вместо кода errors. Ловим это отдельно,
        // чтобы ошибка не была «тихой»
        if (getErrorMessage(error).includes("undefined")) {

            // Toast
            Toast.error(t("forms.theme_create.toasts.error"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("api.errors.server_error"));
        }

    }

}
