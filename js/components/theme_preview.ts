// Импортируем config
import { DEFAULT_DARK_COLORS, DEFAULT_LIGHT_COLORS, resolveThemeColors, type ThemeColors, type ThemePreset } from "../config/theme_presets.js";

/**
 * ***************************************************************************
 * ThemePreview - мини-превью интерфейса в цветах палитры темы: окно с рейлом
 * иконок, поиском, строками сообщений, акцентной плашкой и полем ввода.
 * Общий компонент карточек тем: готовые темы в настройках оформления
 * и список тем оформления.
 * ***************************************************************************
 */
export class ThemePreview {

    /**
     * ***************************************************************************
     * Превью интерфейса в цветах палитры.
     * @param colors - Палитра цветов превью.
     * @returns HTML-строка превью.
     * ***************************************************************************
     */
    static render(colors: ThemeColors): string {

        return `

            <div class="absolute inset-0 flex flex-row" style="background: ${colors["--bg-color"]}">

                <div class="flex flex-col gap-1.5 p-1.5" style="width: 15%; background: ${colors["--form-bg"]}; border-right: 1px solid ${colors["--border-color"]}">
                    <div class="aspect-square rounded-full" style="background: ${colors["--text-muted"]}"></div>
                    <div class="aspect-square rounded-full" style="background: ${colors["--text-muted"]}"></div>
                    <div class="aspect-square rounded-full" style="background: ${colors["--text-muted"]}"></div>
                    <div class="aspect-square rounded-full" style="background: ${colors["--text-muted"]}"></div>
                </div>

                <div class="flex flex-col flex-1 min-w-0">

                    <div class="flex items-center p-1" style="border-bottom: 1px solid ${colors["--border-color"]}">
                        <div class="h-2 rounded-full w-3/5" style="background: ${colors["--second-bg"]}"></div>
                    </div>

                    <div class="flex flex-col gap-1 p-1.5 flex-1">
                        <div class="flex flex-row gap-1 items-center">
                            <div class="w-3 h-3 rounded shrink-0" style="background: ${colors["--text-muted"]}"></div>
                            <div class="flex flex-col gap-0.5 flex-1">
                                <div class="h-1 rounded-full w-3/5" style="background: ${colors["--text-secondary"]}"></div>
                                <div class="h-1 rounded-full w-2/5" style="background: ${colors["--text-muted"]}"></div>
                            </div>
                        </div>
                        <div class="h-1.5 rounded w-full" style="background: ${colors["--second-bg"]}"></div>
                        <div class="flex flex-row gap-1 items-center">
                            <div class="flex items-center justify-center h-2.5 px-2 rounded-full shrink-0" style="background: ${colors["--color-brand"]}">
                                <div class="w-0 h-0" style="border-top: 2px solid transparent; border-bottom: 2px solid transparent; border-left: 3px solid ${colors["--bg-color"]}"></div>
                            </div>
                            <div class="h-1 rounded-full flex-1" style="background: ${colors["--second-bg"]}"></div>
                        </div>
                        <div class="h-1 rounded-full w-2/5" style="background: ${colors["--second-bg"]}"></div>
                    </div>

                    <div class="flex items-center gap-1 p-1" style="border-top: 1px solid ${colors["--border-color"]}">
                        <div class="h-2 rounded-full flex-1" style="background: ${colors["--second-bg"]}"></div>
                        <div class="w-2.5 h-2.5 rounded-full shrink-0" style="background: ${colors["--color-brand"]}"></div>
                    </div>

                </div>

            </div>

        `;

    }

    /**
     * ***************************************************************************
     * Превью готовой темы: для темы «Система» — диагональное разделение
     * светлой и тёмной палитр, для остальных — палитра темы.
     * @param preset - Готовая тема.
     * @returns HTML-строка превью.
     * ***************************************************************************
     */
    static renderPreset(preset: ThemePreset): string {

        // Системная тема: светлая половина и тёмная половина по диагонали
        if (preset.id === "system") {
            return `

                <div class="absolute inset-0" style="clip-path: polygon(0 0, 100% 0, 0 100%)">
                    ${ThemePreview.render(DEFAULT_DARK_COLORS)}
                </div>
                <div class="absolute inset-0" style="clip-path: polygon(100% 0, 100% 100%, 0 100%)">
                    ${ThemePreview.render(DEFAULT_LIGHT_COLORS)}
                </div>

            `;
        }

        return ThemePreview.render(resolveThemeColors(preset));

    }

}
