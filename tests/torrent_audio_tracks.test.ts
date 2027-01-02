// Импортируем bun test
import { describe, expect, mock, test } from "bun:test";

// Импортируем utils
import { TorrentAudioTracks } from "../js/utils/video/audio_tracks.js";

/**
 * ***************************************************************************
 * Тесты адаптера звуковых дорожек торрента: после фоновой пробы сервера
 * список обновляется на месте и Video.js получает событие addtrack.
 * ***************************************************************************
 */
describe("адаптер звуковых дорожек торрента", () => {

    /**
     * ***************************************************************************
     * Пустой список обновляется до дорожек без пересоздания адаптера.
     * ***************************************************************************
     */
    test("setTracks обновляет список на месте и шлёт addtrack", () => {
        const onSelect = mock(() => {});
        const adapter = new TorrentAudioTracks({ tracks: [], onSelect });
        const onAddTrack = mock(() => {});
        adapter.addEventListener("addtrack", onAddTrack);

        expect(adapter.length).toBe(0);

        adapter.setTracks([
            { index: 0, title: "Дубляж", language: "rus" },
            { index: 1, title: "Оригинал", language: "eng" }
        ], 1);

        expect(onAddTrack).toHaveBeenCalledTimes(1);
        expect(adapter.length).toBe(2);
        expect(adapter.item(0)?.label).toBe("Дубляж");
        expect(adapter.item(0)?.enabled).toBe(false);
        expect(adapter.item(1)?.label).toBe("Оригинал");
        expect(adapter.item(1)?.enabled).toBe(true);

        const second = adapter.item(1);
        if (second) second.enabled = true;
        expect(onSelect).toHaveBeenCalledWith(1);
    });

    /**
     * ***************************************************************************
     * Выбранная дорожка сохраняется по её индексу в общем списке.
     * ***************************************************************************
     */
    test("setTracks сохраняет выбранную дорожку", () => {
        const adapter = new TorrentAudioTracks({
            tracks: [{ index: 0, title: "Дубляж", language: "rus" }],
            onSelect: () => {}
        });
        adapter.setTracks([
            { index: 0, title: "Дубляж", language: "rus" },
            { index: 1, title: "Оригинал", language: "eng" },
            { index: 2, title: "Комментарии", language: "rus" }
        ], 2);

        expect(adapter.item(2)?.enabled).toBe(true);
        expect(adapter.item(0)?.enabled).toBe(false);
    });

});
