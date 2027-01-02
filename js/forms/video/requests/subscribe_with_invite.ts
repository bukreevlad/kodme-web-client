// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";

/**
 * **************************************************************************
 * Данные запроса принятия приглашения-ссылки на торрент.
 **************************************************************************
 */
export interface SubscribeWithInviteData {

    /** Link приглашения (nanoid из ссылки /+<link>). */
    invite: string;

}

/**
 * **************************************************************************
 * Запрос принятия приглашения-ссылки на торрент
 * (`[torrents-media]: subscribe with invite`).
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код.
 * @param data - Данные запроса.
 * @returns Ответ сервера с id торрента.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 **************************************************************************
 */
export async function subscribeWithInviteRequest(data: SubscribeWithInviteData): Promise<Answer<{ torrent_id: string }>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<{ torrent_id: string }>("[torrents-media]: subscribe with invite", data);

}
