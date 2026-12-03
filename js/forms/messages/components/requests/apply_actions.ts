// Импортируем config
import { Socket } from "../../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../../config/constants.js";

// Импортируем utils
import { genUuidv7 } from "../../../../utils/crypto/gen_uuidv7.js";

// Импортируем типы
import type { Answer } from "../../../../types/domain.js";

/**
 * Типы действий батча модерации.
 */
export type ModerationActionType = "remove_message" | "clean_user" | "ban" | "mute";

/**
 * Действие батча модерации (удаление сообщения, чистка, бан или мут).
 */
export interface ModerationAction {

    /** Тип действия. */
    type: ModerationActionType;

    /** Id сообщения (для remove_message). */
    message_id?: string | undefined;

    /** Id участника (для clean_user, ban и mute). */
    user_id?: string | undefined;

    /** Момент окончания мута (ISO); null либо отсутствие поля — навсегда. */
    until?: string | null | undefined;

    /** Причина ограничения, до 255 символов (для ban и mute). */
    reason?: string | null | undefined;

}

/**
 * Данные запроса пакетного применения действий (без request_id —
 * ключ идемпотентности генерируется при отправке).
 */
export interface ApplyActionsData {

    /** Id канала. */
    channel_id: string;

    /** Действия модерации, применяемые по очереди. */
    actions: ModerationAction[];

}

/**
 * Payload запроса пакетного применения действий (полный состав события).
 */
export interface ApplyActionsPayload extends ApplyActionsData {

    /** Клиентский ключ идемпотентности (UUIDv7, свежий на каждый вызов). */
    request_id: string;

}

/**
 * Результат одного действия батча.
 */
export interface ApplyActionResult {

    /** Тип действия (для неизвестного типа — строка запроса). */
    type: string;

    /** Статус выполнения. */
    status: "ok" | "error";

    /** Код отказа (при status = error). */
    code?: string | undefined;

    /** Текст отказа (при status = error). */
    message?: string | undefined;

}

/**
 * Ответ пакетного применения действий.
 */
export interface ApplyActionsResult {

    /** Результаты по действиям в порядке запроса. */
    results: ApplyActionResult[];

    /** Финальная точка ленты событий канала. */
    pts: number;

}

/**
 * ***************************************************************************
 * Пакетно применить действия модерации в канале.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу.
 * Каждый вызов генерирует свежий request_id: повторное нажатие после
 * отказа уходит новым запросом, а не повтором старого.
 * @param data - Данные запроса (канал и действия).
 * @returns Ответ сервера с результатами по действиям и новым pts.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function applyActionsRequest(data: ApplyActionsData): Promise<Answer<ApplyActionsResult>> {

    // Свежий ключ идемпотентности на каждый вызов
    const payload: ApplyActionsPayload = {
        channel_id: data.channel_id,
        request_id: genUuidv7(),
        actions: data.actions
    };

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<ApplyActionsResult>("[moderation]: apply actions", payload);

}
