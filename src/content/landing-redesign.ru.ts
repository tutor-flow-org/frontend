import { siteConfig } from "../config/site";
import { teacherRoutes } from "../config/routes";
const { startPriceRub, proPriceRub, annualDiscountPercent, trialDays, freeStudentsLimit } =
  siteConfig;
const monthsPerYear = 12;
const rubles = (amount: number) => `${amount.toLocaleString("ru-RU")}\u00a0₽`;

function planPrices(monthly: number) {
  const discounted = Math.round(monthly * (1 - annualDiscountPercent / 100));
  return {
    monthly: { amount: rubles(monthly), caption: `${rubles(discounted)}/мес при оплате за год` },
    yearly: { amount: rubles(discounted), caption: `${rubles(discounted * monthsPerYear)} за год` },
  };
}

export const landingRedesign = {
  skip: "Перейти к содержимому",
  navLabel: "Разделы сайта",
  menu: "Открыть меню",
  closeMenu: "Закрыть меню",
  login: "Войти",
  create: "Создать кабинет",
  nav: [
    {
      href: "#features",
      label: "Возможности",
    },
    {
      href: "#pricing",
      label: "Тарифы",
    },
    {
      href: "#faq",
      label: "FAQ",
    },
  ],
  hero: {
    lines: ["Меньше рутины,", "больше времени", "для учеников"],
    cta: "Начать бесплатно",
    demo: "Посмотреть демо",
  },
  about: {
    lines: ["Всё для занятий", "онлайн и очно"],
    description: [
      ["Ведите", "расписание,"],
      ["следите", "за прогрессом учеников и оплатами в одном кабинете."],
      ["Приглашайте", "учеников и родителей по ссылке,"],
      ["выдавайте", "задания онлайн или на бумаге."],
    ],
  },
  featureLabel: "Возможности TutorFlow",
  openDetails: "Подробнее",
  close: "Закрыть",
  demoAction: "Открыть в демо",
  features: [
    {
      id: "schedule",
      screen: "schedule",
      glass: "calendar",
      lines: ["Удобное", "расписание"],
      description: ["Планируйте занятия, управляйте", "временем и избегайте накладок."],
      points: [
        { icon: "repeat", title: "Разовые занятия", detail: "и еженедельные повторы" },
        { icon: "filter", title: "Фильтры по ученикам", detail: "и статусу урока" },
        { icon: "edit", title: "Создание и редактирование", detail: "прямо в расписании" },
      ],
      href: teacherRoutes.schedule,
    },
    {
      id: "tasks",
      screen: "tasks",
      glass: "checklist",
      lines: ["Задания", "и проверка"],
      description: [
        "Соберите подборку из банка,",
        "выдайте её как домашнюю работу",
        "или тест и посмотрите результаты.",
      ],
      points: [
        { icon: "book", title: "Банк заданий ЕГЭ и ОГЭ", detail: "и общий черновик" },
        { icon: "send", title: "Выдача домашней работы", detail: "или теста ученику" },
        {
          icon: "review",
          title: "Автопроверка коротких ответов",
          detail: "и ручная проверка развёрнутых",
        },
      ],
      href: teacherRoutes.tests,
    },
    {
      id: "finance",
      screen: "payments",
      glass: "wallet",
      lines: ["Оплаты", "и финансы"],
      description: [
        "Сразу видно, кто оплатил занятия,",
        "у кого остался аванс и кому пора",
        "напомнить об оплате.",
      ],
      points: [
        { icon: "history", title: "Баланс и история платежей", detail: "по каждому ученику" },
        { icon: "cards", title: "Оплата отдельных занятий", detail: "и пакетов уроков" },
        { icon: "chart", title: "Сводка полученных", detail: "и ожидаемых платежей" },
      ],
      href: teacherRoutes.finance,
    },
  ],
  ai: {
    titleLines: ["ИИ-помощник", "для уроков"],
    description:
      "Укажите тему и класс. Помощник подберёт задания и соберёт черновик. Вы решаете, что отправить ученику.",
    steps: [
      { title: "Задайте тему", detail: "Например, «Корни слов»" },
      { title: "Получите подборку", detail: "Из банка ЕГЭ и ОГЭ" },
      { title: "Проверьте черновик", detail: "И отправьте ученику" },
    ],
    screenAlt:
      "Помощник подбирает четыре задания по правописанию корней для 9 класса. Преподаватель проверяет черновик перед отправкой.",
  },
  pricing: {
    title: "Тарифы",
    billingLabel: "Период тарифа",
    monthly: "Ежемесячно",
    yearly: "Ежегодно",
    annualDiscount: `−${annualDiscountPercent}%`,
    details: "Подробнее",
    label: (name: string) => `Подробнее о тарифе «${name}»`,
    availability: "Подписки в планах",
    annualLabel: "При оплате за год",
    included: "Что входит в тариф",
    create: "Создать кабинет бесплатно",
    noPayment: "Сейчас оплата не требуется",
    noCard: "без привязки карты",
    plans: [
      {
        id: "start",
        name: "Старт",
        art: "folder",
        prices: planPrices(startPriceRub),
        period: "/ мес",
        badge: null,
        description: "Для первых учеников и знакомства с\u00a0кабинетом",
        points: [
          { icon: "students", label: `До ${freeStudentsLimit} учеников` },
          { icon: "profile", label: "Карточки учеников и приглашения" },
          { icon: "calendar", label: "Разовые и регулярные занятия" },
        ],
        previewPoints: [
          { icon: "students", label: `До ${freeStudentsLimit} учеников` },
          { icon: "calendar", label: "Расписание и уроки" },
          { icon: "notebook", label: "Базовые задания" },
        ],
      },
      {
        id: "pro",
        name: "Про",
        art: "stars",
        prices: planPrices(proPriceRub),
        period: "/ мес",
        badge: `${trialDays} дней бесплатно`,
        description: "Для регулярных занятий и работы с\u00a0большим числом учеников",
        points: [
          { icon: "infinity", label: "Неограниченное число учеников" },
          { icon: "review", label: "Конструктор тестов и проверка заданий" },
          { icon: "wallet", label: "Учёт оплат за занятия" },
        ],
        previewPoints: [
          { icon: "infinity", label: "Безлимит учеников" },
          { icon: "review", label: "Проверка заданий" },
          { icon: "wallet", label: "Оплаты и финансы" },
        ],
      },
    ],
  },
  final: {
    title: ["Создайте", "кабинет", "бесплатно"],
    cta: "Создать кабинет",
  },
  demo: {
    unavailableEyebrow: "Знакомство с кабинетом",
    unavailableText:
      "На снимке — кабинет на тестовых данных. Создайте аккаунт, чтобы начать работу со своими учениками.",
    eyebrow: "Без регистрации",
    titleLines: ["Посмотрите", "кабинет изнутри"],
    text: "Откройте расписание, загляните в карточки учеников и попробуйте создать задание.",
    cta: "Открыть демо",
    notice: "В демо только тестовые данные",
    reminder: { subject: "Математика", time: "Сегодня в 15:00" },
    imageAlt:
      "Главная страница кабинета репетитора с ближайшими занятиями, напоминаниями и нагрузкой недели",
  },
  signup: {
    eyebrow: "Для репетиторов",
    titleLines: ["Начните с", "первого ученика"],
    text: "Создайте кабинет и добавьте ученика. Приглашение можно отправить позже.",
    trial: "Бесплатно, без привязки карты",
  },
  faq: {
    titleLines: ["Частые", "вопросы"],
    label: "Категории вопросов",
    groups: [
      {
        id: "teachers",
        title: "Репетиторам",
        items: [
          {
            id: "faq-pricing",
            q: "Сколько стоит Тьютор?",
            a: `Сейчас можно создать кабинет бесплатно. Планируемая цена «Старта» — ${startPriceRub} ₽ в месяц, «Про» — ${proPriceRub} ₽ в месяц. Годовые цены в разделе «Тарифы» тоже указаны для будущих подписок.`,
          },
          {
            id: "faq-add-student",
            q: "Как добавить ученика?",
            a: "Создайте карточку в кабинете и отправьте ссылку-приглашение ученику или родителю. Ученик также может заниматься без собственного аккаунта.",
          },
          {
            id: "faq-repeat-lessons",
            q: "Можно создавать регулярные уроки?",
            a: "Да. В форме нового урока задайте время и еженедельный повтор. Занятия появятся в расписании.",
          },
          {
            id: "faq-create-test",
            q: "Как составить тест?",
            a: "Добавьте свои задания в конструктор, сохраните версию теста и выдайте её онлайн ученику или группе. Из той же версии можно распечатать тест и отдельный лист ключей.",
          },
        ],
      },
      {
        id: "students",
        title: "Ученикам и родителям",
        items: [
          {
            id: "faq-student-access",
            q: "Как попасть в кабинет ученика?",
            a: "Получите приглашение от репетитора, зарегистрируйтесь или войдите в существующий аккаунт и примите приглашение.",
          },
          {
            id: "faq-parent-access",
            q: "Родитель может подключиться отдельно?",
            a: "Да. Репетитор приглашает родителя в карточку ученика. Доступ связан именно с этой карточкой и может быть отозван преподавателем.",
          },
          {
            id: "faq-installation",
            q: "Нужно что-то устанавливать?",
            a: "Нет. Тьютор открывается в браузере на компьютере или телефоне.",
          },
        ],
      },
      {
        id: "payments",
        title: "Оплата и данные",
        items: [
          {
            id: "faq-bank-card",
            q: "Нужна карта для регистрации?",
            a: "Нет, для создания аккаунта банковская карта не нужна. Подключение платной подписки пока не реализовано.",
          },
          {
            id: "faq-lesson-payments",
            q: "Как учитывать оплату уроков?",
            a: "После проведённого урока репетитор отмечает полученную сумму. Оставшаяся сумма видна в списке ожидающих оплат, а внесённые записи остаются в истории.",
          },
          {
            id: "faq-demo",
            q: "Демо сохраняет мои изменения?",
            a: "В демо используются тестовые данные. Изменения в заданиях, оплатах и учениках живут до перезагрузки страницы. Для работы со своими учениками создайте аккаунт.",
          },
        ],
      },
    ],
  },
} as const;
