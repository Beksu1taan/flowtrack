const { describe, it, before, after } = require("node:test");
const assert = require("node:assert");
const { setup, teardown, createUser, api, db } = require("./helpers");

describe("Операции: CRUD и права доступа", () => {
  let owner;
  let stranger;
  let txId;

  before(async () => {
    await setup();
    owner = await createUser();
    stranger = await createUser();
  });
  after(teardown);

  it("создаёт операцию (POST → 201)", async () => {
    const res = await api()
      .post("/api/transactions")
      .set(owner.auth)
      .send({ amount: 2350, type: "expense", category: "transport", date: "2026-11-03", description: "Yandex.Go" });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.amount, 2350);
    assert.strictEqual(res.body.description, "Yandex.Go");
    txId = res.body.id;
  });

  it("хранит описание зашифрованным, а отдаёт расшифрованным", async () => {
    const [[row]] = await db().query("SELECT description FROM transactions WHERE id = ?", [txId]);
    assert.match(row.description, /^enc:v1:/);
    const res = await api().get(`/api/transactions/${txId}`).set(owner.auth);
    assert.strictEqual(res.body.description, "Yandex.Go");
  });

  it("возвращает список только своих операций", async () => {
    await api().post("/api/transactions").set(stranger.auth).send({ amount: 999, type: "expense", category: "food" }).expect(201);
    const res = await api().get("/api/transactions").set(owner.auth);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.length, 1);
    assert.strictEqual(res.body[0].id, txId);
  });

  it("полностью изменяет операцию (PUT)", async () => {
    const res = await api()
      .put(`/api/transactions/${txId}`)
      .set(owner.auth)
      .send({ amount: 3100, type: "expense", category: "food", date: "2026-11-04", description: "Glovo" });
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(
      { amount: res.body.amount, category: res.body.category, date: res.body.date, description: res.body.description },
      { amount: 3100, category: "food", date: "2026-11-04", description: "Glovo" }
    );
    const [[row]] = await db().query("SELECT amount, category FROM transactions WHERE id = ?", [txId]);
    assert.strictEqual(row.amount, 3100);
    assert.strictEqual(row.category, "food");
  });

  it("проверяет данные на сервере", async () => {
    const cases = [
      [{ amount: 0, type: "expense", category: "food" }, "amount"],
      [{ amount: 100, type: "expense", category: "pizza" }, "category"],
      [{ amount: 100, type: "income", category: "food" }, "category"],
      [{ amount: 100, type: "expense", category: "food", date: "2999-01-01" }, "date"],
      [{ amount: 100, type: "gift", category: "food" }, "type"],
    ];
    for (const [body, field] of cases) {
      const res = await api().post("/api/transactions").set(owner.auth).send(body);
      assert.strictEqual(res.status, 400, JSON.stringify(body));
      assert.ok(res.body.details[field], `${field}: ${JSON.stringify(res.body)}`);
    }
  });

  it("не даёт читать, менять и удалять чужие операции", async () => {
    assert.strictEqual((await api().get(`/api/transactions/${txId}`).set(stranger.auth)).status, 404);
    assert.strictEqual(
      (await api().put(`/api/transactions/${txId}`).set(stranger.auth).send({ amount: 1, type: "expense", category: "food" })).status,
      404
    );
    assert.strictEqual((await api().patch(`/api/transactions/${txId}`).set(stranger.auth).send({ category: "other" })).status, 404);
    assert.strictEqual((await api().delete(`/api/transactions/${txId}`).set(stranger.auth)).status, 404);
    const [[row]] = await db().query("SELECT COUNT(*) AS n FROM transactions WHERE id = ?", [txId]);
    assert.strictEqual(row.n, 1);
  });

  it("отвечает 400 на неверный id", async () => {
    assert.strictEqual((await api().get("/api/transactions/abc").set(owner.auth)).status, 400);
  });

  it("меняет категорию и запоминает правило для похожих операций", async () => {
    const second = await api()
      .post("/api/transactions")
      .set(owner.auth)
      .send({ amount: 2800, type: "expense", category: "food", description: "Glovo" });
    const res = await api().patch(`/api/transactions/${txId}`).set(owner.auth).send({ category: "entertainment", remember: true });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.alsoUpdated, 1);
    const updated = await api().get(`/api/transactions/${second.body.id}`).set(owner.auth);
    assert.strictEqual(updated.body.category, "entertainment");
    const rules = await api().get("/api/rules").set(owner.auth);
    assert.deepStrictEqual(rules.body.map((r) => [r.pattern, r.category]), [["glovo", "entertainment"]]);
  });

  it("удаляет операцию (DELETE) и после этого её нет", async () => {
    await api().delete(`/api/transactions/${txId}`).set(owner.auth).expect(200);
    assert.strictEqual((await api().get(`/api/transactions/${txId}`).set(owner.auth)).status, 404);
    assert.strictEqual((await api().delete(`/api/transactions/${txId}`).set(owner.auth)).status, 404);
  });

  it("не даёт вставить операцию несуществующего пользователя (FOREIGN KEY)", async () => {
    await assert.rejects(
      db().query("INSERT INTO transactions (user_id, amount, category, type, date) VALUES (999999, 1, 'food', 'expense', '2026-01-01')"),
      /foreign key/i
    );
  });
});
