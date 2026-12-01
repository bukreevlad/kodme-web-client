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
