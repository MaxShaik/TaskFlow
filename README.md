# TaskFlow 1.0 — управление задачами команды

Курсовая работа ПМ4 «Разработка браузерных приложений» — Шайхисламов Максат, группа 14 ТИС, Колледж Хекслет, Алматы, 2026.

**Тема:** «Разработка REST API для распределения задач между участниками команды и отслеживания их выполнения».

TaskFlow отделяет организацию производства контента от общения в Telegram: рабочее пространство соответствует каналу, проект — ролику, задача — конкретному этапу. Ссылки на внешние хранилища и замечания сохраняются в задаче. Система универсальна, не требует YouTube API.

## Быстрый запуск на Windows

1. Установить [Node.js 22 LTS](https://nodejs.org/) (с npm), [PostgreSQL](https://www.postgresql.org/download/windows/) с pgAdmin. Для публикации — [Git](https://git-scm.com/). Требуется интернет для первой установки npm-пакетов. Используется Prisma 6.19; Node.js 22 версии 22.12 или новее рекомендуется.
2. В pgAdmin подключиться к локальному PostgreSQL, ПКМ на Databases → Create → Database → имя `taskflow` → Save. Запомнить пароль пользователя `postgres`, указанный при установке PostgreSQL. Если PostgreSQL уже установлен, переустановка не требуется.
3. Распаковать архив. Запустить `SETUP.cmd`: ввести пользователя, порт и пароль PostgreSQL. Скрипт создаст `.env` со случайным JWT-секретом и демонстрационным паролем, установит зависимости, сгенерирует Prisma Client, применит миграцию и запустит модульные тесты. На вопрос о демо-данных нажать Enter.
4. Запустить `START.cmd`. Открыть **http://127.0.0.1:3000** в браузере. Консоль сервера должна оставаться открытой.
5. Войти как `max@taskflow.test` (admin) или `kolya@taskflow.test` (user). Пароль — значение `DEMO_PASSWORD` из локального `.env`, одинаковое у новых демо-аккаунтов. Другие аккаунты: `nick@taskflow.test` (admin), `editor@taskflow.test` (user). Это вымышленные email только для демонстрации. Повторный seed не сбрасывает существующие пароли и роли.

При ошибке пришлите текст консоли без паролей, токенов и содержимого `.env`. Не используйте демонстрационные учётные записи в реальной командной системе.

## Ручной запуск

В терминале из корня проекта (PowerShell/CMD):

```powershell
node -v
npm.cmd -v
Copy-Item .env.example .env
```

Откройте `.env`. Замените `DATABASE_URL`: `postgresql://postgres:ВАШ_ПАРОЛЬ@localhost:5432/taskflow?schema=public`. Спецсимволы пароля необходимо URL-кодировать (например, `@` → `%40`). Сгенерируйте случайный секрет, скопируйте вывод в `JWT_SECRET`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
npm.cmd install
npm.cmd run db:generate
npm.cmd run db:deploy
```

Для демо задайте произвольный локальный `DEMO_PASSWORD` длиной 8–128 символов и выполните:

```powershell
npm.cmd run db:seed
npm.cmd start
```

Для работы без демо-данных зарегистрируйте собственный аккаунт через интерфейс и из консоли владельца сервера выполните `node prisma/promote.js ВАШ_EMAIL`. Это административная операция вне HTTP, недоступная обычному пользователю. Повторите для второго администратора. В рабочем окружении используйте отдельную чистую БД и уникальные пароли. Изменения схемы разрабатываются командой `npm.cmd run db:migrate -- --name название`; готовые миграции применяются `npm.cmd run db:deploy`. `npm.cmd run db:studio` открывает локальный просмотр БД.

## Архитектура

```text
public/                  HTML, CSS, JS (fetch, DOM)
src/
  app.js                 настройка Express, JSON, Helmet, статика
  server.js              запуск, подключение и отключение PostgreSQL
  config/                конфигурация .env и Prisma Client
  routes/                HTTP-методы и URL
  middleware/            JWT, роли, валидация, ошибки
  controllers/           req → вызов сервиса → res.json()
  services/              бизнес-логика, запросы Prisma
  utils/                 правила прав, схемы Zod, HttpError
prisma/                  схема, SQL-миграция, seed, выдача роли
tests/                  модульные и интеграционные тесты
 docs/                   ER, Postman, сценарии проверки
```

Браузер → HTTP/JSON → Route → Middleware → Controller → Service → Prisma → PostgreSQL. Express 5 передаёт отклонённые async-промисы в централизованный обработчик ошибок. Zod проверяет формат и типы. Argon2id хеширует пароли. JWT (HS256, 8 часов) содержит идентификатор пользователя; при каждом защищённом запросе роль и пользователь читаются из БД. `creatorId` берётся только из `req.user.id`. Хеш пароля исключён из ответов через `select` и явное формирование объекта. Секреты не коммитятся.

## Модель данных

![ER-диаграмма TaskFlow](docs/ER.svg)


```mermaid
erDiagram
    User ||--o{ WorkspaceMember : participates
    Workspace ||--o{ WorkspaceMember : includes
    Workspace ||--o{ Project : contains
    Project ||--o{ Task : contains
    User ||--o{ Task : creates
    User o|--o{ Task : assigned
    User {
        Int id PK
        String email UK
        String name
        String passwordHash
        Role role
        DateTime createdAt
    }
    Workspace {
        Int id PK
        String name UK
        String description
        DateTime createdAt
    }
    WorkspaceMember {
        Int workspaceId PK,FK
        Int userId PK,FK
        DateTime joinedAt
    }
    Project {
        Int id PK
        Int workspaceId FK
        String name
        String description
        DateTime createdAt
    }
    Task {
        Int id PK
        Int projectId FK
        Int creatorId FK
        Int assigneeId FK "nullable"
        String title
        String description
        TaskStatus status
        Priority priority
        DateTime dueAt "nullable"
        String sourceLinks
        String resultUrl
        String notes
        DateTime createdAt
        DateTime updatedAt
        DateTime completedAt "nullable"
    }
```

PK — первичный ключ; FK — внешний ключ; UK — уникальное ограничение. В WorkspaceMember составной PK (workspaceId, userId). В Project пара (workspaceId, name) уникальна. У задачи ровно один проект и постановщик, исполнитель может отсутствовать. User и Workspace связаны многие-ко-многим через WorkspaceMember. Проверка принадлежности исполнителя пространству выполняется в сервисном слое в транзакции Serializable. Удаление участника блокируется, пока на него назначены задачи данного пространства.

## Матрица прав

| Операция | guest | user | admin |
|---|---|---|---|
| Регистрация, вход | Да | Да | Да |
| Свой профиль | Нет | Да | Да |
| Просмотр пространств/проектов/задач/участников | Нет | Только свои пространства | Все |
| Создание пространств и проектов | Нет | Нет | Да |
| Список всех пользователей, добавление/удаление участников | Нет | Нет | Да |
| Создание, назначение и удаление задач | Нет | Нет | Да |
| Изменение названия, описания, срока, приоритета, исходных ссылок | Нет | Нет | Да |
| Изменение статуса, результата и заметок | Нет | Свои задачи в TODO / IN_PROGRESS | Все |
| Приём работы (DONE), возврат на доработку | Нет | Нет | Да |

`guest` — не отдельная запись в БД, а неаутентифицированный клиент. Публичная регистрация всегда создаёт `user` и отклоняет поле `role`. Admin имеет глобальный доступ, но для назначения администратору задачи его тоже нужно включить в пространство.

Статусы: TODO → IN_PROGRESS → REVIEW → DONE. Исполнитель может вернуть IN_PROGRESS → TODO; после REVIEW редактирование блокируется до возврата администратором. Администратор вправе корректировать любой статус. При переходе в DONE заполняется `completedAt`, при выходе из DONE очищается. Списки возвращают только доступные данные; прямой запрос к чужому пространству — 403. Ссылки допускают только HTTP/HTTPS, по одной в строке (исходные материалы); файлы на сервер не загружаются.

## REST API

Базовый адрес: `http://127.0.0.1:3000/api`. Все тела запросов и ответов — JSON. Для POST/PATCH передавайте `Content-Type: application/json`; для всех защищённых маршрутов — `Authorization: Bearer <accessToken>`. GET и DELETE не требуют тела. Для защищённых маршрутов возможны 401 (нет/неверный JWT), 403 (недостаточно прав), 500 (непредвиденная ошибка); для POST/PATCH также 400 при неверном формате и 413 при превышении 64 КБ. Формат ошибки: `{"error":{"message":"Некорректные данные","details":[{"field":"title","message":"..."}]}}`. Поле `details` необязательно. Все примеры ниже условные, ID нужно заменить актуальными. Ссылки с `.test` и `example.com` — демонстрационные.

| Метод | URL | Назначение | Доступ | Успех |
|---|---|---|---|---|
| POST | `/auth/register` | Регистрация | guest | 201 |
| POST | `/auth/login` | Вход и JWT | guest | 200 |
| GET | `/auth/me` | Текущий профиль | user/admin | 200 |
| GET | `/users` | Все пользователи | admin | 200 |
| GET | `/workspaces` | Список доступных пространств | user/admin | 200 |
| POST | `/workspaces` | Создать пространство | admin | 201 |
| GET | `/workspaces/:id` | Пространство по ID | user/admin | 200 |
| GET | `/workspaces/:id/members` | Участники пространства | user/admin | 200 |
| POST | `/workspaces/:id/members` | Добавить участника | admin | 201 |
| DELETE | `/workspaces/:id/members/:userId` | Удалить участника (без назначенных задач) | admin | 200 |
| GET | `/workspaces/:id/projects` | Проекты и счётчики задач | user/admin | 200 |
| POST | `/workspaces/:id/projects` | Создать проект | admin | 201 |
| GET | `/projects/:id` | Проект со связанным пространством | user/admin | 200 |
| GET | `/tasks` | Список доступных задач и связанных данных | user/admin | 200 |
| GET | `/tasks/:id` | Задача по ID | user/admin | 200 |
| POST | `/tasks` | Создать и назначить задачу | admin | 201 |
| PATCH | `/tasks/:id` | Изменить задачу | admin / назначенный user (ограниченные поля) | 200 |
| DELETE | `/tasks/:id` | Удалить задачу | admin | 200 |

### Примеры запросов и ответов по каждому маршруту

#### POST /auth/register

Регистрация. Доступ: guest. Параметры пути: нет. Query: нет.

Заголовки: JWT не требуется; `Content-Type: application/json`.

Request Body:
```json
{
  "name": "Коля",
  "email": "kolya@taskflow.test",
  "password": "<local-password>"
}
```

Response Body (201):
```json
{
  "id": 3,
  "name": "Коля",
  "email": "kolya@taskflow.test",
  "role": "user"
}
```

Типичные ошибки: 400, 409, 413, 500.

#### POST /auth/login

Вход и JWT. Доступ: guest. Параметры пути: нет. Query: нет.

Заголовки: JWT не требуется; `Content-Type: application/json`.

Request Body:
```json
{
  "email": "max@taskflow.test",
  "password": "<local-password>"
}
```

Response Body (200):
```json
{
  "accessToken": "<accessToken>",
  "user": {
    "id": 1,
    "name": "Максат",
    "email": "max@taskflow.test",
    "role": "admin"
  }
}
```

Типичные ошибки: 400, 401, 413, 500.

#### GET /auth/me

Текущий профиль. Доступ: user/admin. Параметры пути: нет. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
{
  "id": 1,
  "name": "Максат",
  "email": "max@taskflow.test",
  "role": "admin"
}
```

Типичные ошибки: 401, 403, 500.

#### GET /users

Все пользователи. Доступ: admin. Параметры пути: нет. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
[
  {
    "id": 1,
    "name": "Максат",
    "email": "max@taskflow.test",
    "role": "admin"
  },
  {
    "id": 3,
    "name": "Коля",
    "email": "kolya@taskflow.test",
    "role": "user"
  }
]
```

Типичные ошибки: 401, 403, 500.

#### GET /workspaces

Список доступных пространств. Доступ: user/admin. Параметры пути: нет. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
[
  {
    "id": 1,
    "name": "Канал 1",
    "description": "Исторические ролики",
    "createdAt": "2026-12-04T09:00:00.000Z",
    "_count": {
      "projects": 1,
      "members": 2
    }
  }
]
```

Типичные ошибки: 401, 403, 500.

#### POST /workspaces

Создать пространство. Доступ: admin. Параметры пути: нет. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; `Content-Type: application/json`.

Request Body:
```json
{
  "name": "Канал 1",
  "description": "Исторические ролики"
}
```

Response Body (201):
```json
{
  "id": 1,
  "name": "Канал 1",
  "description": "Исторические ролики",
  "createdAt": "2026-12-04T09:00:00.000Z"
}
```

Типичные ошибки: 400, 409, 401, 403, 413, 500.

#### GET /workspaces/:id

Пространство по ID. Доступ: user/admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
{
  "id": 1,
  "name": "Канал 1",
  "description": "Исторические ролики",
  "createdAt": "2026-12-04T09:00:00.000Z"
}
```

Типичные ошибки: 400, 404, 401, 403, 500.

#### GET /workspaces/:id/members

Участники пространства. Доступ: user/admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
[
  {
    "joinedAt": "2026-12-04T09:00:00.000Z",
    "user": {
      "id": 3,
      "name": "Коля",
      "email": "kolya@taskflow.test",
      "role": "user"
    }
  }
]
```

Типичные ошибки: 400, 404, 401, 403, 500.

#### POST /workspaces/:id/members

Добавить участника. Доступ: admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; `Content-Type: application/json`.

Request Body:
```json
{
  "userId": 3
}
```

Response Body (201):
```json
{
  "workspaceId": 1,
  "userId": 3,
  "joinedAt": "2026-12-04T09:00:00.000Z"
}
```

Типичные ошибки: 400, 404, 409, 401, 403, 413, 500.

#### DELETE /workspaces/:id/members/:userId

Удалить участника (без назначенных задач). Доступ: admin. Путь: `id` — положительное целое число соответствующего ресурса. `userId` — ID участника. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
{
  "deleted": true
}
```

Типичные ошибки: 400, 404, 409, 401, 403, 500.

#### GET /workspaces/:id/projects

Проекты и счётчики задач. Доступ: user/admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
[
  {
    "id": 2,
    "workspaceId": 1,
    "name": "Ролик",
    "description": "Подготовка ролика",
    "createdAt": "2026-12-04T09:00:00.000Z",
    "totalTasks": 1,
    "doneTasks": 0
  }
]
```

Типичные ошибки: 400, 404, 401, 403, 500.

#### POST /workspaces/:id/projects

Создать проект. Доступ: admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; `Content-Type: application/json`.

Request Body:
```json
{
  "name": "Ролик",
  "description": "Подготовка ролика"
}
```

Response Body (201):
```json
{
  "id": 2,
  "workspaceId": 1,
  "name": "Ролик",
  "description": "Подготовка ролика",
  "createdAt": "2026-12-04T09:00:00.000Z"
}
```

Типичные ошибки: 400, 404, 409, 401, 403, 413, 500.

#### GET /projects/:id

Проект со связанным пространством. Доступ: user/admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
{
  "id": 2,
  "workspaceId": 1,
  "name": "Ролик",
  "description": "Подготовка ролика",
  "createdAt": "2026-12-04T09:00:00.000Z",
  "workspace": {
    "id": 1,
    "name": "Канал 1",
    "description": "Исторические ролики",
    "createdAt": "2026-12-04T09:00:00.000Z"
  }
}
```

Типичные ошибки: 400, 404, 401, 403, 500.

#### GET /tasks

Список доступных задач и связанных данных. Доступ: user/admin. Параметры пути: нет. Query (все необязательные): `projectId`, `workspaceId` (ID), `status` (TODO/IN_PROGRESS/REVIEW/DONE), `mine` (true/false), `q` (строка до 120 символов). Например, `/tasks?projectId=2&mine=true`.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
[
  {
    "id": 4,
    "projectId": 2,
    "creatorId": 1,
    "assigneeId": 3,
    "title": "Собрать фотографии",
    "description": "Архивные фото",
    "status": "TODO",
    "priority": "HIGH",
    "dueAt": null,
    "sourceLinks": "https://example.com/materials",
    "resultUrl": "",
    "notes": "",
    "createdAt": "2026-12-04T09:00:00.000Z",
    "updatedAt": "2026-12-04T09:00:00.000Z",
    "completedAt": null,
    "assignee": {
      "id": 3,
      "name": "Коля",
      "email": "kolya@taskflow.test",
      "role": "user"
    },
    "creator": {
      "id": 1,
      "name": "Максат",
      "email": "max@taskflow.test",
      "role": "admin"
    },
    "project": {
      "id": 2,
      "workspaceId": 1,
      "name": "Ролик",
      "description": "Подготовка ролика",
      "createdAt": "2026-12-04T09:00:00.000Z",
      "workspace": {
        "id": 1,
        "name": "Канал 1",
        "description": "Исторические ролики",
        "createdAt": "2026-12-04T09:00:00.000Z"
      }
    }
  }
]
```

Типичные ошибки: 400, 401, 403, 500.

#### GET /tasks/:id

Задача по ID. Доступ: user/admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
{
  "id": 4,
  "projectId": 2,
  "creatorId": 1,
  "assigneeId": 3,
  "title": "Собрать фотографии",
  "description": "Архивные фото",
  "status": "TODO",
  "priority": "HIGH",
  "dueAt": null,
  "sourceLinks": "https://example.com/materials",
  "resultUrl": "",
  "notes": "",
  "createdAt": "2026-12-04T09:00:00.000Z",
  "updatedAt": "2026-12-04T09:00:00.000Z",
  "completedAt": null,
  "assignee": {
    "id": 3,
    "name": "Коля",
    "email": "kolya@taskflow.test",
    "role": "user"
  },
  "creator": {
    "id": 1,
    "name": "Максат",
    "email": "max@taskflow.test",
    "role": "admin"
  },
  "project": {
    "id": 2,
    "workspaceId": 1,
    "name": "Ролик",
    "description": "Подготовка ролика",
    "createdAt": "2026-12-04T09:00:00.000Z",
    "workspace": {
      "id": 1,
      "name": "Канал 1",
      "description": "Исторические ролики",
      "createdAt": "2026-12-04T09:00:00.000Z"
    }
  }
}
```

Типичные ошибки: 400, 404, 401, 403, 500.

#### POST /tasks

Создать и назначить задачу. Доступ: admin. Параметры пути: нет. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; `Content-Type: application/json`.

Request Body:
```json
{
  "projectId": 2,
  "title": "Собрать фотографии",
  "description": "Архивные фото",
  "assigneeId": 3,
  "priority": "HIGH",
  "sourceLinks": "https://example.com/materials"
}
```

Response Body (201):
```json
{
  "id": 4,
  "projectId": 2,
  "creatorId": 1,
  "assigneeId": 3,
  "title": "Собрать фотографии",
  "description": "Архивные фото",
  "status": "TODO",
  "priority": "HIGH",
  "dueAt": null,
  "sourceLinks": "https://example.com/materials",
  "resultUrl": "",
  "notes": "",
  "createdAt": "2026-12-04T09:00:00.000Z",
  "updatedAt": "2026-12-04T09:00:00.000Z",
  "completedAt": null,
  "assignee": {
    "id": 3,
    "name": "Коля",
    "email": "kolya@taskflow.test",
    "role": "user"
  },
  "creator": {
    "id": 1,
    "name": "Максат",
    "email": "max@taskflow.test",
    "role": "admin"
  },
  "project": {
    "id": 2,
    "workspaceId": 1,
    "name": "Ролик",
    "description": "Подготовка ролика",
    "createdAt": "2026-12-04T09:00:00.000Z",
    "workspace": {
      "id": 1,
      "name": "Канал 1",
      "description": "Исторические ролики",
      "createdAt": "2026-12-04T09:00:00.000Z"
    }
  }
}
```

Типичные ошибки: 400, 404, 409, 401, 403, 413, 500.

#### PATCH /tasks/:id

Изменить задачу. Доступ: admin / назначенный user (ограниченные поля). Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; `Content-Type: application/json`.

Request Body:
```json
{
  "status": "IN_PROGRESS",
  "notes": "Работа начата"
}
```

Response Body (200):
```json
{
  "id": 4,
  "projectId": 2,
  "creatorId": 1,
  "assigneeId": 3,
  "title": "Собрать фотографии",
  "description": "Архивные фото",
  "status": "IN_PROGRESS",
  "priority": "HIGH",
  "dueAt": null,
  "sourceLinks": "https://example.com/materials",
  "resultUrl": "",
  "notes": "Работа начата",
  "createdAt": "2026-12-04T09:00:00.000Z",
  "updatedAt": "2026-12-04T09:00:00.000Z",
  "completedAt": null,
  "assignee": {
    "id": 3,
    "name": "Коля",
    "email": "kolya@taskflow.test",
    "role": "user"
  },
  "creator": {
    "id": 1,
    "name": "Максат",
    "email": "max@taskflow.test",
    "role": "admin"
  },
  "project": {
    "id": 2,
    "workspaceId": 1,
    "name": "Ролик",
    "description": "Подготовка ролика",
    "createdAt": "2026-12-04T09:00:00.000Z",
    "workspace": {
      "id": 1,
      "name": "Канал 1",
      "description": "Исторические ролики",
      "createdAt": "2026-12-04T09:00:00.000Z"
    }
  }
}
```

Типичные ошибки: 400, 404, 409, 401, 403, 413, 500.

#### DELETE /tasks/:id

Удалить задачу. Доступ: admin. Путь: `id` — положительное целое число соответствующего ресурса. Query: нет.

Заголовки: `Authorization: Bearer <accessToken>`; тело отсутствует.

Request Body: отсутствует.

Response Body (200):
```json
{
  "deleted": true
}
```

Типичные ошибки: 400, 404, 409, 401, 403, 500.

### Поля и ограничения

- Регистрация: имя 2–120 символов, валидный email до 254 (приводится к нижнему регистру), пароль 8–128. Неизвестные поля запрещены.
- Пространство/проект: `name` (2–120) обязательно, `description` (до 5000) необязательно. Название пространства уникально; название проекта уникально внутри пространства.
- Создание задачи: `projectId`, `title` обязательны. `description`, `priority` (LOW/MEDIUM/HIGH), `assigneeId` (ID либо null), `dueAt` (ISO 8601 с часовым поясом либо null), `sourceLinks` (до 10000 символов, по одной HTTP/HTTPS ссылке на строку) необязательны. Начальный статус TODO; приоритет по умолчанию MEDIUM.
- PATCH: `title`, `description`, `priority`, `assigneeId`, `dueAt`, `sourceLinks`, `status`, `resultUrl` (HTTP/HTTPS либо пустая строка, до 2000), `notes` (до 5000). Хотя бы одно поле. `user` вправе отправлять только `status`, `resultUrl`, `notes` своей задачи с разрешённым переходом. `creatorId` и `projectId` изменять нельзя.
- GET списков: пустой результат возвращается как `[]`; чужие данные исключаются. Непосредственный запрос чужого ресурса возвращает 403.

## Тестирование и демонстрация

`npm.cmd test` — модульные тесты правил ролей и статусов без БД. `npm.cmd run test:api` — интеграционный сценарий с реальным PostgreSQL; сначала установить пакеты, настроить `.env` и применить миграцию. Рекомендуется отдельная тестовая БД. Тест создаёт записи с уникальными именами и удаляет их в finally.

Импортируйте `docs/TaskFlow.postman_collection.json` в Postman. Установите переменную коллекции `demoPassword` (локальное значение из `.env`), не экспортируйте её с реальным паролем. Запросы в порядке коллекции создают собственное демо-пространство, проект и задачу; тесты сохраняют ID и токены. Для запуска вручную используйте `docs/DEMO.md`.

## GitHub

```bash
git init
git add .
git status
git commit -m "TaskFlow coursework API and web interface"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

Сначала создайте пустой репозиторий на GitHub. Проверяйте `git status` перед коммитом: `.env`, пароли, токены и `node_modules` не публикуются. После `npm install` появится package-lock.json — его следует закоммитить для воспроизводимой установки через `npm ci`.

## Ограничения версии

Локальная учебная версия: нет загрузки больших файлов, чата, отдельной истории изменений, Telegram-интеграции, удаления/редактирования проектов и пространств, автоматического создания этапов и публичного размещения. Списки без пагинации рассчитаны на небольшую команду. JWT хранится в sessionStorage вкладки; выход удаляет локальный токен, серверная отзывная сессия не реализована. Перед размещением в интернете нужны HTTPS, rate limiting для auth, отдельный аудит безопасности, резервное копирование, проверка деплоя и политика работы с токенами.

## Официальная документация

- Node.js: https://nodejs.org/docs/latest-v22.x/api/
- Express: https://expressjs.com/
- Prisma: https://www.prisma.io/docs/
- PostgreSQL: https://www.postgresql.org/docs/
- JWT: https://jwt.io/
- Zod: https://v3.zod.dev/
- Argon2: https://github.com/ranisalt/node-argon2
- Postman: https://learning.postman.com/
#   T a s k F l o w  
 