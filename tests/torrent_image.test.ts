// Импортируем bun test
import { afterEach, describe, expect, test } from "bun:test";

// Импортируем utils
import { getStorageImageSource } from "../js/utils/media/torrent_image.js";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
afterEach(() => {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
});

/**
 * ***************************************************************************
 * Тесты сборки URL картинок торрентов/актёров из хранилища.
 * ***************************************************************************
 */
describe("изображения торрента из хранилища", () => {

    /**
     * ***************************************************************************
     * Пока превью не готовы — URL без ?size, чтобы не кешировать оригинал
     * под ключом превью.
     * ***************************************************************************
     */
    test("без thumbnails не добавляет size", () => {
        Object.defineProperty(globalThis, "window", {
            configurable: true,
            value: { location: { origin: "https://kodme.ru" } }
        });
        const source = getStorageImageSource({
            id: "doc-1",
            token: "tok",
            metadata: { thumbnails: [] }
        }, 400);
        expect(source?.url).toBe("https://kodme.ru/api/v1/storage/doc-1?token=tok&cache_type=image");
    });

    /**
     * ***************************************************************************
     * С готовыми превью выбирается ближайшая ширина и ?size=N.
     * ***************************************************************************
     */
    test("с thumbnails подставляет size ближайшего превью", () => {
        Object.defineProperty(globalThis, "window", {
            configurable: true,
            value: { location: { origin: "https://kodme.ru" } }
        });
        const source = getStorageImageSource({
            id: "doc-2",
            token: "tok",
            metadata: {
                thumbnails: [{ width: 400 }, { width: 800 }],
                placeholder: "data:image/webp;base64,AA"
            }
        }, 400);
        expect(source?.url).toBe("https://kodme.ru/api/v1/storage/doc-2?size=400&token=tok&cache_type=image");
        expect(source?.placeholder).toBe("data:image/webp;base64,AA");
    });

});
