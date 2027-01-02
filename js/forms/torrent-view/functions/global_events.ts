// Импортируем utils
import { LocalStorage } from "../../../utils/local_storage.js";

// Импортируем типы
import type { TorrentView } from "../index.js";

/**
 * ***************************************************************************
 * GLOBAL_EVENTS - глобальные события медиа для формы просмотра торрента.
 *
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function globalEvents(form: TorrentView): void {

    // Если подписка уже стоит — не дублируем её
    if (form.boundGlobalMediaHandler) {
        window.removeEventListener("[app][audio]::media-play", form.boundGlobalMediaHandler);
    }

    // Слушаем глобальные события
    form.boundGlobalMediaHandler = (e: Event) => {

        // invariant: detail.type — "audio" либо "video", а для видео
        // отправитель (плееры приложения) всегда кладёт id медиа
        const detail = (e as CustomEvent<{ type: string; id?: string }>).detail;

        // Паузим это видео, если:
        // 1. Включили аудио
        // 2. Включили другое видео (ID не совпадает с нашим)
        const isForeignMedia =
            detail.type === "audio" ||
            (detail.type === "video" && detail.id !== form.file?.id);

        if (!isForeignMedia) return;

        // Плеер мог быть уже уничтожен (форма закрыта, событие в очереди)
        if (!form.player) return;

        const typeAction = LocalStorage.session?.settings.broadcasts.type_global_media_event;

        // Применяем выбранный пользователем тип реакции
        if (typeAction === "paused") {
            form.player.stop();
        } else if (typeAction === "muted") {
            form.player.volume = 0;
        }

    };

    window.addEventListener("[app][audio]::media-play", form.boundGlobalMediaHandler);

}
