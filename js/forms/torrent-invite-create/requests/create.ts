// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем типы
import type { Answer } from "../../../types/domain.js";
import type { TorrentInvite } from "../../torrent-manage-invites/types.js";

/**
 * Данные запроса создания приглашения на торрент.
 */
export interface TorrentInviteCreateData {

    /** Id торрента. */
    torrent_id: string;

    /** Название приглашения. */
    name: string;

    /** Лимит использований; 0 — без лимита. */
    max_users: number;

}

/**
 * ***************************************************************************
 * Запрос создания приглашения на торрент.
 *
 * Модуль запроса только отправляет запрос и пробрасывает ошибку наружу:
 * разбирает её вызывающий код (см. handlers/create.ts).
 * @param data - Данные запроса.
 * @returns Ответ сервера созданным инвайтом.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений.
 * ***************************************************************************
 */
export async function createRequest(data: TorrentInviteCreateData): Promise<Answer<TorrentInvite>> {

    return await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<TorrentInvite>("[torrents-media]: create invite", data);

}
