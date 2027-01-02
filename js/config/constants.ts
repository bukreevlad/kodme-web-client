// Импортируем utils
import { LocalStorage } from "../utils/local_storage.js";

// Импортируем типы
import type { AttachmentsRaw } from "../utils/messages/attachments.js";
import type { ChannelKind } from "../types/domain.js";

// Получаем параметр Blur из настроек пользователя
const isBlur = () => { return LocalStorage?.session?.settings?.user?.decorations?.blur || false };

// Классы для форм
export const CDM_FORM_CLASSES = () => "bg-[var(--form-bg)] overflow-hidden";
export const CDM_FORM_HEADER_CLASSES = () => `absolute w-full z-10 top-0 left-0 min-h-[var(--form-header-min-height)] border-b border-[var(--border-color)] ${isBlur() ? "bg-[var(--form-bg)]/80 backdrop-blur-[20px]" : "bg-[var(--form-bg)]"}`;
export const CDM_FORM_CONTENT_CLASSES = () => `pt-[var(--form-header-height)] pb-[var(--form-footer-height)]`;

// Карточка-секция внутри контента формы («Размер интерфейса», «Цветовая
// схема», «Акцентный цвет» и т.д.): общий «хром» — отступ, скругление,
// фон. Лэйаут (направление flex, gap, items-center, hover и отступы
// не по умолчанию) задаётся в шаблоне — сюда вынесено только то, что
// повторяется у всех секций без исключения
export const CDM_FORM_SECTION_CLASSES = () => "p-3 rounded-lg bg-[var(--second-bg)]";

// Классы для модалок
// Кольцо — по цвету границы темы (тонкий контур читается и на белом, и на тёмном),
// тень — xl: диалог визуально поднят над формой; радиус 20px (airy-стиль редизайна)
export const CDM_MODAL_CLASSES = () => `relative m-auto max-h-full h-fit max-w-[26rem] ${isBlur() ? "bg-[var(--modal-bg)]/80 backdrop-blur-[20px]" : "bg-[var(--modal-bg)]"} rounded-md shadow-xl ring-1 ring-[var(--border-color)] overflow-hidden`;

// Единая структура модального окна: шапка (заголовок + действие), контент,
// футер (кнопки действий). Все диалоги приложения собираются из этих трёх
// блоков, чтобы выглядеть одинаково; доп. классы навешиваются после вызова
export const CDM_MODAL_HEADER_CLASSES = () => "header flex flex-row gap-2 p-3 items-center justify-between";
export const CDM_MODAL_CONTENT_CLASSES = () => "content w-full flex flex-col p-3 gap-2.5 overflow-y-auto";
// Центрированный контент для «карточных» модалок без шапки (вход, регистрация,
// подтверждение кода): широкие отступы, крупный заголовок по центру
export const CDM_MODAL_CENTERED_CONTENT_CLASSES = () => "content w-full flex flex-col gap-5 p-6 overflow-y-auto";
export const CDM_MODAL_FOOTER_CLASSES = () => "footer flex flex-row gap-2 p-3 border-t border-[var(--border-color)] bg-[var(--second-bg)]/50";

// Единые состояния интерактивных рядов списков (hover/active).
// Вариант для рядов прямо на холсте формы/списка; вариант «поверх карточки» —
// для рядов, у которых фон уже second-bg (они подсвечиваются затемнением).
// Ряды списков оформляются: `item flex flex-row gap-3 p-2.5 items-center
// rounded-lg ... ${hover}` — тот же радиус, что у секционных карточек форм
export const CDM_LIST_ITEM_HOVER = "hover:bg-[var(--second-bg)] active:bg-[var(--second-bg)]";
export const CDM_LIST_ITEM_HOVER_ON_CARD = "hover:bg-[var(--color-black)]/5 active:bg-[var(--color-black)]/10 dark:hover:bg-[var(--color-white)]/10 dark:active:bg-[var(--color-white)]/15";

/**
 * ***************************************************************************
 * Z-лестница слоёв интерфейса.
 *
 * Значения хранятся готовыми строками классов, а не числами: Tailwind
 * собирает классы, сканируя исходники буквально, и конструкция
 * `z-[${N}]` в CSS не попадёт — класс просто исчезнет из сборки.
 *
 * Лестница:
 *
 * | Константа             | Класс      | Что это                          |
 * |-----------------------|------------|----------------------------------|
 * | `OVERLAY_BELOW`       | `z-[-1]`   | затемнение внутри обёртки, под контентом |
 * | `FORM`                | `z-100`    | обёртка формы-экрана             |
 * | `MODAL`               | `z-[1010]` | обёртка диалога                  |
 * | `POPOVER`             | `z-[1110]` | обёртка меню, эмодзи, меню бота  |
 * | `TOAST`               | `z-[9999]` | всплывающие уведомления          |
 *
 * **Почему между 1010 и 1110 ничего нет.** Контент лежит внутри обёртки
 * `z-[1010]`, и та создаёт свой stacking context: внутри обёртки z-index
 * сравнивается только с соседями по этой же обёртке. Поднять слой целиком
 * можно только классом на обёртке (`CDM_Z_INDEX.MODAL`), а не z-index'ом
 * его контента.
 * ***************************************************************************
 */
export const CDM_Z_INDEX = {

    /** Затемнение внутри обёртки — обязано быть под контентом своего слоя. */
    OVERLAY_BELOW: "z-[-1]",

    /** Обёртка формы-экрана — самый нижний слой. */
    FORM: "z-100",

    /** Обёртка диалога — выше любой формы. */
    MODAL: "z-[1010]",

    /** Обёртка поповера — выше диалога: меню открывается поверх окна. */
    POPOVER: "z-[1110]",

    /** Уведомления — `position: fixed`, поэтому выше вообще всего. */
    TOAST: "z-[9999]"

};

// ===========================================================================
// Таймауты запросов к серверу
// ===========================================================================

/**
 * ***************************************************************************
 * Таймауты ws-запросов для `Socket.client.timeout(...)`.
 *
 * Зачем в конфиге: число жило в каждом файле `requests/` и разъезжалось по
 * значению без видимой причины — обычные запросы ждали 5 с, операции с файлами
 * и сообщениями — 10 с, выдача url для загрузки — 30 с, ожидание серверной
 * обработки медиа — 120 с. Теперь все значения собраны в одном месте, и общий
 * таймаут для конкретного события меняется правкой одной строки, а не поиском
 * по сотне файлов.
 *
 * | Константа                       | Мс     | Где применяется                             |
 * |---------------------------------|--------|---------------------------------------------|
 * | `SOCKET_REQUEST_TIMEOUT`        | 5000   | обычные запросы: настройки, чтение, удаление |
 * | `SOCKET_REQUEST_TIMEOUT_HEAVY`  | 10000  | операции с файлами, сообщениями, ботами      |
 * | `SOCKET_REQUEST_TIMEOUT_CAST`   | 18000  | meet-play: добавление трансляции в звонок   |
 * | `SOCKET_REQUEST_TIMEOUT_UPLOAD` | 30000  | выдача url для загрузки файлов и обложек    |
 * | `SOCKET_REQUEST_TIMEOUT_SAVE_ATTACH` | 120000 | save attach: ожидание серверной обработки |
 *
 * Не путать с `defaultAckTimeout` (10000 мс) в `config/socket.js`: это запасной
 * таймаут для событий, у которых не задано своего.
 * ***************************************************************************
 */
export const SOCKET_REQUEST_TIMEOUT = 5000;

/**
 * ***************************************************************************
 * Таймаут для операций, которые сервер считает дольше обычного чтения:
 * работа с файлами облака, пересылка и удаление сообщений, клики по кнопкам
 * ботов, mute всех участников звонка.
 * ***************************************************************************
 */
export const SOCKET_REQUEST_TIMEOUT_HEAVY = 10000;

/**
 * ***************************************************************************
 * Таймаут добавления трансляции в конференцию
 * (meet-play/requests/add_cast_to_meet.js). Стоит особняком от остальных
 * значений: это не «тяжёлая операция», а эндпоинт, для которого 10000 мс
 * не хватало, поэтому и вынесен отдельно.
 * ***************************************************************************
 */
export const SOCKET_REQUEST_TIMEOUT_CAST = 18000;

/**
 * ***************************************************************************
 * Таймаут получения url для загрузки (аватары, обложки, вложения, файлы
 * облака). Сервер успевает подготовить presigned-ссылку, поэтому запас
 * заметно больше, чем у обычных запросов.
 * ***************************************************************************
 */
export const SOCKET_REQUEST_TIMEOUT_UPLOAD = 30000;

/**
 * ***************************************************************************
 * Таймаут запроса `save attach`: сервер проверяет оригинал и ждёт результат
 * его обработки (не дольше 100 с — `media_processing.timeout_seconds`).
 * Клиент ждёт дольше, чтобы при равных таймаутах первым успел ответить
 * сервер со своей причиной.
 * ***************************************************************************
 */
export const SOCKET_REQUEST_TIMEOUT_SAVE_ATTACH = 120000;

/**
 * ***************************************************************************
 * Ширины локальных превью (blob-превью в черновике и ленте — только для
 * мгновенного показа, в S3 не уходят). Значения обязаны совпадать с
 * серверными `media_processing.media.thumbnail_sizes`.
 * ***************************************************************************
 */
export const MEDIA_THUMBNAIL_SIZES = [400, 800, 1200];

/**
 * ***************************************************************************
 * Точек в локальной осциллограмме (мгновенный показ). Значение обязано
 * совпадать с серверным `media_processing.media.wave_form_points`.
 * ***************************************************************************
 */
export const MEDIA_WAVE_FORM_POINTS = 60;

// Типы файлов и белый список расширений здесь больше не живут: единый
// справочник — `config/file_types.ts`, приходящий по сети при авторизации
// (поле `server_data.file_types`, см. `config/limits.ts`).
//
// Причина переезда: списки `AUDIO_MIMES` / `VIDEO_MIMES` / `IMAGE_MIMES`
// содержали пять MIME для изображений, поэтому `.bmp`, `.avif`, `.heic`,
// `.tiff`, `.ico` считались не изображениями — вложение такого типа не
// отрисовывалось вообще. Подробности в шапке `config/file_types.ts`.

// Размер одной страницы медиа во вкладках профиля канала.
// Сервер по умолчанию отдаёт 50, потолок — 300.
export const CHANNEL_PROFILE_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле вкладки профиля (мс).
// OverlayScrollbars шлёт scroll на каждый тик прокрутки — десятки раз в
// секунду; без ограничения на длинном списке это десятки перерасчётов
// раскладки в секунду впустую
export const CHANNEL_PROFILE_SCROLL_THROTTLE_MS = 150;

// Сколько элементов списка должно остаться «за краем» экрана, чтобы
// догружать следующую страницу. Обратное от старого `above < 15 / below < 15`
export const CHANNEL_PROFILE_LOAD_AHEAD = 15;

// Размер одной страницы результатов поиска.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..100
export const SEARCH_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле вкладки поиска (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки
export const SEARCH_SCROLL_THROTTLE_MS = 150;

// Сколько элементов списка поиска должно остаться «за краем» экрана,
// чтобы догружать следующую страницу
export const SEARCH_LOAD_AHEAD = 15;

// Троттлинг проверки догрузки при скролле вкладок облака (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const CLOUD_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до нижней границы viewport начинать догрузку
// страницы облака. Список облака только догружается вниз (prev нет),
// поэтому проверяется только последний элемент списка
export const CLOUD_LOAD_AHEAD = 15;

// Размер одной страницы списка трансляций.
// Сервер ограничивает offset диапазоном 1..100
export const BROADCASTS_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка трансляций (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const BROADCASTS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «новые сверху»: у верхней границы догружаются новые записи
// (next), у нижней — старые (prev). Проверяются только первый и последний
// элементы списка, а не все дети
export const BROADCASTS_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка контактов.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..100
export const CONTACTS_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка контактов (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const CONTACTS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const CONTACTS_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка конференций.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..100
export const MEETS_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка конференций (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const MEETS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const MEETS_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка тем оформления.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..100
export const THEMES_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка тем (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const THEMES_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const THEMES_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка участников канала.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..100
export const MEMBERS_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка участников (мс).
// Те же причины, что у THEMES_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const MEMBERS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка участников начинать догрузку (px).
// Список «старые сверху, новые снизу» (порядок по id участника),
// проверяются только первый и последний элементы
export const MEMBERS_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка паков стикеров.
// Сервер по умолчанию отдаёт 50 и ограничивает limit диапазоном 1..100
export const STICKERS_PAGE_SIZE = 50;

// Троттлинг проверки догрузки при скролле списка паков (мс).
// Те же причины, что у THEMES_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const STICKERS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до нижней границы списка паков начинать догрузку (px).
// Пагинация паков — простая offset-подгрузка «вниз» (новые страницы),
// направления prev у неё нет
export const STICKERS_LOAD_AHEAD_PX = 250;

// Формат стикеров. Числовые лимиты (размер файла, сторона изображения,
// стикеров в паке, длины названия/описания) живут в `config/limits.ts`
export const STICKERS_ALLOWED_EXTENSION = ".webp"; // формат файла — только WEBP
export const STICKERS_ALLOWED_MIME = "image/webp"; // MIME файла — только WEBP

// Размер одной страницы списка приглашений трансляции.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..300
export const BROADCAST_INVITES_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка приглашений (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const BROADCAST_INVITES_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const BROADCAST_INVITES_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка приглашений канала.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..300
export const CHANNEL_INVITES_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка приглашений (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const CHANNEL_INVITES_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const CHANNEL_INVITES_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка приглашений конференции.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..300
export const MEET_INVITES_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка приглашений (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const MEET_INVITES_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const MEET_INVITES_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка приглашений торрента.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..300
export const TORRENT_INVITES_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка приглашений (мс).
export const TORRENT_INVITES_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next)
export const TORRENT_INVITES_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка модераторов группы.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..100
export const GROUP_MODERATORS_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка модераторов (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const GROUP_MODERATORS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const GROUP_MODERATORS_LOAD_AHEAD_PX = 250;

// Размер одной страницы журнала модерации.
// Сервер по умолчанию отдаёт 50 и ограничивает limit диапазоном 1..100
export const GROUP_MODERATION_LOG_PAGE_SIZE = 50;

// Троттлинг проверки догрузки при скролле журнала модерации (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const GROUP_MODERATION_LOG_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Журнал выдаётся свежими первыми и догружается вниз (старые записи):
// проверяются только последний элемент списка и нижняя граница вьюпорта
export const GROUP_MODERATION_LOG_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка тем группы.
// Сервер по умолчанию отдаёт 35 и ограничивает offset диапазоном 1..100
export const GROUP_TOPICS_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка тем (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const GROUP_TOPICS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые записи (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const GROUP_TOPICS_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка сессий (устройств).
// Сервер по умолчанию отдаёт 35; direction/cursor/offset принимаются,
// диапазон не ограничен
export const USER_DEVICES_PAGE_SIZE = 35;

// Троттлинг проверки догрузки при скролле списка сессий (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const USER_DEVICES_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые сессии (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const USER_DEVICES_LOAD_AHEAD_PX = 250;

// Размер одной страницы списка папок.
// Сервер по умолчанию отдаёт 50 и ограничивает offset диапазоном 1..100;
// значение совпадает с прежним «первой страницей без аргументов»
export const MAIN_FOLDERS_PAGE_SIZE = 50;

// Троттлинг проверки догрузки при скролле списка папок (мс).
// Те же причины, что у CHANNEL_PROFILE_SCROLL_THROTTLE_MS: OverlayScrollbars
// шлёт scroll на каждый тик прокрутки — десятки раз в секунду
export const MAIN_FOLDERS_SCROLL_THROTTLE_MS = 150;

// За сколько пикселей до края списка начинать догрузку (px).
// Список «старые сверху, новые снизу»: у верхней границы догружаются
// старые папки (prev), у нижней — новые (next). Проверяются только
// первый и последний элементы списка, а не все дети
export const MAIN_FOLDERS_LOAD_AHEAD_PX = 250;

// Типы реакций
export const MESSAGES_REACTIONS = ["👍", "👎", "❤️", "🔥", "🎉", "🤩", "😱", "😁", "😢", "💩", "🤮", "🥰", "🤯", "🤔", "🤬", "👏"];

// Типы интерактивных элементов в сообщении
export const MESSAGES_INTERACTIVE_ELEMENTS = "a, button, .item.image, .item.video, .item.video-note, .item.audio, .item.audio-note, .item.document, .reply-wrap, comments, img.sticker";

// Максимальный размер окна сообщений чата: столько сообщений держим в Store и в DOM.
// При превышении окно обрезается с противоположного края (разделители пересобираются).
export const MESSAGES_WINDOW_SIZE = 300;

// Размер одной «страницы» истории при подгрузке сообщений (должен совпадать с серверным default)
export const MESSAGES_HISTORY_PAGE_SIZE = 35;

// Сколько последних сообщений подгружаем при подключении к чату (хвост)
export const MESSAGES_LATEST_TAIL = 40;

// Верхний потолок одной страницы истории (сервер отдаёт максимум 100)
export const MESSAGES_HISTORY_MAX_PAGE_SIZE = 100;

// Размер одной «страницы» комментариев при подгрузке (должен совпадать с серверным default)
export const COMMENTS_PAGE_SIZE = 35;

// Максимальный размер окна комментариев: столько строк держим в Store и в DOM.
// При превышении окно обрезается с противоположного края (разделители пересобираются)
export const COMMENTS_WINDOW_SIZE = 300;

// Лимиты сообщений (длина текста, число вложений, размер файла) здесь больше
// не живут: единственный источник — секция `limits` в настройках сервера,
// клиент получает её при авторизации (см. `config/limits.ts`).

// Максимальное время записи видео заметки
export const MESSAGE_MAX_RECORDING_VIDEO_NOTE_MS = 30000;

// Максимальное время записи голосового сообщения (у видео заметки лимит был, у голосового — нет)
export const MESSAGE_MAX_RECORDING_AUDIO_NOTE_MS = 30000;

// ===========================================================================
// Звонки (форма Call — LiveKit)
// ===========================================================================

// Лимит ожидания ответа на звонок (мс). Если за это время звонок не начался —
// форма закрывается с сообщением «Абонент не ответил» (и приглашённый сам
// отклоняет входящий звонок по этому же таймеру)
export const CALL_NO_ANSWER_TIMEOUT = 45000;

// Отступ плашки «я» от краёв рабочей области в px. Должен совпадать со
// значением --call-tile-inset (0.75rem = 12px) из css/forms/call.css, потому
// что сдвиг отсчитывается от прижатого к углу положения плашки
export const CALL_TILE_INSET = 12;

// Потолок колонок в сетке звонка: на четыре ряда экран уже перестаёт быть
// читаемым, дальше плитки превращаются в мозаику
export const CALL_MAX_GRID_COLUMNS = 4;

// Минимально удобный размер плитки в сетке (px). Колонки подбираются так,
// чтобы каждая плитка оставалась крупнее этого значения: на телефоне в
// портрете это даёт две колонки, в альбомной ориентации — три-четыре
export const CALL_MIN_TILE_PX = 120;

// Зазор между плитками сетки (px), участвует в расчёте колонок. Должен
// совпадать с gap сетки в css/forms/call.css
export const CALL_GRID_GAP = 8;

// Минимальное смещение плашки «я» (px), после которого жест считается
// перетаскиванием, а не кликом
export const CALL_TILE_DRAG_THRESHOLD = 6;

// Регулярки для оформления
export const MESSAGES_TEXT_BOLD_REGEX = /\*\*(.*?)\*\*/gm;
export const MESSAGES_TEXT_CURSIVE_REGEX = /\_\_(.*?)\_\_/gm;
export const MESSAGES_TEXT_STRIKE_REGEX = /\~\~(.*?)\~\~/gm;
export const MESSAGES_TEXT_HIDDEN_REGEX = /\|\|(.*?)\|\|/gm;

// Регулярка для mentions
export const MESSAGES_MENTIONS_REGEX = /(?:^|\s)@([a-zA-Z0-9_]{3,32})(?:\/([a-zA-Z0-9_]{1,32}))?(?![\w@.])/; // Не должен быть /gm чтобы не ломать поиск

// Регулярка для botCommand
export const MESSAGES_BOT_COMMAND_REGEX = /^\/(?:@(?<bot>[a-zA-Z0-9_]{3,28}_bot)\s+)?(?<command>[a-zA-Z0-9_]+)(?:\s+(?<args>.*))?$/u;

// Регулярка для ссылок
export const MESSAGES_LINKS_REGEX = /(?:\[(?<text>[^\]]+)\]\((?<url>(?:https?:\/\/)?(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}(?::\d{1,5})?(?:\/[^\s)]*)?)\))|(?<![\p{L}\p{N}@])((?:https?:\/\/)?(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}(?::\d{1,5})?(?:\/[^\s]*)?)(?![\p{L}\p{N}])/gum;

// Регулярка для hashtags
export const MESSAGES_HASHTAG_REGEX = /(?:^|\s)#[\p{L}\p{N}_]{1,256}/gu;

// Моноширинный блок кода
export const MESSAGES_PRE_REGEX = /```(\w+)?\s*\n?([\s\S]*?)\n?```/gm;

// Моноширинный текст
export const MESSAGES_TEXT_CODE_REGEX = /`([^`]+)`(?!`)/gm;

// Цитата
export const MESSAGES_BLOCK_QUOTE_REGEX = /^(?:\>|&gt;) (.*?$){0,}/gm;

// Правила MarkdownIt которые отключаются для пользователей
export const MARKDOWN_RULES_DISABLED_FOR_USER = [
    //"heading",        // Заголовки (#)
    "lheading",       // Заголовки с подчёркиванием (===)
    "hr",             // Горизонтальные линии (---)
    "list",           // Списки (нумерованные и маркированные)
    "reference",      // Ссылки в виде сносок
    "table",          // Таблицы
    "code",           // Блоки кода (но мы оставим fence для ```, если нужно)
    "image",          // Изображения (![alt](url))
    "entity",         // HTML-entities (&copy;)
    "replacements",   // Типографские замены (если typographer: true)
    "smartquotes",    // Умные кавычки
];

// Правила MarkdownIt которые отключаются для ботов
export const MARKDOWN_RULES_DISABLED_FOR_BOT = [
    "reference",      // Ссылки в виде сносок
    "image",          // Изображения (![alt](url))
    "entity",         // HTML-entities (&copy;)
    "replacements",   // Типографские замены (если typographer: true)
    "smartquotes",    // Умные кавычки
];

// Определение только Emoji в тексте
export const MESSAGES_RENDER_ONLY_EMOJI = /^(?!.*[\p{L}\p{N}])[\p{Extended_Pictographic}\u200d\uFE0F]{1,3}$/u;

/**
 * Временное (черновое) сообщение: заглушка для оптимистичного рендера до
 * ответа сервера. Пустые/нулевые поля — значения по умолчанию, вызывающий
 * код их переопределяет через spread (`{ ...TEMP_MESSAGE, ... }`).
 */
export interface TempMessage {

    /** Id (uuid v7 создаётся на клиенте). */
    id: string;

    /** Id автора. */
    author_id: string;

    /** URL аватара автора. */
    avatar_host_url: string;

    /** Отображаемое имя автора. */
    display_name: string;

    /** Id канала/диалога. */
    channel_id: string;

    /** Тип канала. */
    channel_kind: ChannelKind | null;

    /** Текст сообщения. */
    text: string | null;

    /** Id сообщения, на которое отвечаем. */
    reply_to_message_id: string | null;

    /** Сообщение-ответ целиком (форма — из стора, до ответа сервера null). */
    reply_to_message: unknown;

    /** Время создания (ISO). */
    created_at: string;

    /** Время редактирования (ISO) или null. */
    edited_at: string | null;

    /** Закреплено ли. */
    pinned: boolean;

    /** Id документа стикера или null. */
    sticker_document_id: string | null;

    /** Id набора стикера или null. */
    sticker_pak_id: string | null;

    /** Токен на чтение файла стикера или null. */
    sticker: string | null;

    /** Кнопки бота или null. */
    buttons: unknown;

    /** Флаг «временное» — уходит в очередь и не хранится на сервере. */
    is_temporary: boolean;

    /** Ожидает ответа сервера. */
    is_pending: boolean;

    /** Ошибка отправки (показываем повтор). */
    is_error_sending: boolean;

    /** Удалено. */
    is_deleted: boolean;

    /** Id пересланного сообщения или null. */
    forwarded_message_id: string | null;

    /** Отправлено ботом. */
    is_bot: boolean;

    /** Количество комментариев. */
    count_comments: number;

    /** Реакции (заполняет сервер после отправки). */
    reactions: unknown[];

    /** Вложения: массив или объект-мап (локальная форма temp-сообщения). */
    attachments: AttachmentsRaw;

    /** Аватары комментариев. */
    avatars_comments: unknown[];

}

// Временное сообщение
export const TEMP_MESSAGE: TempMessage = {
    id: "",
    author_id: "",
    avatar_host_url: "",
    display_name: "",
    channel_id: "",
    channel_kind: null,
    text: null,
    reply_to_message_id: null,
    reply_to_message: null,
    created_at: "",
    edited_at: null,
    pinned: false,
    sticker_document_id: null,
    sticker_pak_id: null,
    sticker: null,
    buttons: null,
    is_temporary: true,
    is_pending: false,
    is_error_sending: false,
    is_deleted: false,
    forwarded_message_id: null,
    is_bot: false,
    count_comments: 0,
    reactions: [],
    attachments: [],
    avatars_comments: []
};

// Фоны для чатов
export const CHAT_BACKGROUNDS = [
    "pattern_lebedev.svg",
    "pattern_moscow.svg",
    "pattern_nature.svg",
    "pattern_neon.svg",
    "pattern_new_year.svg",
    "pattern_space.svg",
]

// Пресеты акцентного цвета интерфейса. Пустой color означает «цвет из темы»,
// остальные значения подставляются в CSS-переменную --color-brand.
// Цвета приглушённые (пастельные): насыщенность снижена на ~30% от чистых
// пигментов, яркость не выше исходной — чтобы акцент был спокойным, а кнопки
// с белым текстом сохранили контраст.
export const BRAND_COLORS = [
    { id: "default", color: "" },
    { id: "green", color: "#4BB148" },
    { id: "lime", color: "#7FAE37" },
    { id: "orange", color: "#CF7E4A" },
    { id: "red", color: "#BB6158" },
    { id: "purple", color: "#805DD0" },
    { id: "pink", color: "#CE5591" },
    { id: "teal", color: "#37A498" },
    { id: "gray", color: "#6b7280" },
]
