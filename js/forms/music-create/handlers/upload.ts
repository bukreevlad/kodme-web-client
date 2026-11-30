// Импортируем utils
import { Logger } from "../../../utils/logs/logger.js";
import { getErrorMessage } from "../../../utils/helpers/error_util.js";
import { parseError } from "../../../utils/network/parse_error.js";
import { resolveMimeType, validateFile } from "../../../utils/validation/file_validator.js";
import { getKindByExtension } from "../../../config/file_types.js";
import { buildLocalMediaMetadata } from "../../../utils/media/local_media_metadata.js";
import { uploadDerivedAssets, matchBlobsToTargets } from "../../../utils/media/upload_derived_assets.js";
import { FormsRegistry } from "../../../core/managers/forms_registry.js";

// Импортируем components
import { ProgressIndicator } from "../../../components/progress.js";
import { Toast } from "../../../components/toast.js";

// Импортируем requests
import { getUploadUrlRequest } from "../requests/get_upload_url.js";
import { saveTrackRequest } from "../requests/save.js";

// Импортируем functions
import { updateEmptyState } from "../../music/functions/update_empty_state.js";
import { onTabSwitchHandler } from "../../music/handlers/on_tab_switch.js";

// Импортируем типы
import type { MusicCreate } from "../index.js";
import type { MusicStoreAddOptions, MusicTrack } from "../../music/types.js";
import type { Music } from "../../music/index.js";
import { t } from "../../../utils/i18n/index.js";

// Формы с идущей загрузкой: защита от повторного запуска по двойному тапу
const uploading = new WeakSet<MusicCreate>();

/**
 * ***************************************************************************
 * Загрузка трека: выбор файла → пре-подписанный URL → оригинал в S3
 * (с прогрессом) → завершение на сервере (документ + запись библиотеки).
 *
 * Форма закрывается сразу после старта: трек появляется в списке раздела
 * временной строкой с лоадером на обложке (метадата — из локальной
 * обработки файла, как в вложениях сообщений) и заменяется реальной
 * записью по завершении.
 *
 * Теги, обложка, длительность и волна создаются сервером после save.
 * @param form - Экземпляр формы.
 * @returns Promise без значения.
 * ***************************************************************************
 */
export async function uploadHandler(form: MusicCreate): Promise<void> {

    // Без шаблона сохранять нечего
    const tpl = form.tpl;
    if (!tpl) return;

    // Устанавливаем элементы
    const title = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="title"]`);
    const artist = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="artist"]`);
    const isPublic = tpl.querySelector<HTMLInputElement>(`:scope >.content [name="is-public"]`);

    // Поля обязаны входить в шаблон — иначе сохранять и подсвечивать нечего
    if (!title || !artist || !isPublic) return;

    // Загрузка уже идёт — повторный запуск не строим (дубликаты треков)
    if (uploading.has(form)) return;
    uploading.add(form);

    // Флаг, что тост уже показан
    let isToastShown = false;

    // Форма раздела «Музыка»: в её список уходит временная строка
    const musicForm = FormsRegistry.getOwner<Music>("music");

    // Временная строка идущей загрузки и её лоадеры
    const tempId = crypto.randomUUID();
    let tempAdded = false;
    const indicators: ProgressIndicator[] = [];

    /**
     * **************************************************************************
     * Убрать временную строку и её лоадеры (загрузка не состоялась либо
     * строка заменяется реальной записью).
     * **************************************************************************
     */
    function dropTempCard(): void {

        indicators.forEach((indicator) => indicator.destroy());
        indicators.length = 0;

        if (tempAdded && musicForm) {
            musicForm.trackStore.remove(tempId);
            updateEmptyState(musicForm, "tracks");
            tempAdded = false;
        }

    }

    try {

        // Файл обязателен
        if (!form.file) {
            Toast.error(t("forms.music_create.toasts.file_required"));
            return;
        }

        // Файл живёт в инпуте формы, а форма закрывается до конца загрузки —
        // работаем с захваченной ссылкой (инпут удаляется вместе с шаблоном)
        const file = form.file;

        // Клиентская проверка файла до загрузки: расширение в white-листе,
        // размер, согласованность mime с расширением
        const validation = validateFile(file);
        if (!validation.isValid) {
            if (validation.code === "file_too_large") Toast.error(t("api.errors.file_too_large"));
            else if (validation.code === "invalid_mime") Toast.error(t("api.errors.invalid_mime"));
            else Toast.error(t("api.errors.invalid_extension"));
            return;
        }

        // Файл обязан быть аудио: kind определяется расширением
        if (getKindByExtension(file) !== "audio") {
            Toast.error(t("forms.music_create.toasts.file_required"));
            return;
        }

        // Название обязательно
        if (!title.value) {
            title.classList.add("invalid");
            Toast.error(t("forms.music_create.toasts.name_required"));
            return;
        }

        // Локальная метадата файла: обложка, теги и длительность
        // обрабатываются клиентом — как в вложениях сообщений
        const localMeta = await buildLocalMediaMetadata(file);

        // Временная строка сразу в список: файл виден в разделе до конца
        // загрузки, лоадер — на его обложке
        if (musicForm) {

            musicForm.tabs?.activateTab("tracks");
            void onTabSwitchHandler(musicForm, "tracks");

            if (musicForm.tracksState.isFirstLoaded) {

                const tempTrack: MusicTrack = {
                    id: tempId,
                    title: title.value,
                    artist: artist.value.trim() || null,
                    is_public: isPublic.checked,
                    is_pending: true,
                    file: {
                        id: tempId,
                        mime_type: resolveMimeType(file),
                        size: file.size,
                        metadata: {
                            tags: localMeta.tags ?? null,
                            thumbnails: (localMeta.thumbnails ?? []).map((thumb) => ({ ...thumb })),
                            original: { duration: localMeta.original?.duration ?? null }
                        }
                    }
                };

                // Опции добавления: направление уходит в стор и дальше — в строку
                const addOptions: MusicStoreAddOptions = { direction: "next" };
                musicForm.trackStore.add(tempTrack, addOptions);
                updateEmptyState(musicForm, "tracks");
                tempAdded = true;

                // Лоадеры поверх обложки каждой DOM-копии строки
                for (const element of musicForm.trackStore.getDomElements(tempId)) {
                    const wrap = element.querySelector<HTMLElement>(":scope [data-progress-wrap]");
                    if (!wrap) continue;
                    const indicator = new ProgressIndicator({ width: "100%" });
                    wrap.appendChild(indicator.getElement());
                    indicator.setProcessing();
                    indicators.push(indicator);
                }

            }

        }

        // Форма больше не нужна: ход загрузки виден в списке раздела
        form.modal?.close();

        // Пре-подписанный URL для загрузки оригинала в S3
        const uploadUrl = await getUploadUrlRequest({
            file_name: file.name,
            // MIME и размер обязательны: сервер сверяет MIME с расширением,
            // а размер подписывается в POST policy
            mime_type: resolveMimeType(file),
            size: file.size
        });

        // Грузим только оригинал: теги, обложку, длительность и волну
        // создаёт сервер после save
        await uploadDerivedAssets({
            request: uploadUrl.data,
            blobs: matchBlobsToTargets(uploadUrl.data.targets, [
                { kind: "original", blob: file, mime_type: resolveMimeType(file) }
            ]),
            onProgress: ({ percent }) => {
                indicators.forEach((indicator) => indicator.update(percent));
            }
        });

        // Загрузка в S3 завершена — сервер обрабатывает файл
        indicators.forEach((indicator) => indicator.setProcessing());

        // Завершение загрузки: документ + запись библиотеки
        const response = await saveTrackRequest({
            document_id: uploadUrl.data.document_id,
            title: title.value,
            // Пустой исполнитель — сервер возьмёт тег artist из файла
            artist: artist.value.trim(),
            is_public: isPublic.checked
        });

        // Ответ без записи — сервер отклонил: показываем ошибку
        if (!response.status || !response.data) {
            dropTempCard();
            Toast.error(t("forms.music_create.toasts.upload_error"));
            return;
        }

        // Лоадеры пропадают, временная строка заменяется реальной записью
        dropTempCard();
        if (musicForm) {

            if (musicForm.tracksState.isFirstLoaded) {

                // Опции добавления: направление уходит в стор и дальше — в строку
                const addOptions: MusicStoreAddOptions = { direction: "next" };
                musicForm.trackStore.add(response.data, addOptions);
                updateEmptyState(musicForm, "tracks");

            }

        }

        // Toast
        Toast.success(t("forms.music_create.toasts.success_create"));

    } catch (error) {
        Logger.error(error);

        // Загрузка не состоялась — временная строка с лоадерами убирается
        dropTempCard();

        // Разбор ошибки: имя вида TITLE_REQUIRED лежит в message формата «ИМЯ :: код»
        const message = getErrorMessage(error);
        const info = parseError(error);

        // Название обязательно
        if (message.includes("TITLE_REQUIRED")) {
            title.classList.add("invalid");
            Toast.error(t("forms.music_create.toasts.name_required"));
            isToastShown = true;
        }

        // Название не подходит по формату
        if (message.includes("INVALID_TITLE")) {
            title.classList.add("invalid");
            Toast.error(t("forms.music_create.toasts.name_invalid"));
            isToastShown = true;
        }

        // Исполнитель не подходит по формату
        if (message.includes("INVALID_ARTIST")) {
            artist.classList.add("invalid");
            Toast.error(t("forms.music_create.toasts.artist_invalid"));
            isToastShown = true;
        }

        // Хранилище отклонило запрос (400 от S3)
        if (info.code === "UPLOAD_REJECTED") {
            Toast.error(t("api.errors.upload_rejected"));
            isToastShown = true;
        }

        // Файл оказался не аудио
        if (message.includes("FILE_KIND_UNSUPPORTED")) {
            Toast.error(t("forms.music_create.toasts.file_required"));
            isToastShown = true;
        }

        // Прочая ошибка сервера
        if (!isToastShown) {
            Toast.error(t("forms.music_create.toasts.upload_error"));
        }

    } finally {

        // Снимаем защиту от повторного запуска
        uploading.delete(form);

    }

}
