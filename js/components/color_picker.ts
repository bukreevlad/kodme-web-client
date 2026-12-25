// Импортируем config
import { THEME_COLOR_VARS, type ThemeColorGroup, type ThemeTextKey } from "../config/theme_presets.js";

// Импортируем utils
import { isHexColor } from "../utils/helpers/color_util.js";
import { Logger } from "../utils/logs/logger.js";

// Импортируем components
import { Icons } from "../utils/icons.js";
import { t } from "../utils/i18n/index.js";

/**
 * Заголовки групп токенов в редакторе тем (ключи локализации).
 */
const GROUP_TITLES: Record<ThemeColorGroup, ThemeTextKey> = {
    ui: "components.color_picker.groups.ui",
    syntax: "components.color_picker.groups.syntax"
};

/**
 * ***************************************************************************
 * ColorPicker - строки-пикеры цветов темы оформления (по токенам из
 * THEME_COLOR_VARS). Каждая строка: пикер цвета, название с описанием и
 * hex-поле значения. Строки сгруппированы: цвета интерфейса и подсветка
 * синтаксиса кода. Создаёт разметку, синхронизирует пикер с hex-полем,
 * читает и заполняет карту цветов темы.
 * ***************************************************************************
 */
export class ColorPicker {

    /**
     * ***************************************************************************
     * Разметка строк-пикеров одной группы токенов.
     * @param group - Группа токенов.
     * @returns HTML-строка группы с заголовком и строками-пикерами.
     ***************************************************************************
     */
    static #groupRows(group: ThemeColorGroup): string {

        return `

            <div class="flex flex-col gap-2">
                <span class="text-sm font-semibold">${t(GROUP_TITLES[group])}</span>
                ${THEME_COLOR_VARS.filter(token => token.group === group).map(token => `

                    <div class="flex flex-row gap-3 items-center p-2 rounded-lg bg-[var(--form-bg)] border border-[var(--border-color)]">
                        <input type="color" data-color-picker data-var="${token.variable}" class="w-8 h-8 shrink-0 rounded-lg cursor-pointer" value="#000000">
                        <div class="flex flex-col gap-0.5 w-full min-w-0">
                            <span class="font-medium text-sm truncate">${t(token.name_key)}</span>
                            <span class="text-xs text-secondary">${t(token.desc_key)}</span>
                        </div>
                        <input type="text" data-color-hex data-var="${token.variable}" class="w-24 shrink-0 px-2 py-1 rounded-md border border-[var(--border-color)] bg-transparent text-xs font-mono uppercase" value="#000000">
                    </div>

                `).join("")}
            </div>

        `;

    }

    /**
     * ***************************************************************************
     * Разметка всех строк-пикеров по токенам темы: группы «цвета интерфейса»
     * и «подсветка синтаксиса».
     * @returns HTML-строка строк-пикеров.
     * ***************************************************************************
     */
    static group(): string {

        return (["ui", "syntax"] as ThemeColorGroup[]).map(group => ColorPicker.#groupRows(group)).join("");

    }

    /**
     * ***************************************************************************
     * Активация синхронизации «пикер ↔ hex-поле».
     * @param root - Корень формы с пикерами.
     * ***************************************************************************
     */
    static hydrate(root: HTMLElement | null): void {

        try {

            if (!root) return;

            // Пикер → hex-поле
            root.querySelectorAll<HTMLInputElement>(`[data-color-picker]`).forEach(picker => {
                picker.addEventListener("input", () => {
                    const hex = root.querySelector<HTMLInputElement>(`[data-color-hex][data-var="${picker.dataset.var}"]`);
                    if (hex) hex.value = picker.value.toUpperCase();
                });
            });

            // Hex-поле → пикер (только валидный hex)
            root.querySelectorAll<HTMLInputElement>(`[data-color-hex]`).forEach(hex => {
                hex.addEventListener("input", () => {
                    if (!isHexColor(hex.value.trim())) return;
                    const picker = root.querySelector<HTMLInputElement>(`[data-color-picker][data-var="${hex.dataset.var}"]`);
                    if (picker) picker.value = hex.value.trim().slice(0, 7);
                });
            });

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Чтение карты цветов темы из формы.
     * @param root - Корень формы с пикерами.
     * @returns Карта «переменная → hex» либо null, если есть невалидные значения.
     * ***************************************************************************
     */
    static read(root: HTMLElement | null): Record<string, string> | null {

        if (!root) return null;

        const colors: Record<string, string> = {};

        for (const token of THEME_COLOR_VARS) {

            const hex = root.querySelector<HTMLInputElement>(`[data-color-hex][data-var="${token.variable}"]`);
            const value = hex?.value.trim() ?? "";

            // Невалидное значение — подсвечиваем поле и срываем чтение
            if (!isHexColor(value)) {
                hex?.classList.add("invalid");
                return null;
            }

            colors[token.variable] = value;

        }

        return colors;

    }

    /**
     * ***************************************************************************
     * Заполнение пикеров формы из карты цветов темы.
     * @param root - Корень формы с пикерами.
     * @param colors - Карта «переменная → hex».
     * ***************************************************************************
     */
    static fill(root: HTMLElement | null, colors: Record<string, string>): void {

        try {

            if (!root) return;

            for (const token of THEME_COLOR_VARS) {

                const value = colors[token.variable];
                if (!value) continue;

                // Пикер принимает только #RRGGBB — alpha-канал показываем в hex-поле
                const picker = root.querySelector<HTMLInputElement>(`[data-color-picker][data-var="${token.variable}"]`);
                if (picker) picker.value = value.slice(0, 7);

                const hex = root.querySelector<HTMLInputElement>(`[data-color-hex][data-var="${token.variable}"]`);
                if (hex) hex.value = value.toUpperCase();

            }

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Иконка секции пикеров (декоративный заголовок формы).
     * @returns HTML-иконки.
     * ***************************************************************************
     */
    static icon(): string {

        return Icons.icon("palette", { settings: { size: 20 } })?.outerHTML ?? "";

    }

}
