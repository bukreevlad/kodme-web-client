// Импортируем config
import { resolveStoredThemeColors } from "../../../config/theme_presets.js";

// Импортируем utils
import { Themes as AppThemes } from "../../../utils/themes.js";
import { Logger } from "../../../utils/logs/logger.js";
import { LocalStorage } from "../../../utils/local_storage.js";

// Импортируем components
import { ThemePreview } from "../../../components/theme_preview.js";
import { Buttons } from "../../../components/buttons.js";

// Импортируем forms
import { ThemeEdit } from "../../theme-edit/index.js";

// Импортируем типы
import { isThemeItem, ThemeListItem } from "../types.js";
import type { Themes } from "../index.js";
import type { SessionProfile } from "../../menu/types.js";
import type { StoreEventName } from "../../../utils/store.js";

/**
 * ***************************************************************************
 * Создание DOM-элемента строки темы оформления.
 *
 * Был классом-фабрикой (constructor возвращал элемент) — переведён в
 * функцию по канону миграции. Элемент регистрируется в реестре DOM-копий
 * стора (для удаления копий при выгрузке из стора) и подписывается на
 * точечное событие обновления `item::updated::<id>`.
 * @param form - Экземпляр формы.
 * @param data - Данные элемента.
 * @returns DOM-элемент строки темы.
 * ***************************************************************************
 */
export function createThemeItem(form: Themes, data: ThemeListItem): HTMLElement {

    // Создаем DOM-элемент из шаблона
    const element = createTemplate();

    // Актуальные данные элемента (переприсваиваются при обновлении)
    let currentData = data;

    /**
     * ***************************************************************************
     * Установка/перерисовка данных.
     * @param itemData - Данные элемента.
     * ***************************************************************************
     */
    const setup = (itemData: ThemeListItem): void => {

        try {

            // Сохраняем актуальные данные
            currentData = itemData;

            // Сессия пользователя (user хранится как unknown на границе
            // localStorage — invariant: форма читает из него id профиля,
            // канон — menu/handlers/profile.ts)
            const session = LocalStorage.session;
            const sessionUser = session?.user as SessionProfile;

            // Устанавливаем элементы
            const preview = element.querySelector(":scope [data-preview]");
            const name = element.querySelector(":scope [data-name]");
            const author = element.querySelector(":scope [data-author]");
            const edit = element.querySelector(":scope [action-edit]");

            // Отображаем данные
            if (preview) preview.innerHTML = ThemePreview.render(resolveStoredThemeColors(itemData.colors));
            if (name) name.textContent = itemData.name;
            if (author) author.textContent = itemData.author_name;

            // Если не текущий пользователь — убираем кнопку редактирования
            if (itemData.author_id !== sessionUser.id) {
                edit?.remove();
            }

        } catch (error) {
            Logger.error(error);
        }

    };

    /**
     * ***************************************************************************
     * Обработчики элемента.
     * ***************************************************************************
     */
    const actions = (): void => {

        // Применить тему
        element.addEventListener("click", () => AppThemes.setAppTheme({ theme: currentData, update_session: true }));

        // Редактировать тему
        const edit = element.querySelector("[action-edit]");
        if (edit) {
            edit.addEventListener("click", (event) => {
                event.stopPropagation();
                new ThemeEdit({ themeId: currentData.id });
            });
        }

    };

    /**
     * ***************************************************************************
     * Подписка на точечное событие обновления элемента в сторе.
     * ***************************************************************************
     */
    const subscribeToUpdates = (): void => {

        try {

            // Формируем уникальное имя события
            const itemUpdatedEvent: StoreEventName = `item::updated::${currentData.id}`;

            // Подписываемся и сохраняем функцию отписки
            const unsubscribe = form.store.on(itemUpdatedEvent, (payload) => {

                // Стор шлёт payload как unknown — сверяемся guard'ом
                if (!isThemeItem(payload)) return;

                // Обновляем данные
                setup(payload);

            });

            // Запоминаем отписку в сторе — она вызовется при удалении элемента
            form.store.addItemSubscription(currentData.id, unsubscribe);

        } catch (error) {
            Logger.error(error);
        }

    };

    // Регистрируем DOM-копию строки в реестре стора
    form.store.registerDomElement(currentData.id, element);

    // Устанавливаем начальные данные
    setup(currentData);

    // Прикрепляем обработчики событий
    actions();

    // Подписываем на обновление
    subscribeToUpdates();

    // Возвращаем сам элемент для вставки в DOM
    return element;

}

/**
 * ***************************************************************************
 * Шаблон элемента: DOMParser для безопасного создания DOM без innerHTML.
 * @returns DOM-элемент строки темы.
 * ***************************************************************************
 */
function createTemplate(): HTMLElement {

    const element = new DOMParser().parseFromString(`
        <div class="item flex flex-col gap-2 p-2 rounded-lg hover:bg-[var(--color-black)]/10 active:bg-[var(--color-black)]/15 dark:hover:bg-[var(--color-white)]/10 dark:active:bg-[var(--color-white)]/15 cursor-pointer">
            <div data-preview class="relative w-full overflow-hidden rounded-lg border border-[var(--border-color)]" style="aspect-ratio: 16 / 10"></div>
            <div class="flex flex-row gap-2 items-center">
                <div class="flex flex-col gap-0.5 w-full min-w-0">
                    <span data-name class="font-medium truncate"></span>
                    <span data-author class="text-xs text-secondary truncate"></span>
                </div>
                ${Buttons.transparent({ shape: "circle", attributes: ["action-edit"], icon: "pencil-minus", classes: ["shrink-0"] })}
            </div>
        </div>
    `, "text/html").querySelector<HTMLElement>(".item");

    // Своя разметка всегда содержит «.item» — без элемента элемент списка не создаётся
    if (!element) throw new Error("Не найден шаблон: .item");

    return element;

}
