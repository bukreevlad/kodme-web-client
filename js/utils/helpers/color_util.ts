/**
 * HEX-цвет: #RGB, #RGBA, #RRGGBB или #RRGGBBAA.
 */
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/**
 * ***************************************************************************
 * Проверка строки на hex-цвет.
 * @param value - Проверяемое значение.
 * @returns true — значение является hex-цветом.
 * ***************************************************************************
 */
export function isHexColor(value: string): boolean {

    return HEX_COLOR.test(value);

}

/**
 * ***************************************************************************
 * Относительная яркость цвета по WCAG (0 — чёрный, 1 — белый).
 * Поддерживаются #RGB, #RGBA, #RRGGBB, #RRGGBBAA.
 * @param hex - Hex-цвет.
 * @returns Яркость в диапазоне 0–1; 0 для невалидного значения.
 * ***************************************************************************
 */
export function colorLuminance(hex: string): number {

    // Нормализуем #RGB/#RGBA до полной формы
    let value = hex.replace("#", "");
    if (value.length === 3 || value.length === 4) {
        value = value.slice(0, 3).split("").map(c => c + c).join("");
    } else {
        value = value.slice(0, 6);
    }

    // Компоненты RGB (0–255)
    const r = parseInt(value.slice(0, 2), 16) || 0;
    const g = parseInt(value.slice(2, 4), 16) || 0;
    const b = parseInt(value.slice(4, 6), 16) || 0;

    // Линеаризация каналов и взвешенная яркость (WCAG)
    const channel = (c: number): number => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };

    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

}

/**
 * ***************************************************************************
 * Определение тёмного цвета по яркости.
 * @param hex - Hex-цвет.
 * @returns true — цвет тёмный.
 * ***************************************************************************
 */
export function isDarkColor(hex: string): boolean {

    return colorLuminance(hex) < 0.35;

}
