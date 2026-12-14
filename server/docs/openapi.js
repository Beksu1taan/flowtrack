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
    { name: "Assistant" },
    { name: "Admin", description: "Только для роли admin. Админ не видит суммы и описания операций пользователей" },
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
          role: { type: "string", enum: ["user", "admin"] },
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
      AdminUser: {
        type: "object",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          email: { type: "string" },
          role: { type: "string", enum: ["user", "admin"] },
          blocked: { type: "boolean" },
          aiConsent: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          transactionsCount: { type: "integer", description: "Только количество, без сумм" },
        },
      },
      Merchant: {
        type: "object",
        properties: { key: { type: "string", example: "coffee boom" }, category: { type: "string", example: "food" } },
      },
      ChatInput: {
        type: "object",
        required: ["messages"],
        properties: {
          messages: {
            type: "array",
            maxItems: 20,
            items: {
              type: "object",
              required: ["role", "content"],
              properties: {
                role: { type: "string", enum: ["user", "assistant"] },
                content: { type: "string", maxLength: 2000, example: "Сколько я потратил на еду в этом месяце?" },
              },
            },
          },
          lang: { type: "string", enum: ["ru", "en"] },
        },
      },
      ChatReply: {
        type: "object",
        properties: {
          reply: { type: "string", example: "В декабре на кафе и доставку ушло 48 300 ₸ — это 22% всех трат." },
          tools: { type: "array", items: { type: "string" }, example: ["spending_by_category"] },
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
    "/admin/stats": {
      get: {
        tags: ["Admin"],
        summary: "Общая статистика сервиса (только агрегаты)",
        responses: { 200: ok("OK", { type: "object" }), 401: errors[401], 403: err("Недостаточно прав") },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "Пользователи: поиск, фильтр, сортировка, страницы",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "role", in: "query", schema: { type: "string", enum: ["user", "admin"] } },
          { name: "status", in: "query", schema: { type: "string", enum: ["active", "blocked"] } },
          { name: "sort", in: "query", schema: { type: "string", enum: ["created", "name", "email"] } },
          { name: "order", in: "query", schema: { type: "string", enum: ["asc", "desc"] } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          200: ok("OK", { type: "object", properties: { items: { type: "array", items: ref("AdminUser") }, total: { type: "integer" }, page: { type: "integer" }, limit: { type: "integer" } } }),
          400: errors[400],
          401: errors[401],
          403: err("Недостаточно прав"),
        },
      },
    },
    "/admin/users/{id}": {
      patch: {
        tags: ["Admin"],
        summary: "Сменить роль или заблокировать",
        parameters: [idParam],
        requestBody: { required: true, content: json({ type: "object", properties: { role: { type: "string", enum: ["user", "admin"] }, blocked: { type: "boolean" } } }) },
        responses: { 200: ok("OK", ref("AdminUser")), 400: errors[400], 403: err("Недостаточно прав"), 404: err("Не найден"), 409: err("Нельзя убрать последнего администратора") },
      },
      delete: {
        tags: ["Admin"],
        summary: "Удалить пользователя вместе с его данными",
        parameters: [idParam],
        responses: { 204: { description: "Удалён" }, 400: errors[400], 403: err("Недостаточно прав"), 404: err("Не найден") },
      },
    },
    "/admin/merchants": {
      get: {
        tags: ["Admin"],
        summary: "Общий словарь «магазин → категория»",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: { 200: ok("OK", { type: "object", properties: { items: { type: "array", items: ref("Merchant") }, total: { type: "integer" } } }), 403: err("Недостаточно прав") },
      },
      post: {
        tags: ["Admin"],
        summary: "Добавить магазин в словарь",
        requestBody: { required: true, content: json(ref("Merchant")) },
        responses: { 201: ok("Создано", ref("Merchant")), 400: errors[400], 403: err("Недостаточно прав") },
      },
    },
    "/admin/merchants/{key}": {
      put: {
        tags: ["Admin"],
        summary: "Изменить категорию магазина",
        parameters: [{ name: "key", in: "path", required: true, schema: { type: "string" } }],
        requestBody: { required: true, content: json({ type: "object", properties: { category: { type: "string" } } }) },
        responses: { 200: ok("OK", ref("Merchant")), 400: errors[400], 403: err("Недостаточно прав"), 404: err("Не найден") },
      },
      delete: {
        tags: ["Admin"],
        summary: "Удалить магазин из словаря",
        parameters: [{ name: "key", in: "path", required: true, schema: { type: "string" } }],
        responses: { 204: { description: "Удалён" }, 403: err("Недостаточно прав"), 404: err("Не найден") },
      },
    },
    "/assistant/chat": {
      post: {
        tags: ["Assistant"],
        summary: "Вопрос AI-помощнику",
        description:
          "AI-агент на Claude отвечает по данным пользователя. Сам вызывает инструменты: итоги за период, траты по категориям, топ магазинов, поиск операций, итоги по месяцам, прогноз и цель. Нужны ANTHROPIC_API_KEY на сервере и согласие пользователя на AI.",
        requestBody: { required: true, content: json(ref("ChatInput")) },
        responses: {
          200: ok("Ответ помощника", ref("ChatReply")),
          400: errors[400],
          401: errors[401],
          403: err("AI выключен в настройках пользователя"),
          429: errors[429],
          502: err("AI временно недоступен"),
          503: err("На сервере нет ключа AI"),
        },
      },
    },
    "/assistant/deals": {
      post: {
        tags: ["Assistant"],
        summary: "Где сэкономить: скидки по привычкам пользователя",
        description:
          "Сервер считает привычки (любимые места, категории, средний чек) и остаток бюджета, а Claude ищет в интернете актуальные акции в Алматы и возвращает до 3 советов со ссылками на источники. Ссылки, которых не было в результатах поиска, отбрасываются. Результат кешируется на 6 часов, не больше 8 поисков в день.",
        requestBody: {
          content: json({
            type: "object",
            properties: {
              lat: { type: "number", example: 43.24 },
              lon: { type: "number", example: 76.92 },
              lang: { type: "string", enum: ["ru", "en"] },
              refresh: { type: "boolean" },
            },
          }),
        },
        responses: {
          200: ok("Советы", {
            type: "object",
            properties: {
              summary: { type: "string", nullable: true },
              tips: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    place: { type: "string", example: "Magnum" },
                    title: { type: "string", example: "−20% на готовую еду по вечерам" },
                    text: { type: "string" },
                    saving: { type: "integer", nullable: true, example: 6000 },
                    url: { type: "string", nullable: true },
                  },
                },
              },
              web: { type: "boolean" },
              cached: { type: "boolean" },
            },
          }),
          401: errors[401],
          403: err("AI выключен в настройках пользователя"),
          422: err("Нет расходов для анализа"),
          429: errors[429],
          502: err("AI временно недоступен"),
          503: err("На сервере нет ключа AI"),
        },
      },
    },
  },
};
