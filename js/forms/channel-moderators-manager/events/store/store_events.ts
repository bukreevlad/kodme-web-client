// Импортируем events
import { subscribeItemAdded } from "./item_added.js";
import { subscribeItemRemoved } from "./item_removed.js";

// Импортируем типы
import type { ChannelModeratorsManager } from "../../index.js";

/**
 * ***************************************************************************
 * Подписки на стор формы менеджера модераторов канала (все подписки локальные —
 * живут вместе с формой и не требуют явной отписки).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function subscribeStoreEvents(form: ChannelModeratorsManager): void {

    subscribeItemAdded(form);
    subscribeItemRemoved(form);

}
