// Импортируем bun test
import { describe, expect, test } from "bun:test";

// Импортируем functions
import { muteDurationMs, muteUntilIso } from "../js/forms/messages/components/dialogs/moderation-action/functions/mute_duration.js";

/** Миллисекунды в часе. */
const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * ***************************************************************************
 * Длительности мута диалога модерации: соответствие выбора миллисекундам,
 * «навсегда» как null и момент окончания срока.
 * ***************************************************************************
 */
describe("mute_duration", () => {

    test("длительности соответствуют выбору", () => {
        expect(muteDurationMs("1h")).toBe(MS_PER_HOUR);
        expect(muteDurationMs("8h")).toBe(8 * MS_PER_HOUR);
        expect(muteDurationMs("1d")).toBe(24 * MS_PER_HOUR);
        expect(muteDurationMs("7d")).toBe(7 * 24 * MS_PER_HOUR);
    });

    test("«навсегда» — null", () => {
        expect(muteDurationMs("forever")).toBeNull();
        expect(muteUntilIso("forever")).toBeNull();
    });

    test("неизвестное значение не роняет выбор минимальным сроком", () => {
        expect(muteDurationMs("что-то")).toBe(MS_PER_HOUR);
        expect(muteDurationMs("")).toBe(MS_PER_HOUR);
    });

    test("момент окончания — в будущем на выбранную длительность", () => {
        const before = Date.now();
        const until = muteUntilIso("8h");
        const after = Date.now();

        expect(until).not.toBeNull();
        const untilMs = Date.parse(String(until));
        expect(untilMs).toBeGreaterThanOrEqual(before + 8 * MS_PER_HOUR);
        expect(untilMs).toBeLessThanOrEqual(after + 8 * MS_PER_HOUR);
    });

    test("момент окончания — корректный ISO", () => {
        const until = muteUntilIso("1d");
        expect(String(until)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });

});
