// Импортируем utils
import { LocalStorage } from "../../../utils/local_storage.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем типы
import type { AudioPlayerSettings } from "../index.js";

/**
 * ***************************************************************************
 * Сохранение длительности перехода (2–6 секунд) в настройки сессии.
 * @param form - Экземпляр диалога настроек проигрывателя.
 * ***************************************************************************
 */
export function durationChangeHandler(form: AudioPlayerSettings): void {

    try {

        // Выбранная карточка длительности
        const input = form.tpl?.querySelector<HTMLInputElement>(`:scope >.content [name="crossfade-duration"]:checked`);
        if (!input) return;

        // Сессия пользователя
        const session = LocalStorage.session;
        if (!session) return;

        // Секция могла отсутствовать в старых сессиях — создаём с дефолтами
        const current = session.settings.audio_player ?? { crossfade_enabled: false, crossfade_duration: 3 };
        session.settings.audio_player = { ...current, crossfade_duration: Number(input.value) };
        LocalStorage.updateSession(session);

    } catch (error) {
        Logger.error(error);
    }

}
