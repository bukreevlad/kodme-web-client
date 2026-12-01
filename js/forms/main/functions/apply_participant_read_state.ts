// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем forms
import { Main } from "../index.js";
import { Messages } from "../../messages/index.js";

// Импортируем functions
import { forwardReadId } from "./apply_read_state.js";

// Импортируем db
import { channelsTable } from "../db.js";

// Импортируем типы
import { isRecord } from "../types.js";

/**
 * ***************************************************************************
 * Данные позиции чтения собеседника: push `[channel-member]: update
 * participant viewed message` и событие личной ленты `participant_viewed`.
 * ***************************************************************************
 */
export interface ParticipantReadStateData {

    /** Id пользователя, чья позиция чтения обновилась. */
    user_id: string;

    /** Id канала (диалога). */
    channel_id: string;

    /** Id последнего просмотренного сообщения. */
    message_id: string;

}

/**
 * ***************************************************************************
 * Нагрузка — позиция чтения собеседника: сверяем идентификаторы (единственные
 * обязательные поля типа).
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на позицию чтения собеседника.
 * ***************************************************************************
 */
export function isParticipantReadStateData(value: unknown): value is ParticipantReadStateData {
    return isRecord(value)
        && typeof value.user_id === "string"
        && typeof value.channel_id === "string"
        && typeof value.message_id === "string";
}

/**
 * ***************************************************************************
 * Применить позицию чтения собеседника к локальным хранилищам и UI: галочки
 * прочтения своих сообщений в списке чатов и в открытом диалоге.
 *
 * Единая точка применения для живого push и догонки из личной ленты
 * (событие `participant_viewed`): позиция двигается только вперёд — отметки
 * с разных устройств собеседника и реплей догонки приходят в произвольном
 * порядке.
 * @param data - Данные позиции чтения собеседника.
 * @returns Promise, завершающийся после обновления хранилищ.
 * ***************************************************************************
 */
export async function applyParticipantReadState(data: ParticipantReadStateData): Promise<void> {

    try {

        // Позиция собеседника в IndexedDB (записи может не быть — событие могло
        // прийти раньше загрузки канала; удалённый канал не «воскресает»)
        const entityDB = await channelsTable().get(data.channel_id);

        if (entityDB) {

            const nextId = forwardReadId(entityDB.display_last_read_id, data.message_id);
            if (nextId !== entityDB.display_last_read_id) {
                await channelsTable().update(data.channel_id, { display_last_read_id: nextId });
            }

        }

        // =====================================

        // Store главного экрана: строка диалога перерисует галочку
        const main = FormsRegistry.getOwner<Main>("main");
        const channelStore = main?.store.get(data.channel_id);

        if (main && channelStore) {

            const nextId = forwardReadId(channelStore.display_last_read_id, data.message_id);
            if (nextId !== channelStore.display_last_read_id) {
                main.store.update(data.channel_id, { ...channelStore, display_last_read_id: nextId });
            }

        }

        // =====================================

        // Открытый диалог: перерисовываем статусы прочтения своих сообщений
        const messageForm = FormsRegistry.getOwner<Messages>(`messages:${data.channel_id}`);

        if (messageForm?.channel) {

            messageForm.channel.display_last_read_id = forwardReadId(messageForm.channel.display_last_read_id, data.message_id);

            messageForm.store.getAll().forEach(message => {

                // У системных сообщений такого метода нет — звонки сыплют
                // их десятками, и одна пропущенная проверка сыпала бы
                // ошибкой весь обход
                if (typeof message?.__updateStatusRead__ !== "function") return;

                message.__updateStatusRead__();

            });

        }

    } catch (error) {
        Logger.error(error);
    }

}
