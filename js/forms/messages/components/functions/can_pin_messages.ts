// Импортируем functions
import { getSessionUserId } from "../../../main/functions/session_identity.js";

// Импортируем типы
import type { ChannelRecord } from "../../types.js";

/**
 * ***************************************************************************
 * canPinMessages - право закреплять сообщения в канале.
 *
 * В личном диалоге и избранном закреплять может любой участник; в канале,
 * группе, теме и чатах — создатель (включая владельца родительской группы)
 * либо модератор с правом закрепления. Итоговую проверку выполняет сервер
 * (отказ — ACCESS_DENIED), UI показывает доступное.
 * @param channel - Канал формы.
 * @returns true, если закрепление доступно.
 * ***************************************************************************
 */
export function canPinMessages(channel: ChannelRecord | null | undefined): boolean {

    // Без канала права нет
    if (!channel) return false;

    // Личный диалог и избранное — закрепляет любой участник
    if (channel.kind === "dialog" || channel.kind === "favorite") return true;

    // Создатель либо модератор; отсутствие флага права (старые данные)
    // трактуем как разрешённое — точную проверку выполняет сервер
    const sessionUserId = getSessionUserId();
    return channel.owner_id === sessionUserId ||
        channel.parent_owner_id === sessionUserId ||
        (channel.is_moderator === true && channel.can_pin_messages !== false);

}
