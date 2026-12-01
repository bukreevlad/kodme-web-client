// Импортируем сторонние пакеты
import { parseBlob, selectCover } from "music-metadata";

// Импортируем utils
import { Logger } from "../logs/logger.js";

// Импортируем типы
import type { MediaInput, MediaMetadata, MediaTags } from "../../types/media.js";

/**
 * Результат чтения тегов аудио: текстовые теги и вложенная обложка.
 */
export interface AudioTagsResult {
    /** Теги контейнера (null у отсутствующих полей). */
    tags: MediaTags;
    /** Blob вложенной обложки либо null. */
    coverBlob: Blob | null;
    /** Длительность в секундах из контейнера либо null. */
    duration: number | null;
}

/**
 * Результат сбора метадаты аудио: метадата контракта v2 и обложка.
 */
export interface AudioMetadataResult {
    /** Метадата аудио (длительность, теги, пустые превью). */
    metadata: MediaMetadata;
    /** Blob обложки для последующей генерации превью либо null. */
    coverBlob: Blob | null;
}

// Максимум ожидания метаданных аудио. Без этого глюковый кодек (или файл,
// который телефон отдал с битым заголовком) держит импорт вложений намертво:
// обработка идёт в цикле по всем файлам и не должна вставать.
const DURATION_TIMEOUT_MS = 5000;

/**
 * ***************************************************************************
 * Читает длительность аудиофайла через нативный HTMLMediaElement.
 *
 * Запасной источник длительности: если контейнер её не сообщил (битый
 * заголовок), браузер умеет больше. Потоковые m3u8/аудио без полного тела
 * здесь не ожидаем — на вход всегда приходит локальный File.
 *
 * @param {File|Blob} file - Аудиофайл.
 * @returns {Promise<number|null>} - Длительность в секундах либо null.
 * ***************************************************************************
 */
function readDuration(file: MediaInput): Promise<number | null> {
    return new Promise<number | null>((resolve) => {

        const audio = document.createElement("audio");
        const url = URL.createObjectURL(file);

        // Снимаем обработчики и освобождаем blob-ссылку ровно один раз
        let done = false;
        const finish = (value: number | null) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            audio.onloadedmetadata = null;
            audio.onerror = null;
            try { URL.revokeObjectURL(url); } catch (e) { }
            audio.removeAttribute("src");
            audio.load();
            resolve(value);
        };

        const timer = setTimeout(() => {
            Logger.warn("[AudioMetadataExtractor] Таймаут чтения длительности");
            finish(null);
        }, DURATION_TIMEOUT_MS);

        audio.preload = "metadata";
        audio.muted = true;

        audio.onloadedmetadata = () => {
            const duration = audio.duration;

            // Infinity/NaN бывает у потоков и битых заголовков — такое
            // значение компоненты переведут в "00:00", поэтому не отдаём его.
            if (!Number.isFinite(duration) || duration < 0) {
                finish(null);
                return;
            }

            finish(duration);
        };

        audio.onerror = () => {
            Logger.warn("[AudioMetadataExtractor] Браузер не смог прочитать аудио");
            finish(null);
        };

        audio.src = url;

    });
}

/**
 * ***************************************************************************
 * Читает теги контейнера и вытаскивает встроенную обложку.
 *
 * Парсер общий с сервером (music-metadata): понимает MP4 (в т.ч. файлы
 * Apple с расширенным mdat), ID3, Vorbis и FLAC. Функция не бросает
 * исключений: отсутствие тегов — это норма (запись с телефона, WAV без
 * тегов), а не ошибка — возвращаем пустые теги и coverBlob = null.
 *
 * @param {File|Blob} file - Аудиофайл.
 * @returns {Promise<AudioTagsResult>} - Теги, обложка и длительность.
 * ***************************************************************************
 */
async function readTags(file: MediaInput): Promise<AudioTagsResult> {

    const empty: AudioTagsResult = {
        tags: { album: null, genre: null, title: null, artist: null },
        coverBlob: null,
        duration: null
    };

    try {

        const parsed = await parseBlob(file);
        const common = parsed.common;

        // Обложка: selectCover выбирает обложку альбома из всех картинок
        const picture = selectCover(common.picture ?? []);
        const coverBlob = picture
            ? new Blob([new Uint8Array(picture.data)], { type: picture.format || "image/jpeg" })
            : null;

        // Длительность из контейнера (null — контейнер не сообщил)
        const parsedDuration = parsed.format.duration;
        const duration = typeof parsedDuration === "number" && Number.isFinite(parsedDuration)
            ? parsedDuration
            : null;

        return {
            tags: {
                album: common.album ?? null,
                genre: common.genre?.[0] ?? null,
                title: common.title ?? null,
                artist: common.artist ?? null
            },
            coverBlob: coverBlob,
            duration: duration
        };

    } catch (error) {
        Logger.warn("[AudioMetadataExtractor] Ошибка чтения тегов:", error);
        return empty;
    }

}

/**
 * ***************************************************************************
 * Собирает метадату аудиофайла: оригинальные размеры, длительность, теги и
 * обложку для последующей генерации миниатюр.
 *
 * Повторяет серверный контракт metadata, чтобы компоненты вложений одинаково
 * работали с локальным файлом и с уже загруженным.
 *
 * @param {File|Blob} file - Аудиофайл (mp3, m4a, flac, wav, ogg).
 * @returns {Promise<AudioMetadataResult>} - Метадата и обложка.
 * ***************************************************************************
 */
export async function extractAudioMetadata(file: MediaInput): Promise<AudioMetadataResult> {
    try {

        // Теги, обложка и длительность — одним проходом парсера
        const { tags, coverBlob, duration } = await readTags(file);

        // Контейнер не сообщил длительность — спрашиваем браузер
        const finalDuration = duration ?? await readDuration(file);

        return {
            metadata: {
                hls: false,
                tags: tags,
                original: {
                    mime: file.type || "audio/mpeg",
                    size: file.size,
                    width: 0,
                    height: 0,
                    duration: finalDuration
                },
                qualities: [],
                wave_form: [],
                thumbnails: [],
                placeholder: ""
            },
            coverBlob: coverBlob
        };

    } catch (error) {
        Logger.warn("[AudioMetadataExtractor] Ошибка сбора метадаты:", error);

        // Возвращаем пустую метадату, чтобы не блокировать обработку
        return {
            metadata: {
                hls: false,
                tags: { album: null, genre: null, title: null, artist: null },
                original: {
                    mime: file.type || "audio/mpeg",
                    size: file.size,
                    width: 0,
                    height: 0,
                    duration: null
                },
                qualities: [],
                wave_form: [],
                thumbnails: [],
                placeholder: ""
            },
            coverBlob: null
        };
    }
}
