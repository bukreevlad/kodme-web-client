// Импортируем utils
import { Themes } from "../../../utils/themes.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components формы
import { syncThemeSelection, updateCurrentThemeLabel } from "../components/theme_preset.js";

// Импортируем типы
import type { UserSettingDecorations } from "../index.js";

/**
 * ***************************************************************************
 * Сброс текущей темы на системную (готовая тема «Система»): применение
 * дефолтных палитр и синхронизация карточек тем формы.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export async function resetThemeHandler(form: UserSettingDecorations): Promise<void> {

    try {

        // Сбрасываем тему приложения
        Themes.resetCurrentTheme();

        // Синхронизируем UI: карточки тем и подпись активной темы
        syncThemeSelection(form);
        updateCurrentThemeLabel(form);

    } catch (error) {
        Logger.error(error);
    }

}
