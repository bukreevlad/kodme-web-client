// Импортируем config
import { resolveThemeColors } from "../config/theme_presets.js";

// Импортируем utils
import { FormsRegistry } from "../core/managers/forms_registry.js";
import { LocalStorage, StoredTheme } from "./local_storage.js";
import { Logger } from "./logs/logger.js";
import { PlatformBridge } from "./platform.bridge.js";
import { isDarkColor, isHexColor } from "./helpers/color_util.js";

// Импортируем forms
import { BotApp } from "../forms/bot-app/index.js";
import { t } from "./i18n/index.js";

/**
 * Параметры применения темы приложения (setAppTheme).
 */
interface SetAppThemeData {
    /** Цветовая схема приложения. */
    color_scheme?: "dark" | "light" | "system";
    /** Тема приложения (null — сброс к системной теме). */
    theme?: StoredTheme | null;
    /** Нужно ли обновить сессию. */
    update_session?: boolean;
}

/**
 * ***************************************************************************
 * Themes - темы и цветовые схемы приложения.
 * Управляет data-theme, цветовыми переменными темы, цветом тулбара и фонами
 * чатов; синхронизирует статус-бар нативной обёртки через PlatformBridge.
 *
 * Тема — карта «имя CSS-переменной → hex-цвет»: она генерирует безопасный
 * CSS только с переменными (никаких произвольных стилей) и применяется
 * тегом <style application-theme>, поэтому пользовательский акцентный цвет
 * (inline) продолжает перекрывать акцент темы.
 * ***************************************************************************
 */
export class Themes {

    /** Флаг зарегистрированного слушателя смены схемы устройства. */
    static #deviceListenerAttached = false;

    /**
     * ***************************************************************************
     * Сохранение темы приложения.
     * @param {SetAppThemeData} [data] - Данные темы (цветовая схема / тема / флаг обновления сессии).
     * ***************************************************************************
     */
    static setAppTheme(data?: SetAppThemeData): void {

        try {

            // Если не переданы параметры
            if (!data) return;

            // Получаем сессию из LocalStorage
            let session = LocalStorage.getLastActionSession();
            if (!session && data.update_session) throw { text: t("forms.themes.toasts.save_error"), class: "error" };

            // Если передана тема
            if (data.theme !== undefined) {

                // Применяем цвета темы
                this.applyThemeStyle(data.theme);

                // Схема темы определяет data-theme и статус-бар
                const scheme = this.resolveScheme(data.theme);
                this.applyScheme(scheme);

                // Если нужно обновить сессию
                // (без сессии обновлять нечего: выше уже брошен throw при update_session)
                if (data.update_session && session) {

                    // Устанавливаем параметры: схема темы переносится в
                    // color_scheme — её читают стартовая инициализация и меню
                    session.settings.user.themes.current = data.theme;
                    session.settings.user.themes.color_scheme = scheme;
                    LocalStorage.updateSession(session);

                }

                // Установка цвета тулбара
                this.setColorFromToolbar();

                // Обновляем фоны чатов
                this.updateChatsCanvasBackground();

                return;

            }

            // Если передана только color_scheme
            if (data.color_scheme != undefined) {

                // Меняем цветовую схему
                this.applyScheme(data.color_scheme);

                // Установка цвета тулбара
                this.setColorFromToolbar();

                // Если нужно обновить сессию
                // (без сессии обновлять нечего: выше уже брошен throw при update_session)
                if (data.update_session && session) {

                    // Обновляем данные сессии
                    session.settings.user.themes.color_scheme = data.color_scheme;
                    LocalStorage.updateSession(session);

                }

                // Обновляем фоны чатов
                this.updateChatsCanvasBackground();

            }

        } catch (error) {
            Logger.error(error);
        }

    }

    /**
     * ***************************************************************************
     * Применение цветов темы: генерация CSS только с переменными темы и
     * установка тегом <style application-theme>. Пустая/отсутствующая палитра
     * снимает тему — работают дефолтные переменные схемы.
     * @param theme - Тема (null — дефолтная палитра схемы).
     * ***************************************************************************
     */
    static applyThemeStyle(theme: StoredTheme | null): void {

        // Установленная тема - удаляем
        let currentTheme = document.querySelector("style[application-theme]");
        currentTheme && currentTheme.remove();

        // Палитра темы: без явных цветов работают дефолты css/main.css
        const colors = theme?.colors;
        if (!colors || Object.keys(colors).length === 0) return;

        // Собираем CSS только из пар «переменная: hex» — произвольные
        // стили невозможны, каждое значение проверяется на hex
        const vars = Object.entries(colors)
            .filter(([name, value]) => name.startsWith("--") && typeof value === "string" && isHexColor(value))
            .map(([name, value]) => `${name}: ${value};`)
            .join("");

        // Без валидных переменных тему не ставим
        if (!vars) return;

        // Создание новой темы
        let newTheme = document.createElement("style");
        newTheme.appendChild(document.createTextNode(`:root, :root[data-theme="dark"] { ${vars} }`));
        newTheme.setAttribute("application-theme", "");

        // Установка новой темы
        document.body.append(newTheme);

    }

    /**
     * ***************************************************************************
     * Резолв цветовой схемы темы: явная схема темы либо вывод из яркости
     * фона темы (созданные темы схему не задают).
     * @param theme - Тема.
     * @returns Цветовая схема темы.
     * ***************************************************************************
     */
    static resolveScheme(theme: StoredTheme | null): "dark" | "light" | "system" {

        // Явная схема (готовые темы)
        if (theme?.scheme) return theme.scheme;

        // Схема по яркости фона темы
        const bg = theme?.colors?.["--bg-color"];
        if (typeof bg === "string" && bg) return isDarkColor(bg) ? "dark" : "light";

        // Дефолт — следовать устройству
        return "system";

    }

    /**
     * ***************************************************************************
     * Применение цветовой схемы: атрибут data-theme, статус-бар нативной
     * обёртки и обновление открытых webapp-приложений.
     * @param scheme - Цветовая схема.
     * ***************************************************************************
     */
    static applyScheme(scheme: "dark" | "light" | "system"): void {

        // Слушатель смены схемы устройства — один на всё приложение
        this.#attachDeviceListener();

        // Устанавливаем dark или light цветовую схему
        if (scheme === "dark") {
            document.documentElement.setAttribute("data-theme", "dark");

            // Передаем данные в мобильные устройства
            PlatformBridge.setStatusBarStyle(true);

            // Обновляем на всех формах bot-web-app
            this.updateAllBotWebAppForms();

        } else if (scheme === "light") {
            document.documentElement.removeAttribute("data-theme");

            // Передаем данные в мобильные устройства
            PlatformBridge.setStatusBarStyle(false);

            // Обновляем на всех формах bot-web-app
            this.updateAllBotWebAppForms();

        } else if (scheme === "system") {

            // Определяем тему устройства (светлая / темная)
            const setDeviceColorScheme = (match: { matches: boolean }): void => {
                match.matches && document.documentElement.setAttribute("data-theme", "dark");
                !match.matches && document.documentElement.removeAttribute("data-theme");

                // Передаем данные в мобильные устройства
                PlatformBridge.setStatusBarStyle(!!match.matches);

                // Обновляем на всех формах bot-web-app
                this.updateAllBotWebAppForms();

            }
            setDeviceColorScheme(window.matchMedia("(prefers-color-scheme: dark)"));

        }

    }

    /**
     * ***************************************************************************
     * Подписка на смену схемы устройства: при активной теме со схемой system
     * переключает data-theme вместе с устройством.
     * ***************************************************************************
     */
    static #attachDeviceListener(): void {

        // Повторная подписка не нужна
        if (this.#deviceListenerAttached) return;
        this.#deviceListenerAttached = true;

        const colorSchemeDevice = window.matchMedia("(prefers-color-scheme: dark)");
        colorSchemeDevice?.addEventListener("change", (match: { matches: boolean }) => {

            // Реагируем только на активную тему со схемой system
            const session = LocalStorage.getLastActionSession();
            const current = session?.settings?.user?.themes?.current ?? null;
            if (this.resolveScheme(current) !== "system") return;

            // Переключаем вместе с устройством (без перезаписи сессии)
            this.setAppTheme({ color_scheme: match.matches ? "dark" : "light", update_session: false });

        });

    }

    /**
     * ***************************************************************************
     * Сброс текущей темы на системную (готовая тема «Система»).
     * ***************************************************************************
     */
    static resetCurrentTheme(): void {

        // Сбрасываем тему приложения
        this.setAppTheme({
            theme: { id: "system", name: t("forms.user_setting_decoration.themes.system"), scheme: "system" },
            update_session: true
        });

    }

    /**
     * ***************************************************************************
     * Установить цвет туллбара.
     * ***************************************************************************
     */
    static setColorFromToolbar(): void {

        // Получаем все meta color
        let meta = document.querySelectorAll("meta[name=theme-color]");

        // Создаем временный элемент для вычисления цвета
        const tempDiv = document.createElement('div');
        tempDiv.style.cssText = `background: var(--form-bg)`;
        document.body.appendChild(tempDiv);

        // Вычисляем цвет и удаляем элемент
        const computedColor = getComputedStyle(tempDiv).backgroundColor;
        document.body.removeChild(tempDiv);

        // Применяем цвета
        meta.forEach(m => {
            m.setAttribute("content", computedColor);
        });

    }

    /**
     * ***************************************************************************
     * Обновляем фоны чатов.
     * ***************************************************************************
     */
    static updateChatsCanvasBackground(): void {

        // Получаем сессию из LocalStorage
        let session = LocalStorage.session;

        // Без сессии настройки декораций недоступны — обновлять нечего
        if (!session) return;

        // Получаем все открытые формы posts
        let postsForm = document.querySelectorAll(".cm-form-content.posts");

        // Получаем значение рут переменной
        let root = document.documentElement;
        let styles = getComputedStyle(root);
        let postContentBGPatternColor = styles.getPropertyValue('--post-content-bg-pattern-color');

        // Проходим по формам
        postsForm.forEach(f => {

            // Если фоны чатов включены
            if (session.settings.user.decorations.chat_background.enabled) {

            } else {

                // Канвас (его может не быть в шаблоне формы — пропускаем форму)
                let canvas = f.querySelector<HTMLCanvasElement>("canvas.content-background");
                if (!canvas) return;

                let ctx = canvas.getContext('2d');
                if (!ctx) return;

                ctx.clearRect(0, 0, canvas.width, canvas.height);

            }

        });

    }

    /**
     * ***************************************************************************
     * Определяем тему по сессии пользователя и применяем.
     * ***************************************************************************
     */
    static initialTheme(): void {

        // Сессия
        let session = LocalStorage.getLastActionSession();

        // Активная тема: старые сессии могли хранить тему в прежнем формате —
        // без карты цветов тема считается не выбранной
        const current = session?.settings?.user?.themes?.current ?? null;
        const theme = (current && (current.colors || current.id)) ? current : null;

        // Применяем тему: её цвета и схема (для system — по устройству)
        this.setAppTheme({ theme, update_session: false });

    }

    /**
     * ***************************************************************************
     * Полный JSON активной темы для webapp-приложений: название и полная
     * карта цветов (дефолтные палитры резолвятся по текущей схеме).
     * @returns Данные активной темы.
     * ***************************************************************************
     */
    static getActiveThemeJson(): { name: string | null; colors: Record<string, string> } {

        const session = LocalStorage.getLastActionSession();
        const current = session?.settings?.user?.themes?.current ?? null;

        return {
            name: typeof current?.name === "string" ? current.name : null,
            colors: resolveThemeColors(current)
        };

    }

    /**
     * ***************************************************************************
     * Передаем формам, что цветовая схема сменилась.
     * ***************************************************************************
     */
    static updateAllBotWebAppForms(): void {

        // Получаем все формы
        let forms = FormsRegistry.getOwners<BotApp>("bot-app:");
        if (forms && forms.length > 0) {
            forms.forEach(form => {
                form?.bridge?.sendThemeUpdate();
            })
        }

    }

}
