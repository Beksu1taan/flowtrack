const { describe, it, before, after, afterEach } = require("node:test");
const assert = require("node:assert");
const { setup, teardown, createUser, api } = require("./helpers");
const ai = require("../../lib/ai");

const original = { isEnabled: ai.isEnabled, converse: ai.converse, search: ai.search };

describe("AI-помощник", () => {
  let user;
  let noAi;

  before(async () => {
    await setup();
    user = await createUser({ aiConsent: true });
    noAi = await createUser({ aiConsent: false });
    await api()
      .post("/api/transactions")
      .set(user.auth)
      .send({ amount: 4500, type: "expense", category: "food", date: "2026-12-02", description: "GLOVO ALMATY" });
  });
  afterEach(() => Object.assign(ai, original));
  after(teardown);

  it("требует авторизацию", async () => {
    const res = await api().post("/api/assistant/chat").send({ messages: [{ role: "user", content: "привет" }] });
    assert.strictEqual(res.status, 401);
  });

  it("проверяет сообщения", async () => {
    ai.isEnabled = () => true;
    const empty = await api().post("/api/assistant/chat").set(user.auth).send({ messages: [] });
    assert.strictEqual(empty.status, 400);
    const last = await api()
      .post("/api/assistant/chat")
      .set(user.auth)
      .send({ messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }] });
    assert.strictEqual(last.status, 400);
  });

  it("без ключа на сервере отвечает 503", async () => {
    ai.isEnabled = () => false;
    const res = await api().post("/api/assistant/chat").set(user.auth).send({ messages: [{ role: "user", content: "сколько потратил?" }] });
    assert.strictEqual(res.status, 503);
  });

  it("без согласия на AI отвечает 403", async () => {
    ai.isEnabled = () => true;
    const res = await api().post("/api/assistant/chat").set(noAi.auth).send({ messages: [{ role: "user", content: "сколько потратил?" }] });
    assert.strictEqual(res.status, 403);
  });

  it("вызывает инструмент и отвечает по данным пользователя", async () => {
    ai.isEnabled = () => true;
    const seen = [];
    ai.converse = async ({ messages, tools }) => {
      seen.push(messages);
      assert.ok(tools.find((t) => t.name === "spending_by_category"));
      if (seen.length === 1) {
        return {
          stop_reason: "tool_use",
          content: [{ type: "tool_use", id: "t1", name: "spending_by_category", input: { from: "2026-12-01", to: "2026-12-31" } }],
        };
      }
      const result = JSON.parse(messages[messages.length - 1].content[0].content);
      return { stop_reason: "end_turn", content: [{ type: "text", text: `На еду ${result.categories[0].total} ₸` }] };
    };
    const res = await api()
      .post("/api/assistant/chat")
      .set(user.auth)
      .send({ messages: [{ role: "user", content: "Сколько я потратил на еду в декабре?" }] });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.reply, "На еду 4500 ₸");
    assert.deepStrictEqual(res.body.tools, ["spending_by_category"]);
    assert.strictEqual(seen.length, 2);
  });

  it("если AI упал, отвечает 502 и не падает сам", async () => {
    ai.isEnabled = () => true;
    ai.converse = async () => {
      throw new Error("network");
    };
    const res = await api().post("/api/assistant/chat").set(user.auth).send({ messages: [{ role: "user", content: "прогноз?" }] });
    assert.strictEqual(res.status, 502);
  });

  it("ищет скидки по привычкам и оставляет только ссылки из поиска", async () => {
    ai.isEnabled = () => true;
    let prompt = "";
    ai.search = async ({ messages }) => {
      prompt = messages[0].content;
      return {
        stop_reason: "end_turn",
        content: [
          { type: "web_search_tool_result", content: [{ url: "https://glovo.kz/promo" }] },
          {
            type: "text",
            text: JSON.stringify({
              summary: "До конца месяца хватает",
              tips: [
                { place: "Glovo", title: "Промокод на доставку", text: "Ты часто заказываешь", saving: 3000, url: "https://glovo.kz/promo" },
                { place: "Kfc", title: "Выдуманная акция", text: "x", saving: 1000, url: "https://not-from-search.kz" },
              ],
            }),
          },
        ],
      };
    };
    const res = await api().post("/api/assistant/deals").set(user.auth).send({ lat: 43.2389, lon: 76.8897 });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.tips.length, 2);
    assert.strictEqual(res.body.tips[0].url, "https://glovo.kz/promo");
    assert.strictEqual(res.body.tips[1].url, null);
    assert.ok(prompt.includes("GLOVO"));
    assert.ok(prompt.includes("43.24"));
    const again = await api().post("/api/assistant/deals").set(user.auth).send({ lat: 43.2389, lon: 76.8897 });
    assert.strictEqual(again.body.cached, true);
  });

  it("без расходов не тратит запрос к AI", async () => {
    ai.isEnabled = () => true;
    const empty = await createUser({ aiConsent: true });
    const res = await api().post("/api/assistant/deals").set(empty.auth).send({});
    assert.strictEqual(res.status, 422);
  });
});
