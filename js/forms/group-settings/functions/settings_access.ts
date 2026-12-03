// Импортируем utils
import { LocalStorage } from "../../../utils/local_storage.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";

/**
 * ***************************************************************************
 * Уровень доступа к настройкам сущности: создатель меняет любые поля,
 * модератор с правом редактирования — только название, описание и аватар.
 * ***************************************************************************
 */
export type SettingsAccess = "owner" | "editor";

/**
 * ***************************************************************************
 * Данные сущности для определения уровня доступа к настройкам (поля ответов
 * получения настроек сущностей).
 * ***************************************************************************
 */
export interface SettingsAccessRecord {

    /** Создатель сущности. */
    owner_id?: string;

    /** Право модератора редактировать профиль. */
    can_edit_info?: boolean;

    /** Право модератора управлять темами группы. */
    can_manage_topics?: boolean;

}

/**
 * ***************************************************************************
 * Определить уровень доступа к настройкам: создатель — полный доступ,
 * модератор с правом редактирования профиля — только название/описание/аватар.
 * @param record - Данные сущности.
 * @returns Уровень доступа.
 * ***************************************************************************
 */
export function resolveSettingsAccess(record: SettingsAccessRecord | null): SettingsAccess {

    // invariant: сессия создаётся при логине — у неё всегда есть user с id
    const sessionUser = LocalStorage.session?.user as { id?: string } | null;

    // Создатель меняет любые поля
    if (record?.owner_id && sessionUser?.id === record.owner_id) return "owner";

    return "editor";

}

/**
 * ***************************************************************************
 * Применить уровень доступа к разметке формы настроек: секции
 * `[data-owner-only]` видны только создателю, секции `[data-manage-topics]` —
 * создателю либо модератору с правом управления темами, секции
 * `[data-moderation-log]` — создателю либо модератору (по известным флагам
 * прав). Остальные секции (название, описание, аватар) доступны обоим
 * уровням.
 * @param tpl - Шаблон формы.
 * @param record - Данные сущности.
 * ***************************************************************************
 */
export function applySettingsAccess(tpl: HTMLElement, record: SettingsAccessRecord | null): void {

    const isOwner = resolveSettingsAccess(record) === "owner";

    // Поля и действия, доступные только создателю
    for (const section of tpl.querySelectorAll<HTMLElement>(":scope >.content [data-owner-only]")) {
        section.classList.toggle("hidden", !isOwner);
    }

    // Управление темами: создатель либо модератор с соответствующим правом
    const canManageTopics = isOwner || record?.can_manage_topics === true;
    for (const section of tpl.querySelectorAll<HTMLElement>(":scope >.content [data-manage-topics]")) {
        section.classList.toggle("hidden", !canManageTopics);
    }

    // Журнал модерации: создатель либо модератор (по любому из известных
    // флагов прав; остальное проверит сервер)
    const canModerationLog = isOwner || record?.can_edit_info === true || record?.can_manage_topics === true;
    for (const section of tpl.querySelectorAll<HTMLElement>(":scope >.content [data-moderation-log]")) {
        section.classList.toggle("hidden", !canModerationLog);
    }

}

/**
 * ***************************************************************************
 * Ошибка EDIT_INFO_ONLY: модератор прислал поле, доступное только создателю.
 * @param error - Перехваченная ошибка.
 * @returns true, если ошибка — попытка изменить поле создателя.
 * ***************************************************************************
 */
export function isEditInfoOnlyError(error: unknown): boolean {

    return getErrorMessage(error).includes("EDIT_INFO_ONLY");

}
