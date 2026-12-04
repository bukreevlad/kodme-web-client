// Тест апликейера присутствия (events/socket/channels/user_online_status):
// событие ленты патчит статус и время активности собеседника в записи
// диалога (IndexedDB + стор), событие о собственном присутствии и мусорная
// нагрузка запись не трогают.

// Импортируем bun test
import { beforeEach, describe, expect, mock, test } from "bun:test";

// ===========================================================================
// Фейки модулей (регистрируются ДО импорта кода под тестом)
// ===========================================================================

/** Строки одной из таблиц локального хранилища (ключ — id записи). */
class FakeTable {

    /** Записи таблицы. */
    rows = new Map<string, Record<string, unknown>>();

    /**
     * Положить запись (перезапись по id).
     * @param row - Запись.
     * @returns {Promise<void>}
     */
    async put(row: Record<string, unknown>): Promise<void> {
        this.rows.set(String(row.id), row);
    }

    /**
     * Обновить поля существующей записи (поверхность Table.update из Dexie):
     * отсутствующая запись не создаётся.
     * @param id - Id записи.
     * @param changes - Изменяемые поля.
     * @returns {Promise<number>} - Число обновлённых записей.
     */
    async update(id: string, changes: Record<string, unknown>): Promise<number> {
        const row = this.rows.get(id);
        if (!row) return 0;
        Object.assign(row, changes);
        return 1;
    }

    /**
     * Прочитать запись по id.
     * @param id - Id записи.
     * @returns {Promise<Record<string, unknown> | undefined>} - Запись либо undefined.
     */
    async get(id: string): Promise<Record<string, unknown> | undefined> {
        return this.rows.get(id);
    }

    /**
     * Все записи таблицы.
     * @returns {Promise<Record<string, unknown>[]>} - Массив записей.
     */
    async toArray(): Promise<Record<string, unknown>[]> {
        return [...this.rows.values()];
    }

}

/** Таблицы локального хранилища (каждому тесту — свежие, см. beforeEach). */
const tables = new Map<string, FakeTable>();

/** Фейковая база: доступ к таблицам по имени (как у IndexedDB.db). */
const fakeDb = {
    table: (name: string): FakeTable => {
        let table = tables.get(name);
        if (!table) {
            table = new FakeTable();
            tables.set(name, table);
        }
        return table;
    }
};

// Мок локального хранилища: таблицы в памяти
mock.module("../js/utils/indexed_db.js", () => ({
    IndexedDB: { db: fakeDb }
}));

// Мок логгера: тишина в выводе тестов
mock.module("../js/utils/logs/logger.js", () => ({
    Logger: {
        debug: () => undefined,
        info: () => undefined,
        warn: () => undefined,
        error: () => undefined
    }
}));

// Мок тостов: показы в тестах не выполняются
mock.module("../js/components/toast.js", () => ({
    Toast: class {
        static error(): void { }
    }
}));

// Мок локализации: апликейеру нужен только t на ошибке хранилища
mock.module("../js/utils/i18n/index.js", () => ({
    t: (key: string): string => key
}));

// Мок форм: апликейер работает только с реестром
mock.module("../js/forms/main/index.js", () => ({
    Main: class { static instance = null; }
}));

/** Фейк стора главной формы: записи и применённые патчи. */
class FakeStore {

    /** Записи стора. */
    items = new Map<string, Record<string, unknown>>();

    /** Применённые патчи (для проверок). */
    updates: Array<{ id: string; patch: Record<string, unknown> }> = [];

    /**
     * Прочитать запись.
     * @param id - Id записи.
     * @returns Запись либо undefined.
     */
    get(id: string): Record<string, unknown> | undefined {
        return this.items.get(id);
    }

    /**
     * Применить патч к записи (как Store.update: поверх существующих полей).
     * @param id - Id записи.
     * @param patch - Изменяемые поля.
     * @returns void
     */
    update(id: string, patch: Record<string, unknown>): void {
        const item = this.items.get(id);
        if (item) Object.assign(item, patch);
        this.updates.push({ id, patch });
    }

}

/** Фейк главной формы: апликейеру нужен только стор. */
const fakeMain = { store: new FakeStore() };

// Мок реестра форм: главная форма всегда фейковая
mock.module("../js/core/managers/forms_registry.js", () => ({
    FormsRegistry: {
        getOwner: () => fakeMain
    }
}));

// Импортируем код под тестом ПОСЛЕ моков — он получает фейковые модули
const { applyUserOnlineStatus } = await import("../js/forms/main/events/socket/channels/user_online_status.js");

// ===========================================================================
// Тесты
// ===========================================================================

beforeEach(() => {
    tables.clear();
    fakeMain.store.items.clear();
    fakeMain.store.updates.length = 0;
});

describe("событие user_online_status патчит присутствие собеседника", () => {

    test("статус и время активности обновляются в сторе и IndexedDB", async () => {

        const channel: Record<string, unknown> = { id: "ch-1", display_user_id: "user-1", display_user_is_online: true, display_last_action_at: null };
        fakeMain.store.items.set("ch-1", channel);
        await fakeDb.table("channels").put({ ...channel });

        await applyUserOnlineStatus({
            channel_id: "ch-1",
            user_id: "user-1",
            is_online: false,
            last_action_at: "2026-12-04T10:00:00.000Z"
        });

        const row = await fakeDb.table("channels").get("ch-1");
        expect(row?.["display_user_is_online"]).toBe(false);
        expect(row?.["display_last_action_at"]).toBe("2026-12-04T10:00:00.000Z");

        expect(channel.display_user_is_online).toBe(false);
        expect(channel.display_last_action_at).toBe("2026-12-04T10:00:00.000Z");
        expect(fakeMain.store.updates.length).toBe(1);

    });

    test("запись только в IndexedDB: патч применяется к базе", async () => {

        await fakeDb.table("channels").put({ id: "ch-2", display_user_id: "user-1", display_user_is_online: true });

        await applyUserOnlineStatus({
            channel_id: "ch-2",
            user_id: "user-1",
            is_online: false,
            last_action_at: null
        });

        const row = await fakeDb.table("channels").get("ch-2");
        expect(row?.["display_user_is_online"]).toBe(false);
        expect(fakeMain.store.updates.length).toBe(0);

    });

    test("событие о собственном присутствии запись не трогает", async () => {

        const channel: Record<string, unknown> = { id: "ch-3", display_user_id: "user-2", display_user_is_online: false, display_last_action_at: "old" };
        fakeMain.store.items.set("ch-3", channel);
        await fakeDb.table("channels").put({ ...channel });

        // Статус user-1 (другое устройство) не является статусом собеседника user-2
        await applyUserOnlineStatus({
            channel_id: "ch-3",
            user_id: "user-1",
            is_online: true,
            last_action_at: null
        });

        const row = await fakeDb.table("channels").get("ch-3");
        expect(row?.["display_user_is_online"]).toBe(false);
        expect(row?.["display_last_action_at"]).toBe("old");
        expect(fakeMain.store.updates.length).toBe(0);

    });

    test("мусорная нагрузка и неизвестный канал отбрасываются без ошибок", async () => {

        await applyUserOnlineStatus(undefined);
        await applyUserOnlineStatus({ channel_id: "ch-4" });
        await applyUserOnlineStatus({ channel_id: "ch-4", user_id: "user-1", is_online: "yes", last_action_at: null });

        expect((await fakeDb.table("channels").toArray()).length).toBe(0);
        expect(fakeMain.store.updates.length).toBe(0);

    });

});
