# frontend

Общие правила и workflow — ../agents/AGENTS.md.

- Требования — ../docs; HTTP-контракт — ../backend/openapi.json. Сервер — источник данных и прав. Не выдавай демоданные или оптимистический результат за подтверждённый.
- Типизированный транспорт openapi-fetch в src/shared/api/client.ts, серверные данные кабинетов через Query с поколением сессии, отменой и сбросом кэша. React Router Data Mode сохраняет пути, query/hash и историю. Имена файлов kebab-case; предметные каталоги identity, scheduling, assignments, students, groups; общие даты в shared/dates. Адаптеры и состояние рядом с функциями. Переиспользуй существующие компоненты, токены и маршруты; не создавай новую систему ради одной страницы.
- Существующий VITE_DEMO предназначен для визуального просмотра; не добавляй подмену API в рабочий режим. Секреты в VITE_* запрещены.
- [frontend-discuss](.agents/skills/frontend-discuss/SKILL.md) — существенные UX и технические решения; [design](.agents/skills/design/SKILL.md) — реализация и браузерные проверки.
- Запуск и проверка — [README](README.md), scripts/check.sh. Сквозные тесты принадлежат ops.
