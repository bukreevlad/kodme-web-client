// Импортируем functions
import { updateEmptyState } from "../../functions/update_empty_state.js";

// Импортируем типы
import { isModerationLogEntry } from "../../types.js";
import type { ChannelModerationLog } from "../../index.js";

/**
 * ***************************************************************************
 * Подписка на удаление элемента из локального стора формы: обновляет
 * пустое состояние списка (DOM-копии строки стор снимает сам).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeItemRemoved(form: ChannelModerationLog): void {

    // Подписываемся на событие удаления элемента
    form.store.on("item::removed", (data) => {

        // Пейлоад типизирован как unknown: работаем только с записью журнала
        if (!isModerationLogEntry(data)) return;

        // Если удалили последнюю запись — показываем пустое состояние
        updateEmptyState(form);

    });

}
