// Импортируем типы
import type { TorrentAdd } from "../index.js";

/**
 * ***************************************************************************
 * Выбор .torrent-файла: системный выбор запускается программным кликом
 * по скрытому инпуту (по образцу video-create/choose_video), выбранный
 * файл запоминается в модалке и показывается рядом с кнопкой.
 * @param form - Экземпляр модалки.
 * ***************************************************************************
 */
export function chooseTorrentHandler(form: TorrentAdd): void {

    // Шаблон обязателен: без него слушать нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Инпут выбора файлов входит в шаблон
    const input = tpl.querySelector<HTMLInputElement>(":scope [data-file-input]");
    if (!input) return;

    // Действие выбора файла: чтение напрямую из инпута (event.target
    // типизирован как EventTarget и потребовал бы приведения типов)
    input.onchange = () => {

        const file = input.files?.[0];
        if (!file) return;

        // Запоминаем файл и показываем его имя
        form.file = file;

        const label = tpl.querySelector<HTMLElement>(":scope [data-file-name]");
        if (label) label.textContent = file.name;

    };

    // Открываем системный выбор
    input.click();

}
