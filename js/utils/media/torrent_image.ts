// Импортируем utils
import { CacheManager } from "../cache_manager.js";
import { getThumbnailSizeQuery } from "../helpers/get_thumbnail_size_query.js";
import { forStorage } from "../network/storage_url.js";

// Импортируем типы
import type { Thumbnail } from "../helpers/get_thumbnail_size_query.js";

/**
 * Изображение из хранилища (обложка торрента или фото актёра).
 */
export interface StorageImage {

    /** Id документа в хранилище. */
    id: string;

    /** Токен доступа к документу. */
    token?: string;

    /** Метаданные документа: превью и LQIP. */
    metadata?: {

        /** Список серверных миниатюр. */
        thumbnails?: Thumbnail[];

        /** LQIP-placeholder (data-URI). */
        placeholder?: string | null;

    } | null;

}

/**
 * Готовый источник изображения: URL для <img> и LQIP для подложки.
 */
export interface StorageImageSource {

    /** URL через CacheManager (с токеном и параметрами кэша SW). */
    url: string;

    /** LQIP-placeholder (data-URI) либо null. */
    placeholder: string | null;

}

/**
 * ***************************************************************************
 * Собрать источник изображения из хранилища: подбирает ближайшее превью
 * (?size=N), подставляет токен и параметры кэша Service Worker. Пока превью
 * нет (media-worker ещё не обработал картинку), ссылка идёт на оригинал без
 * size — как в обложках трансляций и вложениях сообщений: иначе оригинал
 * кэшируется под URL превью и потом не заменяется готовым 400.webp.
 * @param image - Объект изображения из ответа API (null — документа нет).
 * @param targetSize - Желаемая ширина превью в CSS-пикселях.
 * @returns Источник изображения либо null (id нет).
 * ***************************************************************************
 */
export function getStorageImageSource(image: StorageImage | null | undefined, targetSize: number): StorageImageSource | null {

    if (!image?.id) return null;

    const thumbnails = image.metadata?.thumbnails ?? [];
    const sizeQuery = getThumbnailSizeQuery(thumbnails, targetSize);
    const url = forStorage(image.id, sizeQuery.thumb ? { size: sizeQuery.thumb.width } : {});
    if (!url) return null;

    return {
        url: CacheManager.getMediaSrc({ url: url, file_token: image.token, type: "image" }),
        placeholder: image.metadata?.placeholder ?? null
    };

}
