// Импортируем utils
import { LocalStorage } from "../../../utils/local_storage.js";

// Импортируем типы
import { isRecord } from "../../main/types.js";
import type { ChannelRecord } from "../../main/types.js";

/**
 * ***************************************************************************
 * canManageTopic - право управления темами: создатель группы или темы
 * управляет всегда, модератор — по флагу `can_manage_topics`. Признака права
 * в записи нет — действия показываются как соседние, окончательное решение
 * остаётся за сервером (отказ придёт тостом).
 * @param group - Запись группы.
 * @param topic - Запись темы (без неё — право создания тем в группе).
 * @returns true, если действия над темами можно показывать.
 * ***************************************************************************
 */
export function canManageTopic(group: ChannelRecord | null | undefined, topic?: ChannelRecord | null): boolean {

    // Создатель группы или темы управляет темами всегда
    const user: unknown = LocalStorage.session?.user;
    const userId = isRecord(user) && typeof user.id === "string" ? user.id : null;
    if (userId) {
        if (userId === group?.owner_id || userId === group?.parent_owner_id) return true;
        if (userId === topic?.owner_id || userId === topic?.parent_owner_id) return true;
    }

    // Право модератора: false — запрет явный, признак отсутствует — показываем
    const flag = topic?.can_manage_topics ?? group?.can_manage_topics;
    return flag !== false;

}
