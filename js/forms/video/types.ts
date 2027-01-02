// Импортируем utils
import type { StoreAddOptions, StoreItem } from "../../utils/store.js";
import type { Thumbnail } from "../../utils/helpers/get_thumbnail_size_query.js";

// Импортируем доменные типы медиа
import type { MediaOriginal, MediaRendition } from "../../types/media.js";

/**
 * Направление загрузки страницы списка трансляций (keyset-пагинация).
 */
export type BroadcastDirection = "prev" | "next";

/**
 * Обложка трансляции: документ storage с серверными миниатюрами.
 */
export interface CastThumbnail {

    /** Id документа в storage (строится URL превью). */
    id: string;

    /** Токен доступа к файлу. */
    token?: string;

    /** Метаданные файла (из них берутся миниатюры; null — метаданных нет). */
    metadata?: {

        /** Список серверных миниатюр. */
        thumbnails?: Thumbnail[];

        /** LQIP-placeholder (data-URI размытого превью). */
        placeholder?: string | null;

    } | null;

}

/**
 * ***************************************************************************
 * BroadcastCast - трансляция в хранилище формы (карточка списка).
 *
 * Поля — только те, что реально читает код формы: карточка списка и
 * сокет-обновление.
 ***************************************************************************
 */
export interface BroadcastCast extends StoreItem {

    /** Id трансляции (UUID сервера). */
    id: string;

    /** Название трансляции. */
    name: string;

    /** Id владельца трансляции. */
    owner_id?: string;

    /** Отображаемое имя автора (имя либо короткая ссылка бота). */
    created_display_name?: string | null;

    /** Флаг «идёт эфир» (бейдж LIVE). */
    is_live?: boolean;

    /**
     * Токен просмотра потока (есть только при `is_live`): клиент строит по
     * нему адрес плеера. Срок действия — 6 часов.
     */
    access_token?: string;

    /** Документ обложки трансляции. */
    thumbnail?: CastThumbnail | null;

}

/**
 * ***************************************************************************
 * Опции добавления трансляции в стор, дополненные направлением вставки.
 *
 * Стор пробрасывает options подписчикам `item::added` как есть (см.
 * Store.add → emit), поэтому направление ["prev" | "next"] реально доходит
 * до карточки списка — оно объявлено здесь, в месте использования.
 ***************************************************************************
 */
export interface BroadcastStoreAddOptions extends StoreAddOptions {

    /** Направление вставки пачки ["prev" | "next"]. */
    direction?: BroadcastDirection | undefined;

}

/**
 * ***************************************************************************
 * Сужение опций add до варианта с направлением: сверяемся guard'ом, потому
 * что в базовом типе опций поле direction не объявлено.
 * @param options - Опции из события item::added.
 * @returns true, если опции содержат направление вставки.
 ***************************************************************************
 */
export function hasDirection(options: StoreAddOptions | undefined): options is BroadcastStoreAddOptions {
    return typeof options === "object" && options !== null && "direction" in options;
}

/**
 * ***************************************************************************
 * Сужение payload'а стора до трансляции.
 *
 * Данные приходят из хранилища формы, но тип события стора — unknown,
 * поэтому сверяемся guard'ом, а не приведением типов.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это трансляция с id-строкой.
 ***************************************************************************
 */
export function isBroadcastCast(payload: unknown): payload is BroadcastCast {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string";
}

/**
 * Файл видео из ответа `[video]: get items`: документ storage с токеном
 * и метадатой (превью, рендеринги качества, оригинал).
 */
export interface VideoFilePayload {

    /** Id документа в storage. */
    id: string;

    /** Имя файла. */
    file_name?: string;

    /** Расширение файла. */
    extname?: string;

    /** MIME-тип файла. */
    mime_type?: string;

    /** Размер в байтах. */
    size?: number;

    /** Токен доступа к файлу. */
    token?: string;

    /** Метаданные документа (контракт v2). */
    metadata?: {

        /** Превью по ширинам. */
        thumbnails?: Thumbnail[];

        /** LQIP-placeholder (data-URI размытого превью). */
        placeholder?: string | null;

        /** Рендеринги качества (меню качества плеера). */
        renditions?: MediaRendition[];

        /** Оригинал: размеры и длительность. */
        original?: MediaOriginal;

    } | null;

}

/**
 * ***************************************************************************
 * VideoItem - загруженное видео в хранилище формы (карточка списка).
 * ***************************************************************************
 */
export interface VideoItem extends StoreItem {

    /** Id видео (UUID сервера). */
    id: string;

    /** Название видео. */
    title: string;

    /** Описание видео. */
    about?: string | null;

    /** Публично ли видео. */
    is_public?: boolean;

    /** Источник записи (`upload` / `recording`). */
    source?: string;

    /** Дата создания. */
    created_at?: string;

    /** Id владельца. */
    owner_id?: string;

    /** Отображаемое имя автора (имя либо короткая ссылка бота). */
    created_display_name?: string | null;

    /** Флаг «автор — бот». */
    is_bot?: boolean;

    /** Владелец бота (для карточек ботов). */
    bot_owner_id?: string | null;

    /** Id документа-файла видео. */
    document_id?: string;

    /** Документ обложки. */
    thumbnail?: CastThumbnail | null;

    /** Файл видео (источник токена и метадат для плеера). */
    file?: VideoFilePayload | null;

    /** Локальная карточка идущей загрузки: просмотр отключён. */
    is_pending?: boolean;

}

/**
 * ***************************************************************************
 * VideoPlaylist - плейлист в хранилище формы (карточка списка).
 * ***************************************************************************
 */
export interface VideoPlaylist extends StoreItem {

    /** Id плейлиста (UUID сервера). */
    id: string;

    /** Название плейлиста. */
    name: string;

    /** Описание плейлиста. */
    about?: string | null;

    /** Публичен ли плейлист. */
    is_public?: boolean;

    /** Дата создания. */
    created_at?: string;

    /** Id владельца. */
    owner_id?: string;

    /** Отображаемое имя автора. */
    created_display_name?: string | null;

    /** Число доступных пользователю видео. */
    items_count?: number;

    /** Документ обложки. */
    thumbnail?: CastThumbnail | null;

    /** Первые видео плейлиста — сетка обложек в карточке списка. */
    top_videos?: VideoPlaylistTopVideo[];

}

/**
 * Видео для сетки обложек карточки плейлиста (первые 4 записи).
 */
export interface VideoPlaylistTopVideo {

    /** Id видео. */
    video_id: string;

    /** Id документа обложки (документ-обложка видео либо превью файла). */
    document_id: string;

    /** Токен доступа к файлу. */
    token: string;

    /** Превью обложки по ширинам. */
    thumbnails?: Thumbnail[] | null;

    /** LQIP-placeholder (data-URI размытого превью). */
    placeholder?: string | null;

}

/**
 * Состояние пагинации одной вкладки списка (keyset, см. functions/get_*.ts).
 */
export interface TabPaginationState {

    /** Первая страница загружена. */
    isFirstLoaded: boolean;

    /** Первая страница грузится. */
    isLoadingFirst: boolean;

    /** Грузится пачка старых (вниз). */
    isLoadingPrev: boolean;

    /** Грузится пачка новых (вверх). */
    isLoadingNext: boolean;

    /** Есть ли старые записи ниже списка. */
    hasMorePrev: boolean;

    /** Есть ли новые записи выше списка. */
    hasMoreNext: boolean;

}

/**
 * Новое состояние пагинации вкладки (все флаги — до первой загрузки).
 * @returns Состояние пагинации.
 */
export function createPaginationState(): TabPaginationState {
    return {
        isFirstLoaded: false,
        isLoadingFirst: false,
        isLoadingPrev: false,
        isLoadingNext: false,
        hasMorePrev: true,
        hasMoreNext: true
    };
}

/**
 * ***************************************************************************
 * Сужение payload'а стора до загруженного видео.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это видео с id-строкой.
 ***************************************************************************
 */
export function isVideoItem(payload: unknown): payload is VideoItem {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string";
}

/**
 * ***************************************************************************
 * Сужение payload'а стора до плейлиста.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это плейлист с id-строкой.
 ***************************************************************************
 */
export function isPlaylistItem(payload: unknown): payload is VideoPlaylist {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string";
}

/**
 * **************************************************************************
 * Сужение payload'а стора до торрента.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это торрент с id-строкой.
 **************************************************************************
 */
export function isTorrentItem(payload: unknown): payload is TorrentItem {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string";
}

/**
 * **************************************************************************
 * Медиаданные файла торрента (из пробы движка).
 **************************************************************************
 */
export interface TorrentFileMedia {

    /** Длительность, мс. */
    duration_ms: number | null;

    /** Ширина кадра. */
    width: number | null;

    /** Высота кадра. */
    height: number | null;

    /** Кодек видео (например, "H.264"). */
    video_codec: string | null;

    /** Кодек звука (например, "AC3"). */
    audio_codec: string | null;

    /** Количество аудиоканалов. */
    audio_channels: number | null;

}

/**
 * **************************************************************************
 * Дорожка субтитров файла из ответа `[torrents-media]: get stream`
 * (поле `subtitle_tracks`).
 **************************************************************************
 */
export interface TorrentSubtitleTrack {

    /** Индекс дорожки в списке субтитров. */
    index: number;

    /** Метка дорожки. */
    label: string | null;

    /** Язык дорожки (метка ISO, null — без языка). */
    language: string | null;

    /** URL субтитров WebVTT дорожки (с токеном). */
    url: string;

    /** Путь файла субтитров в торренте (null — нет данных). */
    path: string | null;

    /** Индекс файла субтитров в торренте (0-based, null — нет данных). */
    file_index: number | null;

}

/**
 * **************************************************************************
 * Звуковая дорожка файла из ответа `[torrents-media]: get stream`
 * (поле `audio_tracks`).
 **************************************************************************
 */
export interface TorrentAudioTrackOption {

    /** Индекс звуковой дорожки в общем списке (встроенные, затем внешние). */
    index: number;

    /** Название/метка дорожки (null — без названия). */
    title: string | null;

    /** Язык дорожки (метка ISO, null — без языка). */
    language: string | null;

    /** Путь внешнего аудиофайла в торренте (null — встроенная дорожка). */
    path: string | null;

    /** Индекс файла в торренте (0-based, null — встроенная дорожка). */
    file_index: number | null;

}

/**
 * **************************************************************************
 * Файл торрента (элемент дерева files карточки торрента).
 **************************************************************************
 */
export interface TorrentFileInfo {

    /** Id файла (для стрима). */
    id: string;

    /** Индекс файла в торренте. */
    file_index: number;

    /** Путь файла внутри торрента. */
    path: string;

    /** Размер файла, байт. */
    size: number;

    /** Видеофайл. */
    is_video: boolean;

    /** Длительность, мс (null — ещё не пробован). */
    duration_ms?: number | null;

    /** Медиаданные из пробы движка (null — ещё не пробован). */
    video_meta?: TorrentFileMedia | null;

}

/**
 * **************************************************************************
 * Изображение торрента в хранилище (обложка/фото актёра).
 **************************************************************************
 */
export interface TorrentImage {

    /** Id документа в хранилище. */
    id: string;

    /** Токен доступа к файлу. */
    token?: string;

    /** Метаданные документа (превью и LQIP). */
    metadata?: {

        /** Список серверных миниатюр. */
        thumbnails?: Thumbnail[];

        /** LQIP-placeholder (data-URI размытого превью). */
        placeholder?: string | null;

    } | null;

}

/**
 * **************************************************************************
 * Актёр из карточки фильма TMDB.
 **************************************************************************
 */
export interface TorrentTmdbCast {

    /** Id человека в TMDB. */
    id?: number | null;

    /** Имя актёра. */
    name: string;

    /** Роль/персонаж (null — не указана). */
    character: string | null;

    /** URL фото в TMDB (фолбэк, если документа в хранилище нет). */
    profile_url: string | null;

    /** Id документа фото в хранилище. */
    photo_document_id?: string | null;

    /** Фото из хранилища с токеном и превью. */
    photo?: TorrentImage | null;

}

/**
 * **************************************************************************
 * Метаданные фильма из TMDB (карточка торрента).
 * Новые поля необязательны: старые карточки могут хранить только базовый
 * набор (название, год, рейтинг, жанры, описание, постеры).
 **************************************************************************
 */
export interface TorrentTmdbMeta {

    /** Id фильма в TMDB. */
    tmdb_id: number | null;

    /** Название. */
    title: string | null;

    /** Оригинальное название. */
    original_title: string | null;

    /** Год выхода. */
    year: string | null;

    /** Рейтинг TMDB. */
    vote_average: number | null;

    /** Жанры. */
    genres: string[];

    /** Описание. */
    overview: string | null;

    /** URL постера. */
    poster_url: string | null;

    /** URL обложки (широкая картинка 16:9). */
    backdrop_url: string | null;

    /** Число голосов TMDB. */
    vote_count?: number | null;

    /** Длительность фильма по TMDB, минут. */
    runtime_minutes?: number | null;

    /** Слоган. */
    tagline?: string | null;

    /** Дата премьеры (YYYY-MM-DD). */
    release_date?: string | null;

    /** Возрастной рейтинг (например, 18+). */
    certification?: string | null;

    /** Страны производства. */
    countries?: string[];

    /** Языки. */
    languages?: string[];

    /** Студии и компании. */
    companies?: string[];

    /** Режиссёры. */
    directors?: string[];

    /** Сценаристы. */
    writers?: string[];

    /** Композиторы. */
    composers?: string[];

    /** Актёры (топ по порядку титров). */
    cast?: TorrentTmdbCast[];

    /** Id фильма в IMDb. */
    imdb_id?: string | null;

}

/**
 * **************************************************************************
 * Торрент в коллекции пользователя (вкладка «Торренты»).
 **************************************************************************
 */
export interface TorrentItem extends StoreItem {

    /** Id торрента. */
    id: string;

    /** Имя торрента. */
    name: string;

    /** Хеш раздачи (hex). */
    info_hash: string;

    /** Id владельца (добавил торрент). */
    owner_id: string;

    /** Суммарный размер файлов, байт. */
    total_size: number;

    /** Статус карточки: queued — файлы определяются, ready — готов, error — ошибка. */
    status: "queued" | "ready" | "error";

    /** Постер (null — не сгенерирован). */
    poster_file: string | null;

    /** Id документа обложки в хранилище. */
    poster_document_id?: string | null;

    /** Обложка из хранилища с токеном и превью. */
    poster?: TorrentImage | null;

    /** Id фильма в TMDB для карточки (ручной ввод/после обновления; null — не задан). */
    tmdb_id?: number | null;

    /** Метаданные фильма из TMDB (null — не запрашивались или не найдены). */
    tmdb_meta?: TorrentTmdbMeta | null;

    /** Количество файлов торрента. */
    files_count: number;

    /** Дата добавления. */
    created_at: string;

    /** Дата изменения. */
    updated_at: string;

    /** Файлы торрента (для magnet уточняются после загрузки метаданных). */
    files?: TorrentFileInfo[] | null;

}
