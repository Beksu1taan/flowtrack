const { EXPENSE_CATEGORIES, INCOME_CATEGORIES } = require("../lib/categories");

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ "application/json": { schema } });
const ok = (description, schema) => ({ description, content: json(schema) });
const err = (description) => ({ description, content: json(ref("Error")) });
const idParam = { name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } };

const errors = {
  400: err("Ошибка валидации"),
  401: err("Нет токена или он истёк"),
  429: err("Слишком много запросов"),
};

module.exports = {
  openapi: "3.0.3",
  info: {
    title: "FlowTrack API",
    version: "1.0.0",
    description:
      "REST API умного трекера бюджета. Все приватные маршруты требуют заголовок `Authorization: Bearer <token>`, который выдаётся при регистрации и входе.",
  },
  servers: [{ url: "/api", description: "Текущий сервер" }],
  tags: [
    { name: "Meta" },
    { name: "Auth" },
    { name: "Profile" },
    { name: "Transactions" },
    { name: "Import" },
    { name: "Rules" },
    { name: "Goal" },
    { name: "Insights" },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: { type: "string", example: "Укажи сумму больше нуля" },
          details: { type: "object", additionalProperties: { type: "string" } },
        },
        required: ["error"],
      },
      User: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Бексултан" },
          email: { type: "string", format: "email" },
          aiConsent: { type: "boolean" },
        },
      },
      AuthResponse: {
        type: "object",
        properties: { token: { type: "string" }, user: ref("User") },
      },
      RegisterRequest: {
        type: "object",
        required: ["name", "email", "password", "consent"],
        properties: {
          name: { type: "string", example: "Бексултан" },
          email: { type: "string", format: "email", example: "demo@flowtrack.kz" },
          password: { type: "string", minLength: 8, example: "secret123", description: "Минимум 8 символов, буквы и цифры" },
          consent: { type: "boolean", example: true, description: "Согласие на обработку персональных данных" },
          aiConsent: { type: "boolean", example: false },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", example: "demo@flowtrack.kz" },
          password: { type: "string", example: "secret123" },
        },
      },
      Transaction: {
        type: "object",
        properties: {
          id: { type: "integer", example: 42 },
          amount: { type: "number", example: 2350 },
          type: { type: "string", enum: ["income", "expense"] },
          category: { type: "string", enum: [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES] },
          date: { type: "string", format: "date", example: "2026-12-05" },
          description: { type: "string", nullable: true, example: "Yandex.Go" },
          source: { type: "string", example: "manual" },
        },
      },
      TransactionInput: {
        type: "object",
        required: ["amount", "type", "category"],
        properties: {
          amount: { type: "number", example: 2350 },
          type: { type: "string", enum: ["income", "expense"] },
          category: { type: "string", example: "transport" },
          date: { type: "string", format: "date", example: "2026-12-05", description: "По умолчанию сегодня, не в будущем" },
          description: { type: "string", maxLength: 250, example: "Yandex.Go" },
        },
      },
      CategoryChange: {
        type: "object",
        required: ["category"],
        properties: {
          category: { type: "string", example: "food" },
          remember: { type: "boolean", description: "Сохранить правило и применить к похожим операциям" },
        },
      },
      PreviewRow: {
        allOf: [
          ref("TransactionInput"),
          {
            type: "object",
            properties: {
              hash: { type: "string", example: "3f5a…" },
              duplicate: { type: "boolean" },
              categorySource: { type: "string", enum: ["rule", "dict", "ai", "default"] },
            },
          },
        ],
      },
      Goal: {
        type: "object",
        nullable: true,
        properties: {
          id: { type: "integer" },
          title: { type: "string", example: "MacBook" },
          target_amount: { type: "number", example: 1000000 },
          start_amount: { type: "number", example: 0 },
          start_date: { type: "string", format: "date" },
          deadline: { type: "string", format: "date" },
        },
      },
      GoalInput: {
        type: "object",
        required: ["target_amount", "deadline"],
        properties: {
          title: { type: "string", example: "MacBook" },
          target_amount: { type: "number", example: 1000000 },
          start_amount: { type: "number", example: 0 },
          deadline: { type: "string", format: "date", example: "2027-03-01" },
          restart: { type: "boolean" },
        },
      },
      Rule: {
        type: "object",
        properties: { id: { type: "integer" }, pattern: { type: "string", example: "coffee boom" }, category: { type: "string" } },
      },
      Insights: {
        type: "object",
        properties: {
          stats: { type: "object", description: "Прогноз до конца месяца, регулярные платежи, цель, ряд по дням" },
          message: { type: "string" },
          aiMessage: { type: "string", nullable: true },
          aiEnabled: { type: "boolean" },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": {
      get: { tags: ["Meta"], summary: "Состояние сервера", security: [], responses: { 200: ok("OK", { type: "object" }) } },
    },
    "/categories": {
      get: { tags: ["Meta"], summary: "Список категорий", security: [], responses: { 200: ok("OK", { type: "object" }) } },
    },
    "/register": {
      post: {
        tags: ["Auth"],
        summary: "Регистрация",
        security: [],
        requestBody: { required: true, content: json(ref("RegisterRequest")) },
        responses: { 201: ok("Создан, возвращает токен", ref("AuthResponse")), 400: errors[400], 409: err("Email уже занят"), 429: errors[429] },
      },
    },
    "/login": {
      post: {
        tags: ["Auth"],
        summary: "Вход",
        security: [],
        requestBody: { required: true, content: json(ref("LoginRequest")) },
        responses: { 200: ok("OK", ref("AuthResponse")), 400: errors[400], 401: err("Неверный email или пароль"), 429: err("10 неудачных попыток за 15 минут") },
      },
    },
    "/me": {
      get: { tags: ["Profile"], summary: "Профиль", responses: { 200: ok("OK", ref("User")), 401: errors[401] } },
      patch: {
        tags: ["Profile"],
        summary: "Изменить согласия",
        requestBody: { content: json({ type: "object", properties: { aiConsent: { type: "boolean" }, consent: { type: "boolean" } } }) },
        responses: { 200: ok("OK", ref("User")), 401: errors[401] },
      },
      delete: {
        tags: ["Profile"],
        summary: "Удалить аккаунт и все данные",
        requestBody: { required: true, content: json({ type: "object", required: ["password"], properties: { password: { type: "string" } } }) },
        responses: { 200: ok("Удалён", { type: "object" }), 400: errors[400], 401: err("Неверный пароль") },
      },
    },
    "/me/export": {
      get: { tags: ["Profile"], summary: "Выгрузить все свои данные", responses: { 200: ok("JSON со всеми данными", { type: "object" }), 401: errors[401] } },
    },
    "/transactions": {
      get: { tags: ["Transactions"], summary: "Список операций", responses: { 200: ok("OK", { type: "array", items: ref("Transaction") }), 401: errors[401] } },
      post: {
        tags: ["Transactions"],
        summary: "Создать операцию",
        requestBody: { required: true, content: json(ref("TransactionInput")) },
        responses: { 201: ok("Создана", ref("Transaction")), ...errors },
      },
      delete: { tags: ["Transactions"], summary: "Удалить все свои операции", responses: { 200: ok("OK", { type: "object", properties: { deleted: { type: "integer" } } }), 401: errors[401] } },
    },
    "/transactions/{id}": {
      parameters: [idParam],
      get: { tags: ["Transactions"], summary: "Одна операция", responses: { 200: ok("OK", ref("Transaction")), 401: errors[401], 404: err("Не найдена или чужая") } },
      put: {
        tags: ["Transactions"],
        summary: "Полностью изменить операцию",
        requestBody: { required: true, content: json(ref("TransactionInput")) },
        responses: { 200: ok("Изменена", ref("Transaction")), ...errors, 404: err("Не найдена или чужая") },
      },
      patch: {
        tags: ["Transactions"],
        summary: "Сменить категорию (с правилом «запомнить»)",
        requestBody: { required: true, content: json(ref("CategoryChange")) },
        responses: { 200: ok("OK", { type: "object", properties: { ok: { type: "boolean" }, alsoUpdated: { type: "integer" } } }), ...errors, 404: err("Не найдена") },
      },
      delete: { tags: ["Transactions"], summary: "Удалить операцию", responses: { 200: ok("Удалена", { type: "object" }), 401: errors[401], 404: err("Не найдена или чужая") } },
    },
    "/import/preview": {
      post: {
        tags: ["Import"],
        summary: "Разобрать выписку без сохранения",
        requestBody: {
          required: true,
          content: { "multipart/form-data": { schema: { type: "object", properties: { file: { type: "string", format: "binary" } } } } },
        },
        responses: {
          200: ok("Операции для проверки", { type: "object", properties: { bank: { type: "string" }, aiUsed: { type: "boolean" }, rows: { type: "array", items: ref("PreviewRow") } } }),
          400: err("Нет файла, неверный тип или подмена содержимого"),
          401: errors[401],
          413: err("Файл больше 15 МБ"),
          422: err("Не удалось найти операции"),
        },
      },
    },
    "/import/commit": {
      post: {
        tags: ["Import"],
        summary: "Сохранить выбранные операции",
        requestBody: {
          required: true,
          content: json({
            type: "object",
            required: ["rows"],
            properties: {
              bank: { type: "string" },
              rows: { type: "array", items: ref("PreviewRow") },
              rules: { type: "array", items: { type: "object", properties: { description: { type: "string" }, category: { type: "string" } } } },
            },
          }),
        },
        responses: {
          201: ok("Сохранено", { type: "object", properties: { inserted: { type: "integer" }, skipped: { type: "integer" }, rulesSaved: { type: "integer" } } }),
          ...errors,
        },
      },
    },
    "/rules": {
      get: { tags: ["Rules"], summary: "Мои правила категорий", responses: { 200: ok("OK", { type: "array", items: ref("Rule") }), 401: errors[401] } },
    },
    "/rules/{id}": {
      parameters: [idParam],
      delete: { tags: ["Rules"], summary: "Удалить правило", responses: { 200: ok("OK", { type: "object" }), 401: errors[401], 404: err("Не найдено") } },
    },
    "/goal": {
      get: { tags: ["Goal"], summary: "Цель накопления", responses: { 200: ok("Цель или null", ref("Goal")), 401: errors[401] } },
      put: {
        tags: ["Goal"],
        summary: "Создать или изменить цель",
        requestBody: { required: true, content: json(ref("GoalInput")) },
        responses: { 200: ok("OK", ref("Goal")), ...errors },
      },
      delete: { tags: ["Goal"], summary: "Удалить цель", responses: { 200: ok("OK", { type: "object" }), 401: errors[401], 404: err("Цели нет") } },
    },
    "/insights": {
      get: {
        tags: ["Insights"],
        summary: "Прогноз до конца месяца и совет",
        parameters: [
          { name: "lang", in: "query", schema: { type: "string", enum: ["ru", "en"] } },
          { name: "today", in: "query", schema: { type: "string", format: "date" }, description: "Для тестов: считать на эту дату" },
          { name: "ai", in: "query", schema: { type: "string", enum: ["0", "1"] }, description: "0 — без запроса к AI" },
        ],
        responses: { 200: ok("OK", ref("Insights")), 401: errors[401] },
      },
    },
  },
};
