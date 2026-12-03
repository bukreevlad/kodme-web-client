// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем forms
import { Main } from "../index.js";
import { GroupTopics } from "../../group-topics/index.js";
import { Messages } from "../../messages/index.js";

// Импортируем functions
import { updateUnreadIndicators } from "./update_unread_indicators.js";

// Импортируем db
import { channelsTable } from "../db.js";

// Импортируем типы
import { isRecord } from "../types.js";

/**
 * ***************************************************************************
 * Данные позиции чтения: то, что сервер возвращает в ответе на отметку
 * «прочитано до» и кладёт в push другим устройствам.
 * ***************************************************************************
 */
export interface ReadStateData {

    /** Id канала/темы. */
    channel_id: string;

    /** Id последнего просмотренного сообщения. */
    message_id: string;

    /** Число непрочитанных после отметки (серверное, авторитетное). */
    total_unread_messages?: number | string;

}

/**
 * ***************************************************************************
 * Применить позицию чтения и счётчик непрочитанных к локальным хранилищам
 * (IndexedDB, Store главного экрана, список тем группы, бейджи папок).
 *
 * Единая точка применения для ответа на отметку и для push другим устройствам:
 * счётчик непрочитанных везде берётся серверным («угаданных» локальных
 * вычитаний нет), а позиция чтения двигается только вперёд — отметки с
 * разных устройств приходят в произвольном порядке.
 * @param data - Данные позиции чтения.
 * @returns Promise, завершающийся после обновления хранилищ.
 * ***************************************************************************
 */
export async function applyReadState(data: ReadStateData): Promise<void> {

    try {

        // Патч записи: счётчик — серверное значение, позиция чтения уточняется
        // по текущему значению каждого хранилища (только вперёд)
        const patch: { last_read_id: string; total_unread_messages?: number | string } = {
            last_read_id: data.message_id
        };
        if (data.total_unread_messages !== undefined) patch.total_unread_messages = data.total_unread_messages;

        // Канал в IndexedDB (записи может не быть — событие могло прийти
        // раньше загрузки канала; удалённый канал не «воскресает»)
        const entityDB = await channelsTable().get(data.channel_id);

        if (entityDB) {

            patch.last_read_id = forwardReadId(entityDB.last_read_id, data.message_id);

            // Патч: удалённый параллельно канал не «воскресает»
            await channelsTable().update(data.channel_id, patch);

            // Тема группы: обновляем её строку в списке тем (бейдж темы);
            // строка самой группы перерисовывается из обновления строки темы
            if (entityDB.parent_channel_id) {

                const groupTopicsForm = FormsRegistry.getOwner<GroupTopics>(`group-topics:${entityDB.parent_channel_id}`);
                if (groupTopicsForm) groupTopicsForm.store.update(data.channel_id, { ...entityDB, ...patch });

            }

        }

        // =====================================

        // Store главного экрана
        const main = FormsRegistry.getOwner<Main>("main");
        const channelStore = main?.store.get(data.channel_id);

        if (main && channelStore) {

            const storePatch = {
                ...patch,
                last_read_id: forwardReadId(channelStore.last_read_id, data.message_id)
            };
            main.store.update(data.channel_id, { ...channelStore, ...storePatch });

            // Обновляем бейджи непрочитанных на вкладках папок
            updateUnreadIndicators(main);

        }

        // =====================================

        // Открытая форма чата: её локальная копия канала не отстаёт
        // от серверных значений
        const messagesForm = FormsRegistry.getOwner<Messages>(`messages:${data.channel_id}`);

        if (messagesForm?.channel) {

            messagesForm.channel.last_read_id = forwardReadId(messagesForm.channel.last_read_id, data.message_id);
            if (data.total_unread_messages !== undefined) messagesForm.channel.total_unread_messages = data.total_unread_messages;

        }

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * Нагрузка — данные позиции чтения: сверяем идентификаторы (единственные
 * обязательные поля типа), счётчик непрочитанных опционален.
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на позицию чтения.
 * ***************************************************************************
 */
export function isReadStateData(value: unknown): value is ReadStateData {
    return isRecord(value)
        && typeof value.channel_id === "string"
        && typeof value.message_id === "string"
        && (value.total_unread_messages === undefined
            || typeof value.total_unread_messages === "string"
            || typeof value.total_unread_messages === "number");
}

/**
 * ***************************************************************************
 * Позиция чтения двигается только вперёд.
 *
 * Id — UUID v7, в котором старшие биты содержат временную метку, поэтому
 * лексикографическое сравнение строк равносильно сравнению по времени
 * (и не теряет точность, как это делали бы числа выше 2^53).
 * @param current - Текущая позиция (null/undefined — позиции ещё нет).
 * @param next - Новая позиция.
 * @returns Позиция, которая не старее обеих.
 * ***************************************************************************
 */
export function forwardReadId(current: string | null | undefined, next: string): string {

    return current != null && current > next ? current : next;

}
