// Импортируем locales
import type ruLocale from "../../locales/ru.json";

// Импортируем utils
import { isDarkColor, isHexColor } from "../utils/helpers/color_util.js";

/**
 * Пути строковых ключей перевода из дерева локали: листья-строки и ветви,
 * множественные формы (массивы) не входят — они требуют count.
 */
type TranslationKeyPath<T> = T extends readonly unknown[] ? never
    : T extends object
        ? { [K in keyof T & string]: T[K] extends string ? K
            : T[K] extends object ? `${K}.${TranslationKeyPath<T[K]>}` : never }[keyof T & string]
        : never;

/**
 * Ключ перевода темы — путь из locales/<язык>.json. Поля ключей в константах
 * тем проверяются tsc по дереву локали наравне с литералами в t().
 */
export type ThemeTextKey = TranslationKeyPath<typeof ruLocale>;

/**
 * Карта цветов темы оформления: «имя CSS-переменной → hex-цвет».
 * Значения — только hex (#RGB, #RGBA, #RRGGBB, #RRGGBBAA).
 * Индекс-сигнатура позволяет передавать карту как JSON-объект
 * на границах API (сервер, webapp-приложения).
 */
export interface ThemeColors {

    /** Любая переменная темы из набора токенов. */
    [variable: string]: string;

    /** Фон приложения. */
    "--bg-color": string;

    /** Фон форм и панелей. */
    "--form-bg": string;

    /** Фон модальных окон. */
    "--modal-bg": string;

    /** Дополнительный фон (подложки, выделение строк). */
    "--second-bg": string;

    /** Цвет границ. */
    "--border-color": string;

    /** Цвет теней. */
    "--shadow-color": string;

    /** Основной текст. */
    "--text-color": string;

    /** Вторичный текст. */
    "--text-secondary": string;

    /** Приглушённый текст. */
    "--text-muted": string;

    /** Акцентный цвет. */
    "--color-brand": string;

    /** Цвет успеха. */
    "--color-green": string;

    /** Цвет ошибки. */
    "--color-red": string;

    /** Цвет предупреждения. */
    "--color-yellow": string;

    /** Ключевые слова и операторы в блоках кода. */
    "--code-keyword": string;

    /** Строки и строковые литералы. */
    "--code-string": string;

    /** Числа и числовые литералы. */
    "--code-number": string;

    /** Комментарии и служебные пометки. */
    "--code-comment": string;

    /** Имена функций и методов. */
    "--code-function": string;

    /** Теги HTML и XML. */
    "--code-tag": string;

    /** Атрибуты тегов и элементов. */
    "--code-attribute": string;

    /** Литералы, константы и символы. */
    "--code-constant": string;

    /** Селекторы классов и идентификаторов в CSS. */
    "--code-selector": string;

}

/**
 * Группа цветового токена: цвета интерфейса либо подсветка синтаксиса кода.
 */
export type ThemeColorGroup = "ui" | "syntax";

/**
 * Параметры цветового токена для пикера/описания в редакторе тем.
 */
export interface ThemeColorVar {

    /** Имя CSS-переменной. */
    variable: keyof ThemeColors;

    /** Ключ локализации названия. */
    name_key: ThemeTextKey;

    /** Ключ локализации описания. */
    desc_key: ThemeTextKey;

    /** Группа токена (пикеры в редакторе тем сгруппированы по ней). */
    group: ThemeColorGroup;

}

/**
 * Готовая тема оформления (пресет).
 */
export interface ThemePreset {

    /** Id темы. */
    id: string;

    /** Ключ локализации названия. */
    name_key: ThemeTextKey;

    /** Цветовая схема темы: system — светлая/тёмная по устройству. */
    scheme: "light" | "dark" | "system";

    /** Палитра темы (null — дефолтные палитры css/main.css по схеме). */
    colors: ThemeColors | null;

}

/**
 * Порядок и метаданные цветовых токенов: пикеры в редакторе тем
 * и allowlist переменных темы.
 */
export const THEME_COLOR_VARS: ThemeColorVar[] = [
    { variable: "--bg-color", name_key: "components.color_picker.bg_color.name", desc_key: "components.color_picker.bg_color.desc", group: "ui" },
    { variable: "--form-bg", name_key: "components.color_picker.form_bg.name", desc_key: "components.color_picker.form_bg.desc", group: "ui" },
    { variable: "--modal-bg", name_key: "components.color_picker.modal_bg.name", desc_key: "components.color_picker.modal_bg.desc", group: "ui" },
    { variable: "--second-bg", name_key: "components.color_picker.second_bg.name", desc_key: "components.color_picker.second_bg.desc", group: "ui" },
    { variable: "--border-color", name_key: "components.color_picker.border_color.name", desc_key: "components.color_picker.border_color.desc", group: "ui" },
    { variable: "--shadow-color", name_key: "components.color_picker.shadow_color.name", desc_key: "components.color_picker.shadow_color.desc", group: "ui" },
    { variable: "--text-color", name_key: "components.color_picker.text_color.name", desc_key: "components.color_picker.text_color.desc", group: "ui" },
    { variable: "--text-secondary", name_key: "components.color_picker.text_secondary.name", desc_key: "components.color_picker.text_secondary.desc", group: "ui" },
    { variable: "--text-muted", name_key: "components.color_picker.text_muted.name", desc_key: "components.color_picker.text_muted.desc", group: "ui" },
    { variable: "--color-brand", name_key: "components.color_picker.color_brand.name", desc_key: "components.color_picker.color_brand.desc", group: "ui" },
    { variable: "--color-green", name_key: "components.color_picker.color_green.name", desc_key: "components.color_picker.color_green.desc", group: "ui" },
    { variable: "--color-red", name_key: "components.color_picker.color_red.name", desc_key: "components.color_picker.color_red.desc", group: "ui" },
    { variable: "--color-yellow", name_key: "components.color_picker.color_yellow.name", desc_key: "components.color_picker.color_yellow.desc", group: "ui" },
    { variable: "--code-keyword", name_key: "components.color_picker.code_keyword.name", desc_key: "components.color_picker.code_keyword.desc", group: "syntax" },
    { variable: "--code-string", name_key: "components.color_picker.code_string.name", desc_key: "components.color_picker.code_string.desc", group: "syntax" },
    { variable: "--code-number", name_key: "components.color_picker.code_number.name", desc_key: "components.color_picker.code_number.desc", group: "syntax" },
    { variable: "--code-comment", name_key: "components.color_picker.code_comment.name", desc_key: "components.color_picker.code_comment.desc", group: "syntax" },
    { variable: "--code-function", name_key: "components.color_picker.code_function.name", desc_key: "components.color_picker.code_function.desc", group: "syntax" },
    { variable: "--code-tag", name_key: "components.color_picker.code_tag.name", desc_key: "components.color_picker.code_tag.desc", group: "syntax" },
    { variable: "--code-attribute", name_key: "components.color_picker.code_attribute.name", desc_key: "components.color_picker.code_attribute.desc", group: "syntax" },
    { variable: "--code-constant", name_key: "components.color_picker.code_constant.name", desc_key: "components.color_picker.code_constant.desc", group: "syntax" },
    { variable: "--code-selector", name_key: "components.color_picker.code_selector.name", desc_key: "components.color_picker.code_selector.desc", group: "syntax" }
];

/**
 * Дефолтная светлая палитра (соответствует css/main.css).
 */
export const DEFAULT_LIGHT_COLORS: ThemeColors = {
    "--bg-color": "#f6f6f7",
    "--form-bg": "#ffffff",
    "--modal-bg": "#ffffff",
    "--second-bg": "#0e0e0e0a",
    "--border-color": "#0e0e0e12",
    "--shadow-color": "#0e0e0e14",
    "--text-color": "#1c2024",
    "--text-secondary": "#5c626b",
    "--text-muted": "#8f949c",
    "--color-brand": "#1f93ff",
    "--color-green": "#21a366",
    "--color-red": "#e5484d",
    "--color-yellow": "#e08600",
    "--code-keyword": "#1a5fb4",
    "--code-string": "#26a269",
    "--code-number": "#1c71d8",
    "--code-comment": "#787878",
    "--code-function": "#63452c",
    "--code-tag": "#1a5fb4",
    "--code-attribute": "#4a525d",
    "--code-constant": "#e66100",
    "--code-selector": "#26a269"
};

/**
 * Дефолтная тёмная палитра (соответствует css/main.css).
 */
export const DEFAULT_DARK_COLORS: ThemeColors = {
    "--bg-color": "#17181a",
    "--form-bg": "#1f2124",
    "--modal-bg": "#2f3134",
    "--second-bg": "#ececec0f",
    "--border-color": "#ececec17",
    "--shadow-color": "#0e0e0e73",
    "--text-color": "#e8eaed",
    "--text-secondary": "#a4abb4",
    "--text-muted": "#7b828c",
    "--color-brand": "#4d9fff",
    "--color-green": "#2eb872",
    "--color-red": "#f2555a",
    "--color-yellow": "#f0a132",
    "--code-keyword": "#78aeed",
    "--code-string": "#8ff0a4",
    "--code-number": "#ffbe6f",
    "--code-comment": "#9a9996",
    "--code-function": "#f6d32d",
    "--code-tag": "#78aeed",
    "--code-attribute": "#c0bfbc",
    "--code-constant": "#ff7849",
    "--code-selector": "#3584e4"
};

/**
 * Готовые темы оформления. Каждая тема — полная палитра токенов:
 * выбор темы перекрашивает фон, формы, текст и акценты интерфейса.
 * Палитра null — тема использует дефолтные цвета схемы из css/main.css.
 *
 * Границы (--border-color) и подложки/ховер (--second-bg) во всех темах —
 * нейтральные прозрачные чёрный/белый в единой силе: hover слегка темнее
 * в светлых схемах и слегка светлее в тёмных, без подмешивания цвета темы.
 */
export const THEME_PRESETS: ThemePreset[] = [

    // Система: дефолтные палитры, светлая/тёмная по устройству
    {
        id: "system",
        name_key: "forms.user_setting_decoration.themes.system",
        scheme: "system",
        colors: null
    },

    // Светлая / Тёмная: дефолтные палитры принудительно
    {
        id: "light",
        name_key: "forms.user_setting_decoration.themes.light",
        scheme: "light",
        colors: null
    },
    {
        id: "dark",
        name_key: "forms.user_setting_decoration.themes.dark",
        scheme: "dark",
        colors: null
    },

    // High Contrast
    {
        id: "high_contrast_light",
        name_key: "forms.user_setting_decoration.themes.high_contrast_light",
        scheme: "light",
        colors: {
            "--bg-color": "#ffffff",
            "--form-bg": "#ffffff",
            "--modal-bg": "#f2f2f2",
            "--second-bg": "#0000000f",
            "--border-color": "#000000",
            "--shadow-color": "#00000066",
            "--text-color": "#000000",
            "--text-secondary": "#1c1c1c",
            "--text-muted": "#3a3a3a",
            "--color-brand": "#0b57d0",
            "--color-green": "#006400",
            "--color-red": "#990000",
            "--color-yellow": "#6b4c00",
            "--code-keyword": "#0000cc",
            "--code-string": "#006400",
            "--code-number": "#a51d2d",
            "--code-comment": "#595959",
            "--code-function": "#613583",
            "--code-tag": "#0000cc",
            "--code-attribute": "#005a5a",
            "--code-constant": "#c64600",
            "--code-selector": "#006400"
        }
    },
    {
        id: "high_contrast_dark",
        name_key: "forms.user_setting_decoration.themes.high_contrast_dark",
        scheme: "dark",
        colors: {
            "--bg-color": "#000000",
            "--form-bg": "#000000",
            "--modal-bg": "#141414",
            "--second-bg": "#ffffff14",
            "--border-color": "#ffffff",
            "--shadow-color": "#000000cc",
            "--text-color": "#ffffff",
            "--text-secondary": "#e0e0e0",
            "--text-muted": "#b0b0b0",
            "--color-brand": "#4d9fff",
            "--color-green": "#3ddc84",
            "--color-red": "#ff5c5c",
            "--color-yellow": "#ffd60a",
            "--code-keyword": "#66b3ff",
            "--code-string": "#4dff88",
            "--code-number": "#ffd24d",
            "--code-comment": "#b3b3b3",
            "--code-function": "#ff80d5",
            "--code-tag": "#66b3ff",
            "--code-attribute": "#ffa3a3",
            "--code-constant": "#ff9d4d",
            "--code-selector": "#4dffe0"
        }
    },

    // Adwaita (GNOME)
    {
        id: "adwaita_light",
        name_key: "forms.user_setting_decoration.themes.adwaita_light",
        scheme: "light",
        colors: {
            "--bg-color": "#fafafa",
            "--form-bg": "#ebebeb",
            "--modal-bg": "#ffffff",
            "--second-bg": "#0000000a",
            "--border-color": "#00000012",
            "--shadow-color": "#0000002e",
            "--text-color": "#241f31",
            "--text-secondary": "#5e5c64",
            "--text-muted": "#77767b",
            "--color-brand": "#3584e4",
            "--color-green": "#26a269",
            "--color-red": "#c01c28",
            "--color-yellow": "#c88800",
            "--code-keyword": "#1a5fb4",
            "--code-string": "#26a269",
            "--code-number": "#1c71d8",
            "--code-comment": "#787878",
            "--code-function": "#63452c",
            "--code-tag": "#1a5fb4",
            "--code-attribute": "#4a525d",
            "--code-constant": "#e66100",
            "--code-selector": "#26a269"
        }
    },
    {
        id: "adwaita_dark",
        name_key: "forms.user_setting_decoration.themes.adwaita_dark",
        scheme: "dark",
        colors: {
            "--bg-color": "#242424",
            "--form-bg": "#303030",
            "--modal-bg": "#383838",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#0000008c",
            "--text-color": "#ffffff",
            "--text-secondary": "#c0bfbc",
            "--text-muted": "#9a9996",
            "--color-brand": "#62a0ea",
            "--color-green": "#57e389",
            "--color-red": "#f66151",
            "--color-yellow": "#f6d32d",
            "--code-keyword": "#78aeed",
            "--code-string": "#8ff0a4",
            "--code-number": "#ffbe6f",
            "--code-comment": "#9a9996",
            "--code-function": "#f6d32d",
            "--code-tag": "#78aeed",
            "--code-attribute": "#c0bfbc",
            "--code-constant": "#ff7849",
            "--code-selector": "#3584e4"
        }
    },

    // Catppuccin
    {
        id: "catppuccin_latte",
        name_key: "forms.user_setting_decoration.themes.catppuccin_latte",
        scheme: "light",
        colors: {
            "--bg-color": "#e6e9ef",
            "--form-bg": "#eff1f5",
            "--modal-bg": "#dce0e8",
            "--second-bg": "#0000000a",
            "--border-color": "#00000012",
            "--shadow-color": "#5c5f7726",
            "--text-color": "#4c4f69",
            "--text-secondary": "#6c6f85",
            "--text-muted": "#9ca0b0",
            "--color-brand": "#8839ef",
            "--color-green": "#40a02b",
            "--color-red": "#d20f39",
            "--color-yellow": "#df8e1d",
            "--code-keyword": "#8839ef",
            "--code-string": "#40a02b",
            "--code-number": "#fe640b",
            "--code-comment": "#9ca0b0",
            "--code-function": "#1e66f5",
            "--code-tag": "#8839ef",
            "--code-attribute": "#dd7878",
            "--code-constant": "#df8e1d",
            "--code-selector": "#179299"
        }
    },
    {
        id: "catppuccin_frappe",
        name_key: "forms.user_setting_decoration.themes.catppuccin_frappe",
        scheme: "dark",
        colors: {
            "--bg-color": "#292c3c",
            "--form-bg": "#303446",
            "--modal-bg": "#414559",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#232634cc",
            "--text-color": "#c6d0f5",
            "--text-secondary": "#a5adce",
            "--text-muted": "#737994",
            "--color-brand": "#ca9ee6",
            "--color-green": "#a6d189",
            "--color-red": "#e78284",
            "--color-yellow": "#e5c890",
            "--code-keyword": "#ca9ee6",
            "--code-string": "#a6d189",
            "--code-number": "#ef9f76",
            "--code-comment": "#737994",
            "--code-function": "#8caaee",
            "--code-tag": "#ca9ee6",
            "--code-attribute": "#eebebe",
            "--code-constant": "#e5c890",
            "--code-selector": "#81c8be"
        }
    },
    {
        id: "catppuccin_macchiato",
        name_key: "forms.user_setting_decoration.themes.catppuccin_macchiato",
        scheme: "dark",
        colors: {
            "--bg-color": "#1e2030",
            "--form-bg": "#24273a",
            "--modal-bg": "#363a4f",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#181926cc",
            "--text-color": "#cad3f5",
            "--text-secondary": "#a5adcb",
            "--text-muted": "#6e738d",
            "--color-brand": "#c6a0f6",
            "--color-green": "#a6da95",
            "--color-red": "#ed8796",
            "--color-yellow": "#eed49f",
            "--code-keyword": "#c6a0f6",
            "--code-string": "#a6da95",
            "--code-number": "#f5a97f",
            "--code-comment": "#6e738d",
            "--code-function": "#8aadf4",
            "--code-tag": "#c6a0f6",
            "--code-attribute": "#f0c6c6",
            "--code-constant": "#eed49f",
            "--code-selector": "#8bd5ca"
        }
    },
    {
        id: "catppuccin_mocha",
        name_key: "forms.user_setting_decoration.themes.catppuccin_mocha",
        scheme: "dark",
        colors: {
            "--bg-color": "#181825",
            "--form-bg": "#1e1e2e",
            "--modal-bg": "#313244",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#11111bcc",
            "--text-color": "#cdd6f4",
            "--text-secondary": "#a6adc8",
            "--text-muted": "#6c7086",
            "--color-brand": "#cba6f7",
            "--color-green": "#a6e3a1",
            "--color-red": "#f38ba8",
            "--color-yellow": "#f9e2af",
            "--code-keyword": "#cba6f7",
            "--code-string": "#a6e3a1",
            "--code-number": "#fab387",
            "--code-comment": "#6c7086",
            "--code-function": "#89b4fa",
            "--code-tag": "#cba6f7",
            "--code-attribute": "#f2cdcd",
            "--code-constant": "#f9e2af",
            "--code-selector": "#94e2d5"
        }
    },

    // Dracula
    {
        id: "dracula",
        name_key: "forms.user_setting_decoration.themes.dracula",
        scheme: "dark",
        colors: {
            "--bg-color": "#282a36",
            "--form-bg": "#21222c",
            "--modal-bg": "#44475a",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#191a21cc",
            "--text-color": "#f8f8f2",
            "--text-secondary": "#b0b3c6",
            "--text-muted": "#6272a4",
            "--color-brand": "#bd93f9",
            "--color-green": "#50fa7b",
            "--color-red": "#ff5555",
            "--color-yellow": "#f1fa8c",
            "--code-keyword": "#bd93f9",
            "--code-string": "#50fa7b",
            "--code-number": "#8be9fd",
            "--code-comment": "#6272a4",
            "--code-function": "#ffb86c",
            "--code-tag": "#bd93f9",
            "--code-attribute": "#f1fa8c",
            "--code-constant": "#ff79c6",
            "--code-selector": "#ff5555"
        }
    },

    // Gruvbox
    {
        id: "gruvbox",
        name_key: "forms.user_setting_decoration.themes.gruvbox",
        scheme: "dark",
        colors: {
            "--bg-color": "#282828",
            "--form-bg": "#32302f",
            "--modal-bg": "#3c3836",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#1d2021cc",
            "--text-color": "#ebdbb2",
            "--text-secondary": "#a89984",
            "--text-muted": "#928374",
            "--color-brand": "#fe8019",
            "--color-green": "#b8bb26",
            "--color-red": "#fb4934",
            "--color-yellow": "#fabd2f",
            "--code-keyword": "#fb4934",
            "--code-string": "#b8bb26",
            "--code-number": "#d3869b",
            "--code-comment": "#928374",
            "--code-function": "#fabd2f",
            "--code-tag": "#fb4934",
            "--code-attribute": "#83a598",
            "--code-constant": "#fe8019",
            "--code-selector": "#8ec07c"
        }
    },

    // Nord
    {
        id: "nord",
        name_key: "forms.user_setting_decoration.themes.nord",
        scheme: "dark",
        colors: {
            "--bg-color": "#2e3440",
            "--form-bg": "#3b4252",
            "--modal-bg": "#434c5e",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#242933cc",
            "--text-color": "#eceff4",
            "--text-secondary": "#d8dee9",
            "--text-muted": "#616e88",
            "--color-brand": "#88c0d0",
            "--color-green": "#a3be8c",
            "--color-red": "#bf616a",
            "--color-yellow": "#ebcb8b",
            "--code-keyword": "#81a1c1",
            "--code-string": "#a3be8c",
            "--code-number": "#b48ead",
            "--code-comment": "#616e88",
            "--code-function": "#88c0d0",
            "--code-tag": "#bf616a",
            "--code-attribute": "#ebcb8b",
            "--code-constant": "#d08770",
            "--code-selector": "#8fbcbb"
        }
    },

    // One Dark
    {
        id: "one_dark",
        name_key: "forms.user_setting_decoration.themes.one_dark",
        scheme: "dark",
        colors: {
            "--bg-color": "#282c34",
            "--form-bg": "#21252b",
            "--modal-bg": "#2c313a",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#181a1fcc",
            "--text-color": "#abb2bf",
            "--text-secondary": "#8b93a1",
            "--text-muted": "#5c6370",
            "--color-brand": "#61afef",
            "--color-green": "#98c379",
            "--color-red": "#e06c75",
            "--color-yellow": "#e5c07b",
            "--code-keyword": "#c678dd",
            "--code-string": "#98c379",
            "--code-number": "#d19a66",
            "--code-comment": "#5c6370",
            "--code-function": "#61afef",
            "--code-tag": "#e06c75",
            "--code-attribute": "#e5c07b",
            "--code-constant": "#56b6c2",
            "--code-selector": "#d19a66"
        }
    },

    // Tokyo Night
    {
        id: "tokyo_night",
        name_key: "forms.user_setting_decoration.themes.tokyo_night",
        scheme: "dark",
        colors: {
            "--bg-color": "#1a1b26",
            "--form-bg": "#16161e",
            "--modal-bg": "#24283b",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#10111acc",
            "--text-color": "#c0caf5",
            "--text-secondary": "#a9b1d6",
            "--text-muted": "#565f89",
            "--color-brand": "#7aa2f7",
            "--color-green": "#9ece6a",
            "--color-red": "#f7768e",
            "--color-yellow": "#e0af68",
            "--code-keyword": "#bb9af7",
            "--code-string": "#9ece6a",
            "--code-number": "#ff9e64",
            "--code-comment": "#565f89",
            "--code-function": "#7aa2f7",
            "--code-tag": "#f7768e",
            "--code-attribute": "#7dcfff",
            "--code-constant": "#e0af68",
            "--code-selector": "#9d7cd8"
        }
    },

    // Rosé Pine
    {
        id: "rose_pine",
        name_key: "forms.user_setting_decoration.themes.rose_pine",
        scheme: "dark",
        colors: {
            "--bg-color": "#191724",
            "--form-bg": "#1f1d2e",
            "--modal-bg": "#26233a",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#100f1ccc",
            "--text-color": "#e0def4",
            "--text-secondary": "#908caa",
            "--text-muted": "#6e6a86",
            "--color-brand": "#eb6f92",
            "--color-green": "#9ccfd8",
            "--color-red": "#eb6f92",
            "--color-yellow": "#f6c177",
            "--code-keyword": "#3e8fb0",
            "--code-string": "#f6c177",
            "--code-number": "#eb6f92",
            "--code-comment": "#6e6a86",
            "--code-function": "#9ccfd8",
            "--code-tag": "#3e8fb0",
            "--code-attribute": "#c4a7e7",
            "--code-constant": "#ea9a97",
            "--code-selector": "#c4a7e7"
        }
    },

    // Solarized
    {
        id: "solarized",
        name_key: "forms.user_setting_decoration.themes.solarized",
        scheme: "dark",
        colors: {
            "--bg-color": "#002b36",
            "--form-bg": "#073642",
            "--modal-bg": "#0a4c5c",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#001b21cc",
            "--text-color": "#93a1a1",
            "--text-secondary": "#839496",
            "--text-muted": "#586e75",
            "--color-brand": "#268bd2",
            "--color-green": "#859900",
            "--color-red": "#dc322f",
            "--color-yellow": "#b58900",
            "--code-keyword": "#859900",
            "--code-string": "#2aa198",
            "--code-number": "#d33682",
            "--code-comment": "#586e75",
            "--code-function": "#268bd2",
            "--code-tag": "#dc322f",
            "--code-attribute": "#b58900",
            "--code-constant": "#cb4b16",
            "--code-selector": "#6c71c4"
        }
    },

    // Everforest
    {
        id: "everforest",
        name_key: "forms.user_setting_decoration.themes.everforest",
        scheme: "dark",
        colors: {
            "--bg-color": "#2d353b",
            "--form-bg": "#343f44",
            "--modal-bg": "#3d484d",
            "--second-bg": "#ffffff0f",
            "--border-color": "#ffffff14",
            "--shadow-color": "#20242acc",
            "--text-color": "#d3c6aa",
            "--text-secondary": "#a6b0a2",
            "--text-muted": "#859289",
            "--color-brand": "#a7c080",
            "--color-green": "#a7c080",
            "--color-red": "#e67e80",
            "--color-yellow": "#dbbc7f",
            "--code-keyword": "#e67e80",
            "--code-string": "#a7c080",
            "--code-number": "#d699b6",
            "--code-comment": "#859289",
            "--code-function": "#7fbbb3",
            "--code-tag": "#e67e80",
            "--code-attribute": "#dbbc7f",
            "--code-constant": "#e69875",
            "--code-selector": "#83c092"
        }
    }

];

/**
 * ***************************************************************************
 * Поиск готовой темы по id.
 * @param presetId - Id темы.
 * @returns Найденная тема или null.
 * ***************************************************************************
 */
export function findThemePreset(presetId: string): ThemePreset | null {

    return THEME_PRESETS.find(preset => preset.id === presetId) ?? null;

}

/**
 * Тема в обобщённом виде (пресет или созданная) — достаточно полей
 * для резолва палитры и схемы.
 */
export interface ThemeSelection {
    /** Цветовая схема темы (system — светлая/тёмная по устройству). */
    scheme?: "light" | "dark" | "system" | undefined;
    /** Карта цветов темы. */
    colors?: Record<string, string> | null | undefined;
}

/**
 * ***************************************************************************
 * Тёмная ли схема устройства сейчас.
 * @returns true — устройство в тёмном режиме.
 * ***************************************************************************
 */
export function isDeviceDark(): boolean {

    return window.matchMedia("(prefers-color-scheme: dark)").matches;

}

/**
 * ***************************************************************************
 * Резолв полной палитры темы: заданные цвета темы либо дефолтная палитра
 * по схеме (для scheme: system — по текущей схеме устройства).
 * @param theme - Тема (null — системная по умолчанию).
 * @returns Полная карта цветов.
 * ***************************************************************************
 */
export function resolveThemeColors(theme: ThemeSelection | null | undefined): ThemeColors {

    // Заданная палитра темы
    if (theme?.colors && Object.keys(theme.colors).length > 0) return theme.colors as ThemeColors;

    // Дефолтная палитра по схеме
    const scheme = theme?.scheme ?? "system";
    const isDark = scheme === "dark" || (scheme === "system" && isDeviceDark());
    return isDark ? DEFAULT_DARK_COLORS : DEFAULT_LIGHT_COLORS;

}

/**
 * ***************************************************************************
 * Резолв полной палитры из сохранённой карты цветов темы (созданные темы):
 * валидные hex-цвета карты поверх дефолтной палитры по схеме самой темы
 * (выводится из яркости её фона). Пропуски карты добираются дефолтом —
 * частичная карта не оставляет «дыр» в переменных.
 * @param colors - Карта цветов темы (может быть неполной).
 * @returns Полная карта цветов.
 * ***************************************************************************
 */
export function resolveStoredThemeColors(colors: Record<string, string> | null | undefined): ThemeColors {

    // Схема темы — по яркости её фона (созданные темы схему не задают)
    const bg = colors?.["--bg-color"];
    const scheme: "light" | "dark" = typeof bg === "string" && isHexColor(bg) && isDarkColor(bg) ? "dark" : "light";

    // Дефолт палитры (копия — константы не мутируем) + валидные значения карты
    const resolved: ThemeColors = { ...resolveThemeColors({ scheme }) };
    for (const [name, value] of Object.entries(colors ?? {})) {
        if (isHexColor(value)) resolved[name] = value;
    }

    return resolved;

}
