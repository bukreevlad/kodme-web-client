// Импортируем типы
import type { VideoCreate } from "../index.js";

/**
 * ***************************************************************************
 * Выбор файла видео: открывает системный выбор файла и запоминает файл
 * на форме (лейбл показывает имя выбранного файла).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function chooseVideoHandler(form: VideoCreate): void {

    // Без шаблона выбирать нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Инпут выбора файлов входит в шаблон
    const input = tpl.querySelector<HTMLInputElement>(":scope >.content [data-file-input]");
    if (!input) return;

    // Действие выбора файла: чтение напрямую из инпута (event.target
    // типизирован как EventTarget и потребовал бы приведения типов)
    input.onchange = () => {

        const file = input.files?.[0];
        if (!file) return;

        // Запоминаем файл и показываем его имя
        form.file = file;

        const label = tpl.querySelector<HTMLElement>(":scope >.content [data-file-name]");
        if (label) label.textContent = file.name;

    };

    // Открываем системный выбор
    input.click();

}
