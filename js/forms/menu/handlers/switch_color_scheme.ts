// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { Icons } from "../../../utils/icons.js";
import { Themes } from "../../../utils/themes.js";

// Импортируем типы
import type { Menu } from "../index.js";

/**
 * ***************************************************************************
 * Быстрое переключение светлой/тёмной схемы: включает дефолтную палитру
 * схемы и сбрасывает выбранную тему.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export async function switchColorSchemeHandler(form: Menu): Promise<void> {

    try {

        // Кнопка переключения
        const button = form.tpl?.querySelector(":scope >.header [action-swith-color-scheme]");

        // Проверяем выбранный режим; `?? ""` не даёт записать в кнопку
        // строку "undefined" при отсутствии иконки
        if (document.documentElement.hasAttribute("data-theme")) {

            // Устанавливаем светлую дефолтную палитру
            Themes.setAppTheme({ theme: { id: "light", scheme: "light" }, update_session: true });
            if (button) button.innerHTML = Icons.icon("Moon")?.outerHTML ?? "";

        } else {

            // Устанавливаем тёмную дефолтную палитру
            Themes.setAppTheme({ theme: { id: "dark", scheme: "dark" }, update_session: true });
            if (button) button.innerHTML = Icons.icon("Sun")?.outerHTML ?? "";

        }

    } catch (error) {
        Logger.error(error);
    }

}
