import { addDays, toDateOnly } from "@/shared/format";
import type {
  AuditEntry,
  Category,
  DemoEvent,
  DemoNotification,
  DemoState,
  DemoUser,
  EventComment,
  Reaction,
  Registration,
} from "@/demo/types";

function buildCategory(
  id: string,
  name: string,
  description: string,
  memberCanCreate: boolean,
  memberCanPublish: boolean,
  moderationRequired: boolean,
): Category {
  return {
    id,
    name,
    description,
    createRoles: memberCanCreate ? ["OWNER", "ADMIN", "MEMBER"] : ["OWNER", "ADMIN"],
    publishRoles: memberCanPublish ? ["OWNER", "ADMIN", "MEMBER"] : ["OWNER", "ADMIN"],
    moderationRequired,
  };
}

export function createSeedState(now: Date = new Date()): DemoState {
  const iso = (daysAgo: number, hoursAgo = 0, minutesAgo = 0): string =>
    new Date(now.getTime() - daysAgo * 86_400_000 - hoursAgo * 3_600_000 - minutesAgo * 60_000).toISOString();
  const dateFromNow = (days: number): string => toDateOnly(addDays(now, days));
  let auditSeq = 0;
  let notificationSeq = 0;

  const users: DemoUser[] = [
    {
      id: "u-owner",
      discordId: "417283650194821120",
      username: "artem",
      displayName: "Артём",
      role: "OWNER",
      bio: "Основатель 2DIV. Собираю людей на турниры и кооп-вечера, редко сплю в дни запусков.",
      avatarColor: "#3ecf8e",
      notificationsEnabled: true,
      createdAt: iso(360),
    },
    {
      id: "u-admin",
      discordId: "528394761029384756",
      username: "lera",
      displayName: "Лера",
      role: "ADMIN",
      bio: "Организую турниры и слежу за порядком в чате. Пишите, если нужна помощь с ивентом.",
      avatarColor: "#8b9cf7",
      notificationsEnabled: true,
      createdAt: iso(320),
    },
    {
      id: "u-member",
      discordId: "639405872130495867",
      username: "nikita",
      displayName: "Никита",
      role: "MEMBER",
      bio: "Играю в Valorant и иногда выигрываю. Люблю кооп-хорроры и странные челленджи.",
      avatarColor: "#e8a15c",
      notificationsEnabled: true,
      createdAt: iso(240),
    },
    {
      id: "u-dasha",
      discordId: "748196327405182934",
      username: "dasha",
      displayName: "Даша",
      role: "MEMBER",
      bio: "Рисую по вечерам и собираю команды на турниры.",
      avatarColor: "#e27d9b",
      notificationsEnabled: true,
      createdAt: iso(230),
    },
    {
      id: "u-maxim",
      discordId: "812947563018273645",
      username: "maxim",
      displayName: "Максим",
      role: "MEMBER",
      bio: "Кастомки, квизы и всё, где можно подискутировать.",
      avatarColor: "#5fb3d4",
      notificationsEnabled: true,
      createdAt: iso(200),
    },
    {
      id: "u-sonya",
      discordId: "903847561029384756",
      username: "sonya",
      displayName: "Соня",
      role: "MEMBER",
      bio: "Люблю уютные кооп-вечера и мемы про снег.",
      avatarColor: "#c39be8",
      notificationsEnabled: true,
      createdAt: iso(180),
    },
    {
      id: "u-igor",
      discordId: "194857362910283746",
      username: "igor",
      displayName: "Игорь",
      role: "MEMBER",
      bio: "Новичок в сообществе, но уже готов ко всем кастомкам.",
      avatarColor: "#d6b55f",
      notificationsEnabled: true,
      createdAt: iso(50),
    },
    {
      id: "u-kirill",
      discordId: "285736491028374651",
      username: "kirill",
      displayName: "Кирилл",
      role: "MEMBER",
      bio: "Отвечаю за саппорт и плохие шутки в голосовом чате.",
      avatarColor: "#6fbf9a",
      notificationsEnabled: true,
      createdAt: iso(40),
    },
  ];

  const categories: Category[] = [
    buildCategory(
      "cat-tournaments",
      "Турниры",
      "Соревновательные ивенты с сеткой, командами и призами.",
      true,
      true,
      false,
    ),
    buildCategory(
      "cat-game-nights",
      "Игровые вечера",
      "Совместные катки, кастомки и кооп-забеги без соревновательного давления.",
      true,
      true,
      false,
    ),
    buildCategory(
      "cat-competitions",
      "Конкурсы",
      "Творческие конкурсы среди участников сообщества. Публикация после проверки.",
      true,
      false,
      true,
    ),
    buildCategory(
      "cat-meetings",
      "Встречи сообщества",
      "Знакомства, созвоны и общие сборы. Публикация после проверки.",
      true,
      false,
      true,
    ),
    buildCategory(
      "cat-quiz",
      "Квизы",
      "Интеллектуальные вечера и викторины. Создают только администраторы.",
      false,
      false,
      false,
    ),
  ];

  const events: DemoEvent[] = [
    {
      id: "ev-valorant",
      title: "Зимний турнир по Valorant",
      description:
        "Собираем команды 5×5 на зимний кубок сообщества.\n\nФормат: double elimination, матчи Bo1 до полуфинала и Bo3 в финале. Сервер и голосовой канал выдадим в день турнира. Призовой фонд — символический кубок в профиле канала и вечная слава.\n\nПеред регистрацией убедитесь, что у вас стабильный интернет и вы сможете провести весь вечер в игре. Если не хватает человека в команду — укажите это в комментариях, поможем собрать состав.",
      categoryId: "cat-tournaments",
      authorId: "u-admin",
      image: "/demo/covers/winter-cup.svg",
      date: dateFromNow(8),
      time: "19:00",
      registrationEnabled: true,
      registrationLimit: 16,
      registrationFields: [
        { id: "f-riot", label: "Riot ID", type: "SHORT_TEXT", required: true },
        {
          id: "f-rank",
          label: "Ваш ранг",
          type: "SELECT",
          required: true,
          options: ["Iron–Silver", "Gold–Platinum", "Diamond и выше"],
        },
        { id: "f-team", label: "Название команды", type: "SHORT_TEXT", required: false },
        { id: "f-ready", label: "Готовы играть весь вечер?", type: "YES_NO", required: true },
      ],
      status: "PUBLISHED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(18),
      updatedAt: iso(17),
      publishedAt: iso(17),
      completedAt: null,
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(1, 2),
    },
    {
      id: "ev-coop",
      title: "Кооп-вечер: прохождение Lethal Company",
      description:
        "Идём на первую луну большим составом и пытаемся не потерять всех по дороге к квоте.\n\nСпойлеров не будет: маршрут выбираем на месте. Достаточно базового микрофона и готовности смеяться над чужими ошибками. Сбор в голосовом канале «Кооп-вечер» за 10 минут до старта.",
      categoryId: "cat-game-nights",
      authorId: "u-member",
      image: "/demo/covers/coop-night.svg",
      date: dateFromNow(4),
      time: "20:30",
      registrationEnabled: true,
      registrationLimit: 6,
      registrationFields: [
        {
          id: "f-nick",
          label: "Как к вам обращаться?",
          type: "DISCORD_AUTOFILL",
          required: true,
          autofill: "displayName",
        },
        { id: "f-mic", label: "Есть рабочий микрофон?", type: "YES_NO", required: true },
        {
          id: "f-exp",
          label: "Опыт в Lethal Company",
          type: "RADIO",
          required: true,
          options: ["Новичок", "Уже выживал", "Знаю все ловушки"],
        },
        { id: "f-notes", label: "Что стоит взять с собой?", type: "LONG_TEXT", required: false },
      ],
      status: "PUBLISHED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(15),
      updatedAt: iso(14),
      publishedAt: iso(14),
      completedAt: null,
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(0, 5),
    },
    {
      id: "ev-competition",
      title: "Конкурс зимних скриншотов",
      description:
        "Показываем самые атмосферные зимние кадры из любимых игр.\n\nПринимаем работы в трёх номинациях: «Пейзаж», «Лучший момент» и «Мем». Один участник — одна работа. Голосование проведём в комментариях к опубликованному ивенту, итоги подведём через неделю после публикации.\n\nДобавьте ссылку на скриншот и коротко опишите, чем он вам нравится.",
      categoryId: "cat-competitions",
      authorId: "u-member",
      image: "/demo/covers/art-battle.svg",
      date: dateFromNow(14),
      time: "18:00",
      registrationEnabled: true,
      registrationLimit: null,
      registrationFields: [
        { id: "f-work", label: "Ссылка на работу", type: "SHORT_TEXT", required: true },
        { id: "f-desc", label: "Описание работы", type: "LONG_TEXT", required: true },
        {
          id: "f-nom",
          label: "Номинация",
          type: "RADIO",
          required: true,
          options: ["Пейзаж", "Лучший момент", "Мем"],
        },
      ],
      status: "DRAFT",
      moderationState: "PENDING",
      moderationNote: null,
      createdAt: iso(1),
      updatedAt: iso(1),
      publishedAt: null,
      completedAt: null,
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(1),
    },
    {
      id: "ev-quiz",
      title: "Новогодний квиз сообщества",
      description:
        "Последний квиз года: пять раундов про игры нулевых, мемы, музыку и немного про Новый год.\n\nИграем командами по 2–5 человек в голосовом канале. Капитан указывает название команды при регистрации — остальные участники пишут то же название. Победителей определяем по количеству правильных ответов, при равенстве — по скорости.",
      categoryId: "cat-quiz",
      authorId: "u-owner",
      image: "/demo/covers/quiz-night.svg",
      date: dateFromNow(11),
      time: "18:00",
      registrationEnabled: true,
      registrationLimit: null,
      registrationFields: [
        { id: "f-teamname", label: "Название команды", type: "SHORT_TEXT", required: false },
        { id: "f-people", label: "Сколько вас будет?", type: "NUMBER", required: true },
        {
          id: "f-topic",
          label: "Любимая тема",
          type: "SELECT",
          required: false,
          options: ["Игры 2000-х", "Кино и сериалы", "Музыка", "Всё сразу"],
        },
      ],
      status: "PUBLISHED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(10),
      updatedAt: iso(9),
      publishedAt: iso(9),
      completedAt: null,
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(0, 8),
    },
    {
      id: "ev-meetup",
      title: "Созвон-знакомство для новичков",
      description:
        "Если вы недавно в 2DIV и пока никого не знаете — приходите на спокойный созвон без обязательных игр.\n\nРасскажем, как устроено сообщество, какие ивенты бывают и к кому обращаться с вопросами. Можно просто послушать и поприсутствовать. Ссылку на голосовой канал пришлём в уведомлении за час до начала.",
      categoryId: "cat-meetings",
      authorId: "u-owner",
      image: null,
      date: dateFromNow(6),
      time: null,
      registrationEnabled: true,
      registrationLimit: 10,
      registrationFields: [
        { id: "f-about", label: "Пара слов о себе", type: "LONG_TEXT", required: true },
        {
          id: "f-when",
          label: "Когда удобно созвониться?",
          type: "RADIO",
          required: true,
          options: ["Днём", "Вечером", "В выходные"],
        },
      ],
      status: "PUBLISHED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(8),
      updatedAt: iso(8),
      publishedAt: iso(8),
      completedAt: null,
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(1),
    },
    {
      id: "ev-cs2",
      title: "Кастомки по CS2",
      description:
        "Спонтанные кастомки 5×5 или 2×2, когда набирается достаточно людей. Без токсичности и жёстких требований к рангу.\n\nДату не ставим: просто заходите в голосовой канал «Кастомки» вечером — если нас хотя бы четверо, запускаем игру. Регистрация не нужна.",
      categoryId: "cat-game-nights",
      authorId: "u-maxim",
      image: "/demo/covers/coop-night.svg",
      date: null,
      time: null,
      registrationEnabled: false,
      registrationLimit: null,
      registrationFields: [],
      status: "PUBLISHED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(6),
      updatedAt: iso(6),
      publishedAt: iso(6),
      completedAt: null,
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(3),
    },
    {
      id: "ev-artbattle",
      title: "Арт-баттл: космос",
      description:
        "Творческий баттл на тему космоса: рисуем, лепим или собираем коллаж в любом стиле.\n\nРаботы принимались до дня подведения итогов, голосование проходило реакциями в этом ивенте. Спасибо всем, кто участвовал: получилось неожиданно уютно.",
      categoryId: "cat-competitions",
      authorId: "u-admin",
      image: "/demo/covers/art-battle.svg",
      date: dateFromNow(-12),
      time: "19:00",
      registrationEnabled: true,
      registrationLimit: 10,
      registrationFields: [
        { id: "f-link", label: "Ссылка на работу", type: "SHORT_TEXT", required: true },
        {
          id: "f-style",
          label: "Стиль",
          type: "SELECT",
          required: false,
          options: ["Пиксель-арт", "Иллюстрация", "3D", "Коллаж"],
        },
      ],
      status: "COMPLETED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(35),
      updatedAt: iso(11),
      publishedAt: iso(34),
      completedAt: iso(11),
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(11),
    },
    {
      id: "ev-dota",
      title: "Осенний турнир по Dota 2",
      description:
        "Турнир для составов из сообщества: пять позиций, один капитан и никаких тильтов до первой крови.\n\nСетка single elimination, финал Bo3. Все матчи игрались на отдельном лобби, записи финала остались у организаторов.",
      categoryId: "cat-tournaments",
      authorId: "u-admin",
      image: null,
      date: dateFromNow(-32),
      time: "18:00",
      registrationEnabled: true,
      registrationLimit: 16,
      registrationFields: [
        { id: "f-dotanick", label: "Ник в Dota 2", type: "SHORT_TEXT", required: true },
        {
          id: "f-pos",
          label: "Позиция",
          type: "SELECT",
          required: true,
          options: ["1", "2", "3", "4", "5"],
        },
      ],
      status: "COMPLETED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(60),
      updatedAt: iso(31),
      publishedAt: iso(59),
      completedAt: iso(31),
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(31),
    },
    {
      id: "ev-lan",
      title: "Летний киберспортивный лагерь",
      description:
        "Планировали большой выездной лагерь на выходные: турниры, настолки и вечерние кастомки.\n\nК сожалению, не набралось достаточно участников для аренды площадки. Надеемся вернуться к идее следующим летом.",
      categoryId: "cat-tournaments",
      authorId: "u-owner",
      image: "/demo/covers/winter-cup.svg",
      date: dateFromNow(-48),
      time: "12:00",
      registrationEnabled: false,
      registrationLimit: null,
      registrationFields: [],
      status: "CANCELLED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(95),
      updatedAt: iso(70),
      publishedAt: iso(94),
      completedAt: null,
      cancelledAt: iso(70),
      archivedAt: null,
      cancelReason: "Не хватило участников для аренды площадки.",
      lastActivityAt: iso(70),
    },
    {
      id: "ev-anniversary",
      title: "Первый день сообщества",
      description:
        "Архивное событие: день, с которого начался 2DIV. Первый созвон, первые знакомства и первый совместный вечер в играх.\n\nОставляем в архиве как часть истории сообщества.",
      categoryId: "cat-meetings",
      authorId: "u-owner",
      image: "/demo/covers/community-night.svg",
      date: dateFromNow(-200),
      time: null,
      registrationEnabled: false,
      registrationLimit: null,
      registrationFields: [],
      status: "ARCHIVED",
      moderationState: "APPROVED",
      moderationNote: null,
      createdAt: iso(220),
      updatedAt: iso(190),
      publishedAt: iso(219),
      completedAt: iso(199),
      cancelledAt: null,
      archivedAt: iso(190),
      cancelReason: null,
      lastActivityAt: iso(190),
    },
    {
      id: "ev-chess",
      title: "Турнир по шахматам 5+0",
      description:
        "Быстрый шахматный турнир для всех, кто знает, как ходит конь. Играем на Lichess, формат — швейцарка в зависимости от числа участников.\n\nЧерновик: нужно согласовать время с администраторами.",
      categoryId: "cat-tournaments",
      authorId: "u-member",
      image: null,
      date: dateFromNow(20),
      time: "17:00",
      registrationEnabled: true,
      registrationLimit: 8,
      registrationFields: [
        { id: "f-lichess", label: "Ник на Lichess", type: "SHORT_TEXT", required: true },
        {
          id: "f-level",
          label: "Уровень игры",
          type: "RADIO",
          required: true,
          options: ["Новичок", "Уверенный", "Продвинутый"],
        },
      ],
      status: "DRAFT",
      moderationState: "NONE",
      moderationNote: null,
      createdAt: iso(2),
      updatedAt: iso(2),
      publishedAt: null,
      completedAt: null,
      cancelledAt: null,
      archivedAt: null,
      cancelReason: null,
      lastActivityAt: iso(2),
    },
  ];

  const reg = (
    id: string,
    eventId: string,
    userId: string,
    daysAgo: number,
    answers: Registration["answers"],
  ): Registration => {
    const stamp = iso(daysAgo);
    return { id, eventId, userId, answers, createdAt: stamp, updatedAt: stamp };
  };

  const registrations: Registration[] = [
    reg("r-val-1", "ev-valorant", "u-dasha", 16, {
      "f-riot": "Dasha#winter",
      "f-rank": "Gold–Platinum",
      "f-team": "Полярные совы",
      "f-ready": true,
    }),
    reg("r-val-2", "ev-valorant", "u-maxim", 12, {
      "f-riot": "MaximClutch#2026",
      "f-rank": "Diamond и выше",
      "f-team": "Clutch или ничего",
      "f-ready": true,
    }),
    reg("r-val-3", "ev-valorant", "u-sonya", 8, {
      "f-riot": "sonya#snow",
      "f-rank": "Gold–Platinum",
      "f-team": "Полярные совы",
      "f-ready": true,
    }),
    reg("r-val-4", "ev-valorant", "u-igor", 3, {
      "f-riot": "IgorNewbie#0001",
      "f-rank": "Iron–Silver",
      "f-team": "Рандомы",
      "f-ready": false,
    }),
    reg("r-coop-1", "ev-coop", "u-member", 13, {
      "f-nick": "Никита",
      "f-mic": true,
      "f-exp": "Уже выживал",
      "f-notes": "Возьму фонарик и запасной баллон кислорода.",
    }),
    reg("r-coop-2", "ev-coop", "u-dasha", 11, {
      "f-nick": "Даша",
      "f-mic": true,
      "f-exp": "Новичок",
      "f-notes": "Только не бросайте меня одну на первой луне.",
    }),
    reg("r-coop-3", "ev-coop", "u-maxim", 9, {
      "f-nick": "Максим",
      "f-mic": true,
      "f-exp": "Знаю все ловушки",
      "f-notes": "",
    }),
    reg("r-coop-4", "ev-coop", "u-sonya", 7, {
      "f-nick": "Соня",
      "f-mic": true,
      "f-exp": "Новичок",
      "f-notes": "Принесу мемы и хорошее настроение.",
    }),
    reg("r-coop-5", "ev-coop", "u-igor", 5, {
      "f-nick": "Игорь",
      "f-mic": true,
      "f-exp": "Уже выживал",
      "f-notes": "",
    }),
    reg("r-coop-6", "ev-coop", "u-kirill", 2, {
      "f-nick": "Кирилл",
      "f-mic": true,
      "f-exp": "Знаю все ловушки",
      "f-notes": "Буду отвечать за саппорт и плохие шутки.",
    }),
    reg("r-quiz-1", "ev-quiz", "u-dasha", 8, {
      "f-teamname": "Снежные люди",
      "f-people": 3,
      "f-topic": "Кино и сериалы",
    }),
    reg("r-quiz-2", "ev-quiz", "u-sonya", 8, {
      "f-teamname": "Снежные люди",
      "f-people": 3,
      "f-topic": "Музыка",
    }),
    reg("r-quiz-3", "ev-quiz", "u-maxim", 4, {
      "f-teamname": "Один в поле",
      "f-people": 1,
      "f-topic": "Всё сразу",
    }),
    reg("r-meet-1", "ev-meetup", "u-maxim", 6, {
      "f-about": "В сообществе недавно, хочу познакомиться и понять, с чего начать.",
      "f-when": "Вечером",
    }),
    reg("r-meet-2", "ev-meetup", "u-kirill", 1, {
      "f-about": "Пришёл из кастомок, готов помогать новичкам осваиваться.",
      "f-when": "В выходные",
    }),
    reg("r-art-1", "ev-artbattle", "u-dasha", 27, {
      "f-link": "https://example.invalid/dasha-nebula",
      "f-style": "Иллюстрация",
    }),
    reg("r-art-2", "ev-artbattle", "u-sonya", 23, {
      "f-link": "https://example.invalid/sonya-asteroid",
      "f-style": "Пиксель-арт",
    }),
    reg("r-art-3", "ev-artbattle", "u-kirill", 17, {
      "f-link": "https://example.invalid/kirill-coffee",
      "f-style": "Коллаж",
    }),
    reg("r-dota-1", "ev-dota", "u-dasha", 55, {
      "f-dotanick": "DashaMid",
      "f-pos": "2",
    }),
    reg("r-dota-2", "ev-dota", "u-maxim", 49, {
      "f-dotanick": "MaximClutch",
      "f-pos": "1",
    }),
    reg("r-dota-3", "ev-dota", "u-igor", 44, {
      "f-dotanick": "IgorSupport",
      "f-pos": "5",
    }),
  ];

  const comment = (
    id: string,
    eventId: string,
    authorId: string,
    daysAgo: number,
    body: string,
    editedDaysAgo?: number,
  ): EventComment => {
    const stamp = iso(daysAgo);
    return {
      id,
      eventId,
      authorId,
      body,
      createdAt: stamp,
      updatedAt: editedDaysAgo !== undefined ? iso(editedDaysAgo) : stamp,
      editedAt: editedDaysAgo !== undefined ? iso(editedDaysAgo) : null,
    };
  };

  const comments: EventComment[] = [
    comment("c-1", "ev-valorant", "u-dasha", 14, "Ищем пятого в команду «Полярные совы»: желательно Gold+ и с чувством юмора."),
    comment("c-2", "ev-valorant", "u-maxim", 9, "Готов собрать вторую команду из тех, кто без состава. Пишите сюда."),
    comment("c-3", "ev-valorant", "u-admin", 1, "Напоминаю: регистрация закроется за день до турнира или когда закончатся места. Успевайте!"),
    comment("c-4", "ev-coop", "u-dasha", 12, "Я в деле! Только чур не оставлять меня на первой луне одну.", 11),
    comment("c-5", "ev-coop", "u-sonya", 4, "Наряд на вечер: фонарик, баллон кислорода и спокойствие. До встречи в четверг."),
    comment("c-6", "ev-quiz", "u-sonya", 8, "Собираем команду «Снежные люди», осталось одно место. Кто с нами?"),
    comment("c-7", "ev-quiz", "u-owner", 2, "Раунд про саундтреки будет особенно злым. Предупреждаю заранее."),
    comment("c-8", "ev-cs2", "u-maxim", 5, "Если сегодня соберётся хотя бы четыре человека — запускаем кастомку в 21:00."),
    comment("c-9", "ev-artbattle", "u-dasha", 25, "Обожаю тему космоса, обязательно нарисую что-нибудь с туманностью."),
    comment("c-10", "ev-artbattle", "u-kirill", 14, "Загрузил коллаж с космонавтом и кофе. Спасибо всем за голосование!"),
    comment("c-11", "ev-dota", "u-dasha", 52, "Собираем состав, нужен пятый на саппорта. Пишите в ответы."),
    comment("c-12", "ev-dota", "u-maxim", 38, "Финал получился огненным, спасибо за игру!"),
    comment("c-13", "ev-anniversary", "u-owner", 195, "С этого дня всё началось. Спасибо, что вы с нами."),
    comment("c-14", "ev-anniversary", "u-sonya", 182, "Помню этот созвон, было очень волнительно."),
    comment("c-15", "ev-lan", "u-owner", 75, "Жаль отменять, но в следующем году обязательно попробуем снова."),
  ];

  const reaction = (eventId: string, userId: string, type: Reaction["type"], daysAgo: number): Reaction => ({
    eventId,
    userId,
    type,
    createdAt: iso(daysAgo),
  });

  const reactions: Reaction[] = [
    reaction("ev-valorant", "u-dasha", "like", 15),
    reaction("ev-valorant", "u-maxim", "fire", 13),
    reaction("ev-valorant", "u-sonya", "fire", 10),
    reaction("ev-valorant", "u-igor", "celebrate", 6),
    reaction("ev-valorant", "u-kirill", "like", 2),
    reaction("ev-coop", "u-member", "fire", 13),
    reaction("ev-coop", "u-dasha", "like", 11),
    reaction("ev-coop", "u-maxim", "celebrate", 9),
    reaction("ev-coop", "u-sonya", "heart", 7),
    reaction("ev-coop", "u-igor", "fire", 5),
    reaction("ev-coop", "u-kirill", "like", 2),
    reaction("ev-quiz", "u-dasha", "heart", 8, ),
    reaction("ev-quiz", "u-sonya", "like", 6),
    reaction("ev-quiz", "u-maxim", "fire", 4),
    reaction("ev-meetup", "u-maxim", "like", 6),
    reaction("ev-meetup", "u-dasha", "celebrate", 3),
    reaction("ev-cs2", "u-sonya", "fire", 4),
    reaction("ev-artbattle", "u-dasha", "heart", 27),
    reaction("ev-artbattle", "u-sonya", "fire", 22),
    reaction("ev-artbattle", "u-kirill", "like", 16),
    reaction("ev-dota", "u-dasha", "like", 54),
    reaction("ev-dota", "u-maxim", "fire", 47),
    reaction("ev-dota", "u-igor", "celebrate", 40),
    reaction("ev-anniversary", "u-member", "heart", 194),
    reaction("ev-anniversary", "u-dasha", "like", 190),
    reaction("ev-anniversary", "u-sonya", "fire", 188),
    reaction("ev-lan", "u-dasha", "eyes", 74),
  ];

  const notifications: DemoNotification[] = [];
  const notify = (
    userId: string,
    type: DemoNotification["type"],
    title: string,
    body: string,
    eventId: string | null,
    daysAgo: number,
    hoursAgo = 0,
    read = false,
  ): void => {
    notificationSeq += 1;
    const stamp = iso(daysAgo, hoursAgo);
    notifications.push({
      id: `n-${notificationSeq}`,
      userId,
      type,
      title,
      body,
      eventId,
      createdAt: stamp,
      readAt: read ? iso(daysAgo, Math.max(0, hoursAgo - 1)) : null,
    });
  };

  notify("u-member", "comment", "Новый комментарий в вашем ивенте", "Лера написала в «Кооп-вечер: прохождение Lethal Company».", "ev-coop", 0, 5);
  notify("u-member", "moderation", "Ивент отправлен на модерацию", "«Конкурс зимних скриншотов» ждёт проверки администратором.", "ev-competition", 1);
  notify("u-member", "registration", "Вы записаны на кооп-вечер", "«Кооп-вечер: прохождение Lethal Company» — через 4 дня в 20:30.", "ev-coop", 13, 0, true);
  notify("u-member", "system", "Добро пожаловать в демо-режим", "Переключайте роли в меню профиля, чтобы посмотреть платформу глазами организатора.", null, 2, 0, true);

  notify("u-admin", "moderation", "Новый ивент ждёт модерации", "Никита отправил «Конкурс зимних скриншотов» на проверку.", "ev-competition", 1);
  notify("u-admin", "registration", "Новая заявка на турнир", "Игорь зарегистрировался на «Зимний турнир по Valorant».", "ev-valorant", 3);
  notify("u-admin", "comment", "Новый комментарий", "Максим написал в «Зимний турнир по Valorant».", "ev-valorant", 9, 0, true);

  notify("u-owner", "system", "Напоминание о настройках Discord", "Фоновая проверка ролей включена. Проверьте интервал перед подключением реального Discord.", null, 0, 2);
  notify("u-owner", "registration", "Новая заявка на созвон", "Кирилл зарегистрировался на «Созвон-знакомство для новичков».", "ev-meetup", 1);
  notify("u-owner", "moderation", "Ивент ждёт модерации", "«Конкурс зимних скриншотов» от Никиты ожидает решения.", "ev-competition", 1, 0, true);

  const auditLog: AuditEntry[] = [];
  const audit = (
    actorId: string | null,
    actorLabel: string,
    action: string,
    entityType: AuditEntry["entityType"],
    entityId: string | null,
    entityLabel: string,
    daysAgo: number,
    changes: AuditEntry["changes"] = [],
    result: AuditEntry["result"] = "SUCCESS",
    details: string | null = null,
    hoursAgo = 0,
  ): void => {
    auditSeq += 1;
    auditLog.push({
      id: `a-seed-${auditSeq}`,
      actorId,
      actorLabel,
      action,
      entityType,
      entityId,
      entityLabel,
      createdAt: iso(daysAgo, hoursAgo),
      changes,
      result,
      details,
    });
  };

  audit(null, "Система", "AUTH_ACCESS_DENIED", "AUTH", null, "Вход на платформу", 30, [], "DENIED", "У пользователя нет разрешённой роли на Discord-сервере сообщества.");
  audit("u-owner", "Артём", "USER_ROLE_CHANGED", "USER", "u-admin", "Лера", 25, [{ field: "role", from: "Участник", to: "Администратор" }]);
  audit("u-owner", "Артём", "EVENT_ARCHIVED", "EVENT", "ev-anniversary", "Первый день сообщества", 190);
  audit("u-owner", "Артём", "EVENT_CANCELLED", "EVENT", "ev-lan", "Летний киберспортивный лагерь", 70, [{ field: "status", from: "Опубликован", to: "Отменён" }], "SUCCESS", "Не хватило участников для аренды площадки.");
  audit("u-owner", "Артём", "SETTINGS_UPDATED", "SETTINGS", null, "Настройки платформы", 45, [{ field: "discordCheckIntervalMinutes", from: "60", to: "30" }, { field: "discordMaxRetries", from: "2", to: "3" }]);
  audit("u-admin", "Лера", "EVENT_PUBLISHED", "EVENT", "ev-valorant", "Зимний турнир по Valorant", 17);
  audit("u-member", "Никита", "EVENT_CREATED", "EVENT", "ev-coop", "Кооп-вечер: прохождение Lethal Company", 15);
  audit("u-member", "Никита", "EVENT_PUBLISHED", "EVENT", "ev-coop", "Кооп-вечер: прохождение Lethal Company", 14);
  audit("u-admin", "Лера", "EVENT_COMPLETED", "EVENT", "ev-artbattle", "Арт-баттл: космос", 11, [{ field: "status", from: "Опубликован", to: "Завершён" }]);
  audit("u-member", "Никита", "EVENT_SUBMITTED", "EVENT", "ev-competition", "Конкурс зимних скриншотов", 1, [{ field: "moderationState", from: "—", to: "На модерации" }]);

  auditLog.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return {
    version: 1,
    activeUserId: "u-member",
    users,
    categories,
    events,
    registrations,
    comments,
    reactions,
    notifications,
    auditLog,
    settings: {
      communityName: "2DIV",
      timezone: "Europe/Moscow",
      discordGuildId: "102938475610293847",
      discordAllowedRoles: [
        { id: "102938475610293850", label: "Участник сервера" },
        { id: "102938475610293851", label: "Проверенный участник" },
      ],
      discordBackgroundCheckEnabled: true,
      discordCheckIntervalMinutes: 30,
      discordMaxRetries: 3,
      discordRetryDelayMs: 2000,
    },
  };
}
