const { describe, it, before, after } = require("node:test");
const assert = require("node:assert");
const { setup, teardown, createUser, api, fixture } = require("./helpers");

describe("Цель и прогноз", () => {
  let user;

  before(async () => {
    await setup();
    user = await createUser();
  });
  after(teardown);

  it("без цели возвращает null, без данных — пустой прогноз", async () => {
    const goal = await api().get("/api/goal").set(user.auth);
    assert.strictEqual(goal.status, 200);
    assert.strictEqual(goal.body, null);
    const ins = await api().get("/api/insights?ai=0").set(user.auth);
    assert.strictEqual(ins.status, 200);
    assert.strictEqual(ins.body.stats.hasData, false);
  });

  it("проверяет цель на сервере", async () => {
    const past = await api().put("/api/goal").set(user.auth).send({ target_amount: 1000, deadline: "2020-01-01" });
    assert.strictEqual(past.status, 400);
    assert.ok(past.body.details.deadline);
    const zero = await api().put("/api/goal").set(user.auth).send({ target_amount: 0, deadline: "2030-01-01" });
    assert.strictEqual(zero.status, 400);
  });

  it("создаёт, изменяет и удаляет цель", async () => {
    const created = await api()
      .put("/api/goal")
      .set(user.auth)
      .send({ title: "MacBook", target_amount: 1000000, start_amount: 100000, deadline: "2030-01-01" });
    assert.strictEqual(created.status, 200);
    assert.strictEqual(created.body.title, "MacBook");
    assert.strictEqual(created.body.target_amount, 1000000);

    const updated = await api().put("/api/goal").set(user.auth).send({ title: "Отпуск", target_amount: 500000, deadline: "2030-06-01" });
    assert.strictEqual(updated.body.title, "Отпуск");
    assert.strictEqual(updated.body.start_date, created.body.start_date);

    await api().delete("/api/goal").set(user.auth).expect(200);
    assert.strictEqual((await api().delete("/api/goal").set(user.auth)).status, 404);
  });

  it("считает прогноз по данным из базы", async () => {
    const preview = await api().post("/api/import/preview").set(user.auth).attach("file", fixture("statement.csv"));
    await api().post("/api/import/commit").set(user.auth).send({ rows: preview.body.rows }).expect(201);
    await api().put("/api/goal").set(user.auth).send({ title: "MacBook", target_amount: 1000000, deadline: "2027-06-01" }).expect(200);

    const res = await api().get("/api/insights?ai=0&today=2026-11-10").set(user.auth);
    assert.strictEqual(res.status, 200);
    const s = res.body.stats;
    assert.strictEqual(s.hasData, true);
    assert.strictEqual(s.month, "2026-11");
    assert.strictEqual(s.incomeMTD, 650000);
    assert.strictEqual(s.spentMTD, 201021);
    assert.strictEqual(s.series.length, 30);
    assert.ok(s.goal && s.goal.title === "MacBook");
    assert.ok(typeof res.body.message === "string" && res.body.message.length > 20);
    assert.strictEqual(res.body.aiMessage, null);
  });

  it("отдаёт документацию API", async () => {
    const spec = await api().get("/api/openapi.json");
    assert.strictEqual(spec.status, 200);
    assert.strictEqual(spec.body.openapi, "3.0.3");
    assert.ok(spec.body.paths["/transactions/{id}"].put);
    const docs = await api().get("/api/docs/");
    assert.strictEqual(docs.status, 200);
  });

  it("отвечает 404 в JSON на неизвестный маршрут", async () => {
    const res = await api().get("/nope");
    assert.strictEqual(res.status, 404);
    assert.ok(res.body.error);
  });
});
