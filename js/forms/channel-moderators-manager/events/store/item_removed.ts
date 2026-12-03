// Импортируем functions
import { updateEmptyState } from "../../functions/update_empty_state.js";

// Импортируем типы
import { isChannelModeratorRecord } from "../../types.js";
import type { ChannelModeratorsManager } from "../../index.js";

/**
 * ***************************************************************************
 * Подписка на удаление элемента из локального стора формы: обновляет
 * пустое состояние списка (DOM-копии строки стор снимает сам).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeItemRemoved(form: ChannelModeratorsManager): void {

    // Подписываемся на событие удаления элемента
    form.store.on("item::removed", (data) => {

        // Пейлоад типизирован как unknown: работаем только с записью модератора
        if (!isChannelModeratorRecord(data)) return;

        // Если удалили последнего модератора — показываем пустое состояние
        updateEmptyState(form);

    });

}
