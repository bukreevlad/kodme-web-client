// Импортируем config
import type { ThemePreset } from "../../../config/theme_presets.js";

// Импортируем utils
import { LocalStorage, type StoredTheme } from "../../../utils/local_storage.js";
import { Logger } from "../../../utils/logs/logger.js";

// Импортируем components
import { ThemePreview } from "../../../components/theme_preview.js";

// Импортируем handlers
import { themePresetHandler } from "../handlers/theme_preset.js";

// Импортируем типы
import type { UserSettingDecorations } from "../index.js";
import { t } from "../../../utils/i18n/index.js";

/**
 * ***************************************************************************
 * Создание DOM-элемента карточки готовой темы оформления: мини-превью
 * интерфейса в цветах темы, название и индикатор выбора. Клик применяет
 * тему (см. handlers/theme_preset.ts).
 * @param form - Экземпляр формы.
 * @param preset - Готовая тема.
 * @returns DOM-элемент карточки темы.
 * ***************************************************************************
 */
export function createThemePresetItem(form: UserSettingDecorations, preset: ThemePreset): HTMLElement {

    // Создаем DOM-элемент из шаблона
    const element = new DOMParser().parseFromString(`

        <div data-theme-preset-item data-preset-id="${preset.id}" class="item flex flex-col gap-2 p-2 rounded-lg hover:bg-[var(--color-black)]/10 active:bg-[var(--color-black)]/15 dark:hover:bg-[var(--color-white)]/10 dark:active:bg-[var(--color-white)]/15 cursor-pointer">
            <div class="relative w-full overflow-hidden rounded-lg border border-[var(--border-color)]" style="aspect-ratio: 16 / 10">
                ${ThemePreview.renderPreset(preset)}
            </div>
            <div class="flex flex-row gap-2 items-center">
                <span data-name class="flex-1 font-medium truncate"></span>
                <span data-radio class="flex items-center justify-center w-5 h-5 shrink-0 rounded-full border-2 border-[var(--border-color)]"></span>
            </div>
        </div>

    `, "text/html").querySelector<HTMLElement>(".item");

    // Своя разметка всегда содержит «.item» — без элемента элемент списка не создаётся
    if (!element) throw new Error("Не найден шаблон: .item");

    // Название темы
    const name = element.querySelector("[data-name]");
    if (name) name.textContent = t(preset.name_key);

    // Запомнить тему
    element.addEventListener("click", () => themePresetHandler(form, preset));

    return element;

}

/**
 * ***************************************************************************
 * Синхронизация индикаторов выбора карточек тем с активной темой сессии:
 * подсвечивается карточка, чей id совпадает с id активной темы.
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function syncThemeSelection(form: UserSettingDecorations): void {

    try {

        // Активная тема сессии (id совпадает с id готовой темы)
        const current = LocalStorage.session?.settings?.user?.themes?.current as StoredTheme | null;
        const activeId = current?.id ?? null;

        // Обновляем индикаторы выбора карточек
        form.tpl?.querySelectorAll<HTMLElement>(`:scope >.content [data-theme-preset-item]`).forEach(card => {
            const radio = card.querySelector("[data-radio]");
            if (!radio) return;

            const isActive = !!activeId && card.dataset.presetId === activeId;
            radio.classList.toggle("border-[var(--color-brand)]", isActive);
            radio.innerHTML = isActive ? `<span class="w-2.5 h-2.5 rounded-full bg-[var(--color-brand)]"></span>` : "";
        });

    } catch (error) {
        Logger.error(error);
    }

}

/**
 * ***************************************************************************
 * Обновление подписи активной темы: название темы сессии либо «не выбрана».
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function updateCurrentThemeLabel(form: UserSettingDecorations): void {

    try {

        const label = form.tpl?.querySelector<HTMLElement>(`:scope >.content [data-current-theme]`);
        if (!label) return;

        const current = LocalStorage.session?.settings?.user?.themes?.current as StoredTheme | null;
        label.textContent = typeof current?.name === "string" && current.name
            ? current.name
            : t("forms.user_setting_decoration.not_selected");

    } catch (error) {
        Logger.error(error);
    }

}
