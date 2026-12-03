// Импортируем functions
import { canManageTopic } from "./can_manage_topic.js";

// Импортируем типы
import type { GroupTopics } from "../index.js";

/**
 * ***************************************************************************
 * Показ кнопки создания темы в списке тем: доступна создателю и модератору
 * с правом управления темами.
 * @param form - Форма.
 * ***************************************************************************
 */
export function updateCreateButton(form: GroupTopics): void {

    // Без шаблона показывать нечего
    const button = form.tpl?.querySelector<HTMLElement>(":scope >.header [action-create]");
    if (!button) return;

    // hidden переключается парой с flex: смешивать display-утилиты нельзя
    const canManage = canManageTopic(form.channel);
    button.classList.toggle("hidden", !canManage);
    button.classList.toggle("flex", canManage);

}
