// Импортируем utils
import { FormsRegistry } from "../../../../../core/managers/forms_registry.js";
import { Logger } from "../../../../../utils/logs/logger.js";
import { getErrorName } from "../../../../../utils/helpers/error_util.js";

// Импортируем forms
import { Main } from "../../../index.js";

// Импортируем components
import { Toast } from "../../../../../components/toast.js";

// Импортируем db
import { channelsTable } from "../../../db.js";

// Импортируем типы
import type { ChannelRecord } from "../../../types.js";
import { t } from "../../../../../utils/i18n/index.js";

/**
 * Нагрузка события присутствия участника диалога (user_online_status).
 */
interface UserOnlineStatusData {

    /** Id канала (диалога). */
    channel_id: string;

    /** Id пользователя, чьё присутствие изменилось. */
    user_id: string;

    /** Пользователь в сети. */
    is_online: boolean;

    /** Время последней активности (ISO либо null) — актуально при уходе в офлайн. */
    last_action_at: string | null;

}

/**
 * Сужение нагрузки события до присутствия участника диалога.
 * @param value - Полезная нагрузка события.
 * @returns true, если значение похоже на нагрузку присутствия.
 */
function isUserOnlineStatusData(value: unknown): value is UserOnlineStatusData {
    return typeof value === "object" && value !== null
        && "channel_id" in value && typeof value.channel_id === "string"
        && "user_id" in value && typeof value.user_id === "string"
        && "is_online" in value && typeof value.is_online === "boolean"
        && "last_action_at" in value
        && (value.last_action_at === null || typeof value.last_action_at === "string");
}

/**
 * ***************************************************************************
 * Применяет событие присутствия участника диалога к локальным хранилищам:
 * запись диалога патчится в IndexedDB и сторе главного экрана (строка списка
 * и открытая форма сообщений перерисовываются подпиской item::updated).
 * Статус собеседника — присутствие другого участника: событие о собственном
 * присутствии (другие устройства) запись диалога не трогает.
 * @param data - Нагрузка события (id канала + присутствие пользователя).
 * @returns Promise<void>
 * ***************************************************************************
 */
export async function applyUserOnlineStatus(data: unknown): Promise<void> {

    try {

        // Нагрузка событий типизирована как unknown: работаем только с известной структурой
        if (!isUserOnlineStatusData(data)) return;

        // Запись диалога: стор первично, IndexedDB — запасной путь
        const main = FormsRegistry.getOwner<Main>("main");
        const channel = main?.store.get(data.channel_id) ?? await channelsTable().get(data.channel_id);
        if (!channel) return;

        // Событие о собственном присутствии — статус собеседника оно не меняет
        if (channel.display_user_id !== data.user_id) return;

        // Патч записи: удалённый параллельно диалог не «воскресает»
        const patch: Partial<ChannelRecord> = {
            display_user_is_online: data.is_online,
            display_last_action_at: data.last_action_at
        };
        await channelsTable().update(data.channel_id, patch);

        // Стор: строка списка и открытая форма сообщений перерисовываются
        // подпиской item::updated
        if (main?.store.get(data.channel_id)) main.store.update(data.channel_id, patch);

    } catch (error) {

        Logger.error("[app][feed]::user_online_status", error);

        // Если ошибка была вызвана IndexedDB
        if (getErrorName(error) === "QuotaExceededError" || getErrorName(error) === "ConstraintError") {
            Toast.error(t("forms.main.toasts.storage_write_failed"));
        }

    }

}
