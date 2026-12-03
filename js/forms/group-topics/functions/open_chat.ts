// Импортируем utils
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем forms
import { Messages } from "../../messages/index.js";

/**
 * ***************************************************************************
 * openChat - открыть чат из списка тем: активировать уже открытую форму
 * сообщений либо открыть новую. Список тем при этом не открывается повторно —
 * форма вызывается из него же.
 * @param channelId - Id канала (группы или темы).
 * ***************************************************************************
 */
export function openChat(channelId: string): void {

    const instance = FormsRegistry.getOwner<Messages>(`messages:${channelId}`);
    if (instance) {
        instance.modal?.activate();
        return;
    }

    new Messages({ channelId: channelId, ignoreGroupTopics: true });

}
