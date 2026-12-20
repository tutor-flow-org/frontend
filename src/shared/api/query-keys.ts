// Prefixes are also invalidation scopes. Include every server filter in a read key.
export const keys = {
  account: ["account"] as const,
  profile: ["account", "profile"] as const,
  accountIdentity: ["account", "identity"] as const,
  examPage: (number: number, page: number) => ["teacher", "exam", "russian", number, page] as const,
  teacherCards: ["teacher", "students"] as const,
  cardProfiles: (id: string) => ["teacher", "students", id, "profiles"] as const,
  cardParents: (id: string) => ["teacher", "students", id, "parents"] as const,
  cardConnection: (id: string) => ["teacher", "students", id, "connection"] as const,
  cardResponsibility: (id: string) => ["teacher", "students", id, "responsibility"] as const,
  cardHours: (id: string, from: string, to: string) =>
    ["teacher", "schedule", "card-hours", id, from, to] as const,
  cardMatches: (id: string, from: string, to: string) =>
    ["teacher", "schedule", "matches", id, from, to] as const,
  learnerGroups: (role: "student" | "parent", id: string) =>
    ["learner", role, "groups", id] as const,
  groupLessons: (id: string, from: string, to: string) =>
    ["teacher", "schedule", "group", id, from, to] as const,
  seriesHistory: (id: string) => ["teacher", "schedule", "series-history", id] as const,
  groups: ["teacher", "groups"] as const,
  groupList: ["teacher", "groups", "list"] as const,
  group: (id: string) => ["teacher", "groups", id] as const,
  groupMembers: (id: string) => ["teacher", "groups", id, "members"] as const,
  teachingSettings: ["teacher", "teaching-settings"] as const,
  payments: ["teacher", "payments"] as const,
  lessonPayments: (id: string) => ["teacher", "payments", "lesson", id] as const,
  lessonBalances: (id: string) => ["teacher", "payments", "balance", id] as const,
  unpaidLessonCount: ["teacher", "payments", "count"] as const,
  paymentMonths: ["teacher", "payments", "months"] as const,
  receivables: ["teacher", "payments", "receivables"] as const,
  allOutstanding: ["teacher", "payments", "outstanding", "all"] as const,
  outstandingPayments: (cursor: { starts_at: string; lesson_id: string; card_id: string } | null) =>
    ["teacher", "payments", "outstanding", cursor] as const,
  monthPayments: (from: string, to: string) => ["teacher", "payments", "month", from, to] as const,
  schedule: ["teacher", "schedule"] as const,
  lessons: (from: string, to: string) => ["teacher", "schedule", "lessons", from, to] as const,
  lesson: (id: string) => ["teacher", "schedule", "lesson", id] as const,
  needsCompletion: (from: string, to: string) =>
    ["teacher", "schedule", "needs-completion", from, to] as const,
  lessonRecipients: (id: string) => ["teacher", "schedule", "recipients", id] as const,
  calendarBlocks: ["teacher", "schedule", "blocks"] as const,
  publications: ["teacher", "schedule", "publications"] as const,
  bookings: ["teacher", "schedule", "bookings"] as const,
  teacherSeries: (id: string) => ["teacher", "schedule", "series", id] as const,
  teacherRequests: (id: string) => ["teacher", "schedule", "requests", id] as const,
  lessonHistory: (id: string) => ["teacher", "schedule", "history", id] as const,
  materials: ["teacher", "materials"] as const,
  materialList: (query = "", collectionId = "") =>
    ["teacher", "materials", "list", query.trim(), collectionId] as const,
  collections: ["teacher", "collections"] as const,
  tests: ["teacher", "tests"] as const,
  testPreview: (id: string, version: string) =>
    ["teacher", "tests", "preview", id, version] as const,
  testLists: ["teacher", "tests", "list"] as const,
  testList: (query = "") => ["teacher", "tests", "list", query.trim()] as const,
  test: (id: string) => ["teacher", "tests", "detail", id] as const,
  questions: ["teacher", "questions"] as const,
  questionList: (query = "") => ["teacher", "questions", query.trim()] as const,
  works: ["teacher", "works"] as const,
  workList: (filters: { card_id?: string; batch_id?: string; lesson_id?: string } = {}) =>
    ["teacher", "works", "list", filters] as const,
  workBatch: (id: string) => ["teacher", "works", "batch", id] as const,
  work: (id: string) => ["teacher", "works", "detail", id] as const,
  paperPages: (workId: string, itemId: string) =>
    ["teacher", "works", "pages", workId, itemId] as const,
  reviewLists: ["teacher", "works", "review"] as const,
  allReviews: ["teacher", "works", "review", "all"] as const,
  workReviews: (pending: boolean, afterId: string | null) =>
    ["teacher", "works", "review", pending, afterId] as const,
  workGroups: ["teacher", "groups", "work-choices"] as const,
  learner: ["learner"] as const,
  notifications: (role: "teacher" | "student" | "adult") => ["notifications", role] as const,
  childAccounts: ["learner", "parent", "child-accounts"] as const,
  childStatus: (cardId: string) => ["learner", "parent", "child-account", cardId] as const,
  learnerCards: (role: "student" | "parent") => ["learner", role, "cards"] as const,
  learnerCard: (role: "student" | "parent", id: string) => ["learner", role, "cards", id] as const,
  learnerSchedule: (role: "student" | "parent") => ["learner", role, "schedule"] as const,
  ownLesson: (role: "student" | "parent", cardId: string, lessonId: string) =>
    ["learner", role, "schedule", "lesson", cardId, lessonId] as const,
  ownLessons: (role: "student" | "parent", ids: string[], from: string, to: string) =>
    ["learner", role, "schedule", "lessons", [...ids].sort(), from, to] as const,
  learnerChanges: (role: "student" | "parent", cardId: string, lessonId: string) =>
    ["learner", role, "schedule", "changes", cardId, lessonId] as const,
  learnerSeries: (role: "student" | "parent", cardId: string, seriesId: string) =>
    ["learner", role, "schedule", "series", cardId, seriesId] as const,
  learnerSlots: (role: "student" | "parent", cardId: string, from: string, to: string) =>
    ["learner", role, "schedule", "slots", cardId, from, to] as const,
  learnerBookings: (role: "student" | "parent", cardId: string) =>
    ["learner", role, "schedule", "bookings", cardId] as const,
  learnerHours: (role: "student" | "parent", cardId: string) =>
    ["learner", role, "schedule", "hours", cardId] as const,
  learnerWorks: (role: "student" | "parent", ids: string[]) =>
    ["learner", role, "works", "all", [...ids].sort()] as const,
  studentWorkLists: ["learner", "student", "works", "all"] as const,
  studentWorks: (cardId: string) => ["learner", "student", "works", cardId] as const,
  adultWorkResults: (cardId: string) => ["learner", "parent", "works", cardId] as const,
  studentWork: (cardId: string, workId: string) =>
    ["learner", "student", "works", cardId, workId] as const,
};
