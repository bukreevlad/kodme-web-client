// Импортируем utils
import { FormsRegistry } from "../../../core/managers/forms_registry.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем forms
import { Video } from "../../video/index.js";

// Импортируем типы
import type { Menu } from "../index.js";

/**
 * ***************************************************************************
 * Открытие эфиров.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function videoHandler(form: Menu): void {

    try {

        // Открываем форму
        if (FormsRegistry.getOwner<Video>("video")) {
            FormsRegistry.getOwner<Video>("video")?.modal?.activate();
        } else {
            new Video();
        }

        // Закрываем меню
        form.modal?.close();

    } catch (error) {
        Logger.error(error);
    }

}
