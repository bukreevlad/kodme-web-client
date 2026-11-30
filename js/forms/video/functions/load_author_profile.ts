// Загружаем utils
import { Logger } from "../../../utils/logs/logger.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { Avatars } from "../../../components/avatars.js";

// Импортируем requests
import { getUserInfoRequest } from "../../user-profile/requests/get_user_info.js";

// Импортируем типы
import type { Video } from "../index.js";

/**
 * ***************************************************************************
 * Шапка страницы автора: имя и аватар из профиля + скрытие действий
 * создания (их место — раздел «Видео», страница автора их не дублирует).
 *
 * Fallback — имя с карточки (displayName): при недоступности профиля
 * страница остаётся работоспособной.
 *
 * @param form - Экземпляр формы в режиме страницы автора.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function loadAuthorProfile(form: Video): Promise<void> {

    // Без шаблона или вне режима автора — настраивать нечего
    if (!form.ownerId || !form.tpl) return;

    try {

        // Действия создания не дублируются на странице автора
        const actions = form.tpl.querySelectorAll<HTMLElement>(
            "[action-create-cast], [action-upload-video], [action-create-playlist]"
        );
        for (const action of actions) action.classList.add("hidden");

        // Профиль автора: имя, аватар, описание
        const response = await getUserInfoRequest({ user_id: form.ownerId });
        const profile = response.status ? response.data : null;
        if (!profile) return;

        // Имя в шапке и в пилюле рабочего места
        const title = form.tpl.querySelector<HTMLElement>(":scope >.header [data-title]");
        if (title) title.textContent = profile.display_name;
        if (form.modal) FormsRegistry.update(form.modal.options.id, { title: profile.display_name });

        // Аватар в шапке
        const avatarElement = form.tpl.querySelector<HTMLElement>(":scope >.header [data-author-avatar]");
        if (avatarElement) {
            form.authorAvatar = new Avatars({
                element: avatarElement,
                id: profile.id,
                name: profile.display_name,
                image: profile.avatar,
                size: "sm"
            });
        }

    } catch (error) {

        // Фолбэк: остаётся имя с карточки (запрос профиля мог не пройти)
        Logger.debug("[app][video][author-profile]:", error);

    }

}
