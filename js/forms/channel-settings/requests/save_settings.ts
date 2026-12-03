// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * Данные запроса сохранения настроек канала (частичное обновление: присланные
 * поля меняются, не присланные остаются прежними; поля visibility,
 * posting_mode и is_commenting доступны только создателю).
 */
export interface ChannelSettingsSaveData {

    /** Id канала. */
    channel_id: string;

    /** Название. */
    name?: string | undefined;

    /** Описание. */
    about?: string | null | undefined;

    /** Публичный/Закрытый. */
    visibility?: "public" | "private" | undefined;

    /** Кто может написать. */
    posting_mode?: "all" | "admins" | undefined;

    /** Разрешено комментирование. */
    is_commenting?: boolean | undefined;

}

/**
 * ***************************************************************************
 * Запрос сохранения настроек канала.
 * @param data - Данные запроса.
 * @returns Успешный ответ сервера без полезной нагрузки.
 * @throws Error сервера — разбирает вызывающий код (saveHandler).
 * ***************************************************************************
 */
export async function saveSettingsRequest(data: ChannelSettingsSaveData): Promise<Answer> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck("[channel]: save settings", data);

}
