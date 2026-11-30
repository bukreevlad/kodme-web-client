// Импортируем utils
import { LocalStorage } from "../../../utils/local_storage.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем типы
import type { AudioPlayerSettings } from "../index.js";

/**
 * ***************************************************************************
 * Сохранение флага плавной смены треков в настройки сессии; секция
 * длительности перехода показывается только при включённой плавности.
 * @param form - Экземпляр диалога настроек проигрывателя.
 * ***************************************************************************
 */
export function crossfadeChangeHandler(form: AudioPlayerSettings): void {

    try {

        // Переключатель входит в шаблон
        const input = form.tpl?.querySelector<HTMLInputElement>(`:scope >.content [name="crossfade"]`);
        if (!input) return;

        // Сессия пользователя
        const session = LocalStorage.session;
        if (!session) return;

        // Секция могла отсутствовать в старых сессиях — создаём с дефолтами
        const current = session.settings.audio_player ?? { crossfade_enabled: false, crossfade_duration: 3 };
        session.settings.audio_player = { ...current, crossfade_enabled: input.checked };
        LocalStorage.updateSession(session);

        // Показ/скрытие секции длительности
        form._toggleDurationSection(input.checked);

    } catch (error) {
        Logger.error(error);
    }

}
