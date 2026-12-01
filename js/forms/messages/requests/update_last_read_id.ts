// Импортируем config
import { Socket } from "../../../config/socket.js";
import { SOCKET_REQUEST_TIMEOUT } from "../../../config/constants.js";

// Импортируем functions
import { applyReadState } from "../../main/functions/apply_read_state.js";
import type { ReadStateData } from "../../main/functions/apply_read_state.js";

/**
 * Данные отметки «прочитано до».
 */
export interface UpdateLastViewedData {

    /** Id канала. */
    id: string;

    /** Id последнего просмотренного сообщения. */
    message_id: string;

}

/**
 * ***************************************************************************
 * Отправить отметку «прочитано до» и применить серверный ответ (фактическая
 * позиция + авторитетный счётчик непрочитанных) к локальным хранилищам.
 *
 * Локальные счётчики здесь НЕ вычисляются: сервер возвращает реальное число
 * непрочитанных, оно и перетирает локальные значения. Ограничение частоты
 * отправки делает `functions/last_viewed_batcher.js` (у каждого чата своя
 * отметка).
 *
 * @param data - Данные отметки.
 * @throws Ошибка сокета/таймаута пробрасывается без изменений: её логирует,
 *   показывает и повторяет вызывающий код (бэтчер).
 * ***************************************************************************
 */
export async function updateLastViewedMessageIdRequest(data: UpdateLastViewedData): Promise<void> {

    // Отправляем на сервер. Ошибку НЕ проглатываем: её логирует и показывает
    // вызывающий код (бэтчер) — так пользователь увидит причину
    const response = await Socket.client.timeout(SOCKET_REQUEST_TIMEOUT)
        .emitWithAck<ReadStateData>("[channel-member]: update last viewed message", {
            message_id: data.message_id
        });

    // Серверный ответ перетирает локальные значения (IndexedDB, Store
    // главного экрана, список тем, бейджи папок)
    if (response?.status && response.data) await applyReadState(response.data);

}
