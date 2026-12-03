// Импортируем components
import { LogEntryItem } from "../../components/entry.js";

// Импортируем типы
import { isModerationLogEntry } from "../../types.js";
import type { ChannelModerationLog } from "../../index.js";

/**
 * ***************************************************************************
 * event: Обработка добавления записи журнала в UI.
 *
 * Страницы журнала выдаются свежими первыми и догружаются вниз (старые
 * записи) — строки всегда добавляются в конец списка.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeItemAdded(form: ChannelModerationLog): void {

    // Подписываемся на событие добавления нового элемента.
    // Стор локальный (живёт вместе с формой), утечки подписки нет
    form.store.on("item::added", (data) => {

        // Пейлоад типизирован как unknown: строку создаём только для записи журнала
        if (!isModerationLogEntry(data)) return;

        // Создаем DOM-элемент и добавляем в конец списка
        const item = new LogEntryItem(form, data);
        form.list?.appendChild(item.element);

    });

}
