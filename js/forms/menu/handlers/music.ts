// Загружаем реестр форм
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Загружаем формы
import { Music } from "../../music/index.js";

// Загружаем типы
import type { Menu } from "../index.js";

/**
 * ***************************************************************************
 * Открытие раздела «Музыка»: повторное нажатие активирует уже открытую
 * форму, иначе создаётся новая.
 * @param form - Форма меню.
 * ***************************************************************************
 */
export function musicHandler(form: Menu): void {

    // Открываем раздел «Музыка» или активируем уже открытый
    if (FormsRegistry.getOwner<Music>("music")) {
        FormsRegistry.getOwner<Music>("music")?.modal?.activate();
    } else {
        new Music();
    }

    // Закрываем меню
    form.modal?.close();

}
