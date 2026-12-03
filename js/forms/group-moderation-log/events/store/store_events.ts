// Импортируем events
import { subscribeItemAdded } from "./item_added.js";
import { subscribeItemRemoved } from "./item_removed.js";

// Импортируем типы
import type { GroupModerationLog } from "../../index.js";

/**
 * ***************************************************************************
 * Подписки на стор формы журнала модерации (все подписки локальные — живут
 * вместе с формой и не требуют явной отписки).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeStoreEvents(form: GroupModerationLog): void {

    subscribeItemAdded(form);
    subscribeItemRemoved(form);

}
