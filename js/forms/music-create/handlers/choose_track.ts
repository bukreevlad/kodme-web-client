// Импортируем типы
import type { MusicCreate } from "../index.js";

/**
 * ***************************************************************************
 * Выбор аудиофайла: открывает системный выбор и запоминает файл на форме
 * (лейбл показывает имя выбранного файла).
 * @param form - Экземпляр формы.
 * ***************************************************************************
 */
export function chooseTrackHandler(form: MusicCreate): void {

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

        // Название по умолчанию — имя файла без расширения (правится вручную)
        const title = tpl.querySelector<HTMLInputElement>(":scope >.content [name=\"title\"]");
        if (title && !title.value) {
            title.value = file.name.replace(/\.[^.]+$/, "");
        }

    };

    // Открываем системный выбор
    input.click();

}
