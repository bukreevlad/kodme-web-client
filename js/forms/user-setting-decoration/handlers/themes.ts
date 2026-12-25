// Импортируем utils
import { FormsRegistry } from "../../../core/managers/forms_registry.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем forms
import { Themes } from "../../themes/index.js";

// Импортируем типы
import type { UserSettingDecorations } from "../index.js";

/**
 * ***************************************************************************
 * Открытие формы выбора тем оформления (активирует открытую форму либо
 * создаёт новую). Текущая форма остаётся открытой — возврат из формы тем
 * возвращает к настройкам оформления.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function themesHandler(form: UserSettingDecorations): void {

    try {

        // Открываем форму тем оформления
        const opened = FormsRegistry.getOwner<Themes>("themes");
        if (opened) {
            opened.modal?.activate();
        } else {
            new Themes();
        }

    } catch (error) {
        Logger.error(error);
    }

}
