// Импортируем config
import { type ThemePreset } from "../../../config/theme_presets.js";

// Импортируем utils
import { Themes } from "../../../utils/themes.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { Toast } from "../../../components/toast.js";

// Импортируем components формы
import { syncThemeSelection, updateCurrentThemeLabel } from "../components/theme_preset.js";

// Импортируем типы
import type { UserSettingDecorations } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Выбор готовой темы оформления: применение палитры на лету, сохранение
 * в сессию и синхронизация индикаторов выбора карточек.
 * @param form - Экземпляр формы.
 * @param preset - Готовая тема.
 * ***************************************************************************
 */
export async function themePresetHandler(form: UserSettingDecorations, preset: ThemePreset): Promise<void> {

    try {

        // Применяем тему и сохраняем в сессию
        Themes.setAppTheme({
            theme: {
                id: preset.id,
                name: t(preset.name_key),
                scheme: preset.scheme,
                colors: preset.colors ?? {}
            },
            update_session: true
        });

        // Синхронизируем UI: индикаторы выбора карточек тем и подпись
        syncThemeSelection(form);
        updateCurrentThemeLabel(form);

    } catch (error) {
        Logger.error(error);
        Toast.error(t("forms.user_setting_decoration.theme_apply_error"));
    }

}
