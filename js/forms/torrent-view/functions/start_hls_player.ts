// Импортируем сторонние пакеты
import Hls from "hls.js";

// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем functions
import { stopHLSPlayer } from "./stop_hls_player.js";

// Импортируем типы
import type { TorrentView } from "../index.js";

/**
 * ***************************************************************************
 * START_HLS_PLAYER - запуск воспроизведения файла торрента через HLS.
 *
 * @param form - Экземпляр формы.
 * @param hlsUrl - Адрес master.m3u8.
 * @returns Promise, разрешающийся после запуска (либо раннего выхода).
 * ***************************************************************************
 */
export async function startHLSPlayer(form: TorrentView, hlsUrl: string): Promise<void> {

    try {

        // Без адреса потока либо без <video> запускать нечего
        const video = form.video;
        if (!hlsUrl || !video) return;

        // Проверка поддержки протокола — ВЫШЕ остановки текущего движка:
        // иначе движок остановится без тоста, и лоадер останется крутиться
        // на чёрном экране
        const canPlayNatively = Boolean(video.canPlayType("application/vnd.apple.mpegurl"));

        if (!Hls.isSupported() && !canPlayNatively) {
            Logger.error("[app][torrent-view]: HLS не поддерживается");
            return;
        }

        // Останавливаем прошлый движок
        stopHLSPlayer(form);

        // Нативный HLS (Safari/iOS): MSE недоступен, но сам <video> умеет
        // играть m3u8. Отдаём ему URL напрямую и выходим — ниже код работает
        // только с экземпляром hls.js.
        if (!Hls.isSupported()) {
            video.src = hlsUrl;
            form.player?.play();
            return;
        }

        // Создаем проигрыватель
        const engine = new Hls({
            lowLatencyMode: true,
            enableWorker: true,
            backBufferLength: 15,
            manifestLoadingMaxRetry: 3,
            levelLoadingMaxRetry: 3,
            fragLoadingMaxRetry: 3,
            manifestLoadingRetryDelay: 2000,
            levelLoadingRetryDelay: 2000,
            fragLoadingRetryDelay: 2000,
            manifestLoadingTimeOut: 60000,
            levelLoadingTimeOut: 60000,
            fragLoadingTimeOut: 120000,
            liveSyncDurationCount: 2,
            liveMaxLatencyDurationCount: 3,
            maxLiveSyncPlaybackRate: 1.5,
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
        });
        form.streamEngine = { kind: "hls", player: engine };

        // Уровни подключаем ДО запуска загрузки: Video.js перечитывает
        // videoRenditions только на loadstart, позже меню «Качество» не появится
        form.player?.attachHls(engine);

        // Загрузка ресурсов.
        //
        // ПОРЯДОК ВАЖЕН: сначала цепляем медиа, потом грузим манифест. При
        // обратном порядке hls.js стартует загрузку «в никуда» и часть
        // сегментов теряется до появления MEDIA_ATTACHED.
        engine.attachMedia(video);

        engine.on(Hls.Events.MEDIA_ATTACHED, () => {
            Logger.debug("[app][torrent-view][hls]: Видеоэлемент доступен");
            engine.loadSource(hlsUrl);
        });

        // Обработка ошибок
        engine.on(Hls.Events.ERROR, (_event, data) => {

            if (data.details === "bufferStalledError") {
                Logger.debug("[app][torrent-view][hls]: Буферизация остановилась...");
                return;
            }

            // Фатальная ошибка
            if (data.fatal) {
                switch (data.type) {
                    case Hls.ErrorTypes.NETWORK_ERROR:
                        Logger.debug("[app][torrent-view][hls]: Сетевая ошибка, повтор...");
                        break;
                    case Hls.ErrorTypes.MEDIA_ERROR:
                        Logger.debug("[app][torrent-view][hls]: Ошибка мультимедиа, повтор...");
                        engine.recoverMediaError();
                        break;
                    default:
                        Logger.debug("[app][torrent-view][hls]: Невозможно продолжить, отключаем проигрыватель...");
                        stopHLSPlayer(form);
                        break;
                }
            }

        });

    } catch (error) {
        Logger.error(error);
    }

}
