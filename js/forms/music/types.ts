// Импортируем utils
import type { StoreAddOptions, StoreItem } from "../../utils/store.js";
import type { Thumbnail } from "../../utils/helpers/get_thumbnail_size_query.js";

/**
 * Направление загрузки страницы списка (keyset-пагинация).
 */
export type MusicDirection = "prev" | "next";

/**
 * Файл трека из ответа `[music]: get tracks`: документ storage с токеном
 * и метадатой (теги, обложка из встроенного picture, волна, длительность).
 */
export interface TrackFilePayload {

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

    /** Метаданные документа (контракт v2, блоки аудио). */
    metadata?: {

        /** Теги аудиоконтейнера. */
        tags?: {

            /** Исполнитель. */
            artist?: string | null;

            /** Название. */
            title?: string | null;

            /** Альбом (показ в строке, группировки нет). */
            album?: string | null;

        } | null;

        /** Превью обложки из встроенного picture (обработаны сервером). */
        thumbnails?: Thumbnail[];

        /** LQIP-placeholder (data-URI размытого превью). */
        placeholder?: string | null;

        /** Осциллограмма 0..1. */
        wave_form?: number[] | null;

        /** Оригинал: длительность и пр. */
        original?: {

            /** Длительность в секундах. */
            duration?: string | number | null;

        } | null;

    } | null;

}

/**
 * ***************************************************************************
 * MusicTrack - трек библиотеки в хранилище формы (строка списка).
 * ***************************************************************************
 */
export interface MusicTrack extends StoreItem {

    /** Id трека (UUID сервера). */
    id: string;

    /** Название (денорм из полей запроса). */
    title: string;

    /** Исполнитель (денорм либо тег файла). */
    artist?: string | null;

    /** Публичен ли трек. */
    is_public?: boolean;

    /** Дата создания. */
    created_at?: string;

    /** Id владельца. */
    owner_id?: string;

    /** Отображаемое имя автора (имя либо короткая ссылка бота). */
    created_display_name?: string | null;

    /** Флаг «автор — бот». */
    is_bot?: boolean;

    /** Владелец бота. */
    bot_owner_id?: string | null;

    /** Id документа-файла. */
    document_id?: string;

    /** Файл трека (токен + метадата для строки и плеера). */
    file?: TrackFilePayload | null;

    /** Локальная карточка идущей загрузки: воспроизведение отключено. */
    is_pending?: boolean;

    /**
     * Отписка от глобального плеера при удалении строки: стор зовёт её
     * в обработчике item::removed (канон channel-profile/строк аудио).
     */
    __destroy__?: (() => void) | null;

}

/**
 * ***************************************************************************
 * MusicPlaylist - музыкальный плейлист в хранилище формы.
 * ***************************************************************************
 */
export interface MusicPlaylist extends StoreItem {

    /** Id плейлиста (UUID сервера). */
    id: string;

    /** Название. */
    name: string;

    /** Описание. */
    about?: string | null;

    /** Публичен ли плейлист. */
    is_public?: boolean;

    /** Дата создания. */
    created_at?: string;

    /** Id владельца. */
    owner_id?: string;

    /** Отображаемое имя автора. */
    created_display_name?: string | null;

    /** Число доступных запросившему треков. */
    items_count?: number;

    /** Первые треки плейлиста — сетка обложек в карточке списка. */
    top_tracks?: MusicPlaylistTopTrack[];

    /** Документ обложки. */
    thumbnail?: {

        /** Id документа в storage. */
        id: string;

        /** Токен доступа. */
        token?: string;

        /** Метаданные (превью обложки). */
        metadata?: {

            /** Превью по ширинам. */
            thumbnails?: Thumbnail[];

            /** LQIP-placeholder (data-URI размытого превью). */
            placeholder?: string | null;

        } | null;

    } | null;

}

/**
 * Трек для сетки обложек карточки плейлиста (первые 4 записи).
 */
export interface MusicPlaylistTopTrack {

    /** Id трека. */
    track_id: string;

    /** Id документа файла (для ссылки превью). */
    document_id: string;

    /** Токен доступа к файлу. */
    token: string;

    /** Превью обложки трека из метадаты файла. */
    thumbnails?: Thumbnail[] | null;

    /** LQIP-placeholder (data-URI размытого превью). */
    placeholder?: string | null;

}

/**
 * Состояние пагинации вкладки списка (keyset).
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
 * Опции добавления записи в стор, дополненные направлением вставки.
 */
export interface MusicStoreAddOptions extends StoreAddOptions {

    /** Направление вставки ["prev" | "next"]. */
    direction?: MusicDirection | undefined;

}

/**
 * Сужение опций add до варианта с направлением.
 * @param options - Опции из события item::added.
 * @returns true, если опции содержат направление вставки.
 */
export function hasDirection(options: StoreAddOptions | undefined): options is MusicStoreAddOptions {
    return typeof options === "object" && options !== null && "direction" in options;
}

/**
 * Сужение payload'а стора до трека.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это трек с id-строкой.
 */
export function isMusicTrack(payload: unknown): payload is MusicTrack {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string";
}

/**
 * Сужение payload'а стора до музыкального плейлиста.
 * @param payload - Полезная нагрузка события стора.
 * @returns true, если это плейлист с id-строкой.
 */
export function isMusicPlaylist(payload: unknown): payload is MusicPlaylist {
    return typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string";
}
