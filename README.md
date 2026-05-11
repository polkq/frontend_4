# Контрольная работа №4 (Frontend + Backend)

В этом репозитории собраны практические работы 19, 20, 21, 22, 23.

## Практика 19 — Работа с PostgreSQL

### Что сделано
- Создан backend-проект на `Node.js + Express`.
- Подключена PostgreSQL через библиотеку `pg`.
- Реализована автоматическая инициализация таблицы `users` при старте сервера.
- Сделан полный CRUD для пользователей по маршрутам из задания:
  - `POST /api/users`
  - `GET /api/users`
  - `GET /api/users/:id`
  - `PATCH /api/users/:id`
  - `DELETE /api/users/:id`
- Добавлена валидация входных данных:
  - `first_name` и `last_name` не пустые строки;
  - `age` — целое число `>= 0`;
  - `id` в маршруте — положительное целое число.
- Поля времени `created_at` и `updated_at` сохраняются в формате Unix timestamp (миллисекунды).

### Структура
- `src/server.js` — сервер, подключение к БД, SQL-запросы и маршруты API.
- `.env.example` — пример переменных окружения для подключения к PostgreSQL.

### Как запустить
1. Установить PostgreSQL и создать БД (например, `frontend_kr_4`).
2. Скопировать `.env.example` в `.env` и заполнить значения под свою БД.
3. Установить зависимости:
   - `npm install`
4. Запустить сервер:
   - `npm run start`
5. Сервер будет доступен на `http://localhost:3000`.

### Запуск через Docker Compose
Реализована контейнеризация в 3 сервиса:
- `db` — PostgreSQL
- `backend` — Node.js API
- `frontend` — Nginx со статической страницей и прокси `/api` в backend

Шаги:
1. Создать `.env` на основе `.env.example`.
2. Запустить:
   - `docker compose up --build -d`
3. Проверка:
   - frontend: `http://localhost:8080`
   - backend health: `http://localhost:3000/health`
4. Остановить:
   - `docker compose down`

Важно:
- В Docker ручное создание БД не требуется.
- База `frontend_kr_4` создается автоматически контейнером `postgres` (через `POSTGRES_DB`).
- Таблица `users` создается автоматически init-скриптом `db/init/01-init.sql` при первом старте.

Файлы контейнеризации:
- `docker-compose.yml`
- `Dockerfile` (backend)
- `frontend/Dockerfile`
- `frontend/nginx.conf`
- `frontend/index.html`
- `frontend/practice20.html`
- `.dockerignore`

### Быстрая проверка API
- Создание пользователя:
  - `POST http://localhost:3000/api/users`
  - body:
    ```json
    {
      "first_name": "Ivan",
      "last_name": "Petrov",
      "age": 21
    }
    ```
- Получение всех пользователей:
  - `GET http://localhost:3000/api/users`
- Получение пользователя по id:
  - `GET http://localhost:3000/api/users/1`
- Обновление пользователя:
  - `PATCH http://localhost:3000/api/users/1`
- Удаление пользователя:
  - `DELETE http://localhost:3000/api/users/1`

### Скриншот приложения
![Практика 19 — главный экран](./photos/19/main_screen.png)

---

## Практика 20
### Что сделано
- Реализован отдельный backend для NoSQL-практики на `Express + MongoDB + Mongoose`.
- Создана модель пользователя с полями:
  - `_id` (ObjectId),
  - `first_name`,
  - `last_name`,
  - `age`,
  - `created_at` (unix timestamp),
  - `updated_at` (unix timestamp).
- Реализован полный CRUD через MongoDB:
  - `POST /api/users`
  - `GET /api/users`
  - `GET /api/users/:id`
  - `PATCH /api/users/:id`
  - `DELETE /api/users/:id`
- Добавлен health-эндпоинт: `GET /health`.

### Где находится реализация
- `src/practice20/server.js`

### Docker (автозапуск без ручных действий)
В `docker-compose.yml` добавлены сервисы:
- `mongo` — MongoDB;
- `backend_practice20` — backend практики 20.
- `frontend_practice19` — фронт практики 19 (синий), порт `8080`.
- `frontend_practice20` — отдельный фронт практики 20 (зеленый), порт `8081`.

Оба frontend сервиса используют один и тот же `frontend/Dockerfile` (без дополнительных Dockerfile).

Запуск:
- `docker compose up --build -d`

Проверка:
- API практики 20: `http://localhost:3001/api/users`
- health: `http://localhost:3001/health`
- frontend практики 19: `http://localhost:8080`
- frontend практики 20: `http://localhost:8081`

### Локальный запуск (без Docker)
- `npm run start:practice20`

### Скриншот приложения
![Практика 20 — главный экран](./photos/20/main_screen.png)

## Практика 21
### Что сделано
- Реализован отдельный backend `practice21` с авторизацией и ролями (`user`, `seller`, `admin`).
- Подключен Redis для кэширования ответов.
- Реализовано кэширование по требованиям:
  - `GET /api/users` — кэш 1 минута;
  - `GET /api/users/:id` — кэш 1 минута;
  - `GET /api/products` — кэш 10 минут;
  - `GET /api/products/:id` — кэш 10 минут.
- Добавлена инвалидация кэша:
  - при изменении/блокировке пользователей;
  - при создании/изменении/удалении товаров.
- В ответах кэшируемых маршрутов возвращается поле `source` (`server` или `cache`) для проверки работы кэша.

### Где находится реализация
- `src/practice21/server.js`

### Docker
В `docker-compose.yml` добавлены сервисы:
- `redis` — Redis для кэширования;
- `backend_practice21` — сервер практики 21.

Запуск:
- `docker compose up --build -d`

Проверка:
- API практики 21: `http://localhost:3002`
- health: `http://localhost:3002/health`

### Быстрый тест кэша
1. Логин под админом (предсоздан): `admin / admin123`.
2. Получить `accessToken`.
3. Два раза вызвать `GET /api/products` с `Authorization: Bearer <token>`.
4. Первый ответ будет с `source: "server"`, второй — с `source: "cache"`.

## Практика 22
### Что сделано
- Подготовлены 3 backend-инстанса для демонстрации балансировки:
  - `practice22_backend1`
  - `practice22_backend2`
  - `practice22_backend3` (резервный `backup`)
- Реализован backend-сервер практики 22, который возвращает имя инстанса, обработавшего запрос.
- Настроен Nginx как балансировщик нагрузки (`round robin`) через `upstream`.
- Добавлены параметры отказоустойчивости:
  - `max_fails=2`
  - `fail_timeout=30s`
- Настроен альтернативный пример балансировки через HAProxy (`roundrobin` + `check`).

### Где находится реализация
- `src/practice22/server.js`
- `infra/practice22/nginx.conf`
- `infra/practice22/haproxy.cfg`

### Docker Compose сервисы
- `practice22_backend1`, `practice22_backend2`, `practice22_backend3`
- `practice22_nginx_lb` — доступ на `http://localhost:8082`
- `practice22_haproxy_lb` — доступ на `http://localhost:8083`

### Как проверить
1. Запустить стек:
   - `docker compose up --build -d`
2. Выполнить несколько запросов:
   - `curl http://localhost:8082`
   - `curl http://localhost:8083`
3. В ответах будет меняться поле `instance`, что подтверждает распределение нагрузки.
4. Для проверки fallback можно остановить один из основных бэкендов и увидеть, что трафик продолжит обслуживаться.

## Практика 23
### Что сделано
- Создан отдельный стенд контейнеризации в папке `practice23`.
- Реализованы 3 идентичных backend-сервиса на `Node.js + Express`:
  - `backend1`
  - `backend2`
  - `backend3` (резервный `backup`)
- Каждый backend отвечает на `GET /` с идентификатором сервера (`server`), как требуется в задании.
- Настроен `Nginx` как балансировщик нагрузки перед backend-сервисами.
- Добавлены настройки отказоустойчивости:
  - `max_fails=2`
  - `fail_timeout=30s`
- Все сервисы описаны в отдельном `docker-compose.yml` и объединены в общую сеть.

### Файлы практики 23
- `practice23/backend/server.js`
- `practice23/backend/package.json`
- `practice23/backend/Dockerfile`
- `practice23/nginx.conf`
- `practice23/docker-compose.yml`

### Запуск
1. Перейти в папку:
   - `cd practice23`
2. Запустить стек:
   - `docker compose up --build`

Nginx доступен на:
- `http://localhost:8084`

### Проверка балансировки
- Несколько раз выполнить:
  - `curl http://localhost:8084`
- В ответах поле `server` будет чередоваться (`backend-1`, `backend-2`).
- `backend-3-backup` используется как резервный при недоступности основных.

### Проверка отказоустойчивости
1. Остановить один из backend-контейнеров:
   - `docker compose stop backend1`
2. Повторить запросы:
   - `curl http://localhost:8084`
3. Nginx продолжит обслуживать трафик через оставшиеся контейнеры.
