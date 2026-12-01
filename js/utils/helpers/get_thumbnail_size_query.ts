/**
 * Миниатюра размера (объект из ответа сервера).
 */
export interface Thumbnail {

    /** Ширина миниатюры в пикселях. */
    width: number;

    /** Остальные поля миниатюры (высота, ссылка и т.п.). */
    [key: string]: unknown;

}

/**
 * Результат подбора миниатюры под целевой размер.
 */
export interface ThumbnailSizeQuery {

    /**
     * Подобранная миниатюра либо false (превью нет — вызывающий показывает
     * оригинал файла или заглушку).
     */
    thumb: Thumbnail | false;

    /** Строка вида "?size=1200" или пустая строка. */
    string: string;

}

/**
 * Подбор миниатюры под целевой размер: сначала самая большая не шире
 * заданного, иначе — самая маленькая шире заданного (чтобы хватило на
 * место), иначе false — превью нет.
 * @param thumbnails - Массив объектов миниатюр [{width: 100, ...}].
 * @param targetSize - Желаемая ширина в пикселях (по умолчанию 800).
 * @returns Объект { thumb, string } (см. ThumbnailSizeQuery).
 */
export function getThumbnailSizeQuery(
    thumbnails: readonly Thumbnail[] | null | undefined,
    targetSize = 800
): ThumbnailSizeQuery {

    // Если массив пустой
    if (!thumbnails || thumbnails.length === 0) {
        return {
            thumb: false,
            string: ""
        };
    }

    // Делаем копию через [...spread], чтобы не сломать данные в других частях приложения.
    const sortedThumbnails = [...thumbnails].sort((a, b) => a.width - b.width);

    // Цепочка подбора: не шире заданного (самая большая из них),
    // иначе — первая шире заданного (самая маленькая из них)
    const match = [...sortedThumbnails].reverse().find(t => t.width <= targetSize)
        || sortedThumbnails.find(t => t.width > targetSize);

    // Возвращаем результат
    return {
        thumb: match ? match : false,
        string: match ? `?size=${match.width}` : ""
    };

}
