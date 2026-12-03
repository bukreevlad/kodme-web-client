// Импортируем utils
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { Logger } from "../../../../../utils/logs/logger.js";
import { getErrorName } from "../../../../../utils/helpers/error_util.js";

// Импортируем forms
import { Main } from "../../../index.js";
import { Messages } from "../../../../messages/index.js";
import { GroupTopics } from "../../../../group-topics/index.js";
import { GroupTopicsManager } from "../../../../group-topics-manager/index.js";

// Импортируем functions
import { openChat } from "../../../../group-topics/functions/open_chat.js";

// Импортируем components
import { Toast } from "../../../../../components/toast.js";

// Импортируем db
import { channelsTable, messagesTable, pendingMessagesTable } from "../../../db.js";

// Импортируем типы
import { isRecord } from "../../../types.js";
import { t } from "../../../../../utils/i18n/index.js";

/**
 * Нагрузка удаления канала: id самого канала либо id родителя (для тем).
 */
interface ChannelRemovePayload {

    /** Id удалённого канала. */
    id?: string;

    /** Id родительской группы (приходит вместо id, когда удаляется тема). */
    channel_id?: string;

}

/**
 * Значение — нагрузка удаления канала (id канала либо его группы).
 * @param value - Проверяемое значение.
 * @returns true, если значение похоже на нагрузку.
 */
function isChannelRemovePayload(value: unknown): value is ChannelRemovePayload {
    return isRecord(value) && (typeof value.id === "string" || typeof value.channel_id === "string");
}

/**
 * ***************************************************************************
 * Применяет событие удаления канала к локальным хранилищам и UI: канал и
 * его темы вычищаются из локальной БД вместе с сообщениями, из сайдбара
 * и открытых форм.
 * @param data - Нагрузка события (id канала либо id его группы).
 * @returns {void}
 * ***************************************************************************
 */
export async function applyChannelRemove(data: unknown): Promise<void> {
    Logger.debug("[app][feed]::channel_removed", data);

    try {

        // Нагрузка сокета типизирована как unknown: чистим только по id сущности
        if (!isChannelRemovePayload(data)) return;

        // Запоминаем параметры
        const entityId = data.id || data.channel_id;
        if (!entityId) return;

        // Собираем все ID, которые нужно вычистить (канал + темы)
        const idsToRemove = [entityId];

        // Проверяем наличие сущности в IndexedDB
        const entity = await channelsTable().get(entityId);
        if (entity) {

            // Если это группа — ищем темы
            const childTopics = await channelsTable()
                .where("parent_channel_id")
                .equals(entityId)
                .toArray();

            if (childTopics.length > 0) {
                childTopics.forEach(topic => idsToRemove.push(topic.id));
            }

        }

        // Чат удалённой темы открыт — после зачистки пользователь возвращается
        // в «Общий» чат группы (у группы с темами чат тоже закрывается, но
        // возвращаться некуда — навигация только для темы)
        const topicChatWasOpen = entity?.parent_channel_id != null
            && FormsRegistry.getOwner<Messages>(`messages:${entityId}`) != null;

        // Массовая очистка сообщений (для всех найденных id)
        for (const id of idsToRemove) {

            // Удаляем основные сообщения
            const msgKeys = await messagesTable()
                .where("channel_id")
                .equals(id)
                .primaryKeys();
            if (msgKeys.length > 0) await messagesTable().bulkDelete(msgKeys);

            // Удаляем временные сообщения
            const pendingKeys = await pendingMessagesTable()
                .where("channel_id")
                .equals(id)
                .primaryKeys();
            if (pendingKeys.length > 0) await pendingMessagesTable().bulkDelete(pendingKeys);

            // Если открыта форма сообщений для этого ID — чистим её Store
            const messageForm = FormsRegistry.getOwner<Messages>(`messages:${id}`);
            if (messageForm) {
                if (messageForm.store) messageForm.store.removeAll();
                messageForm.modal?.close();
            }

        }

        // Удаление каналов из бд
        await channelsTable().bulkDelete(idsToRemove);

        // Очистка ui (сайдбар и формы тем)
        // Main-инстанс создаётся при старте приложения — без него
        // чистить нечего
        const main = FormsRegistry.getOwner<Main>("main");
        if (!main) return;

        idsToRemove.forEach(id => {

            // Удаляем из главного стора (сайдбар)
            main.store.remove(id);

            // Если это была открытая форма топиков
            const groupTopicsForm = FormsRegistry.getOwner<GroupTopics>(`group-topics:${id}`);
            if (groupTopicsForm) {
                if (groupTopicsForm.store) groupTopicsForm.store.removeAll();
                groupTopicsForm.modal?.close();
            }

        });

        // Если удаленный объект сам был темой, уведомляем формы родительской группы
        if (entity?.parent_channel_id) {
            const parentGroupForm = FormsRegistry.getOwner<GroupTopics>(`group-topics:${entity.parent_channel_id}`);
            if (parentGroupForm) {
                parentGroupForm.store.remove(entityId);
            }

            // Открытый менеджер тем группы тоже переживает удаление строки
            const managerForm = FormsRegistry.getOwner<GroupTopicsManager>(`group-topics-manager:${entity.parent_channel_id}`);
            if (managerForm) {
                managerForm.store.remove(entityId);
            }
        }

        // Удалённая тема была открыта чатом — возвращаемся в «Общий» чат группы
        if (topicChatWasOpen && entity?.parent_channel_id) {
            openChat(entity.parent_channel_id);
        }

        Logger.debug(`[app][ws][channel:remove]: Полная зачистка завершена для ${idsToRemove.length} сущностей`);

    } catch (error) {
        Logger.error(error);

        // Если ошибка была вызвана IndexedDB
        if (getErrorName(error) === "QuotaExceededError" || getErrorName(error) === "ConstraintError") {
            Toast.error(t("forms.main.toasts.storage_write_failed"));
        }
    }
}
