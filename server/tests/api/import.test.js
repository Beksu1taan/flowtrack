const { describe, it, before, after } = require("node:test");
const assert = require("node:assert");
const { setup, teardown, createUser, api, fixture } = require("./helpers");

describe("Импорт выписки", () => {
  let user;
  let preview;

  before(async () => {
    await setup();
    user = await createUser();
  });
  after(teardown);

  it("разбирает CSV и расставляет категории без сохранения", async () => {
    const res = await api().post("/api/import/preview").set(user.auth).attach("file", fixture("statement.csv"));
    assert.strictEqual(res.status, 200);
    preview = res.body;
    assert.strictEqual(preview.rows.length, 6);
    const byName = Object.fromEntries(preview.rows.map((r) => [r.description, r]));
    assert.strictEqual(byName["Yandex.Go"].category, "transport");
    assert.strictEqual(byName["GLOVO ALMATY"].category, "food");
    assert.strictEqual(byName["MAGNUM CASH&CARRY"].category, "groceries");
    assert.strictEqual(byName["Сауле К."].category, "transfers");
    assert.strictEqual(byName["ТОО Data Solutions зарплата"].type, "income");
    assert.ok(preview.rows.every((r) => /^[a-f0-9]{40}$/.test(r.hash) && r.duplicate === false));

    const list = await api().get("/api/transactions").set(user.auth);
    assert.strictEqual(list.body.length, 0);
  });

  it("сохраняет операции (commit → 201)", async () => {
    const res = await api().post("/api/import/commit").set(user.auth).send({ bank: "csv", rows: preview.rows });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.inserted, 6);
    const list = await api().get("/api/transactions").set(user.auth);
    assert.strictEqual(list.body.length, 6);
  });

  it("не создаёт дублей при повторной загрузке", async () => {
    const again = await api().post("/api/import/preview").set(user.auth).attach("file", fixture("statement.csv"));
    assert.ok(again.body.rows.every((r) => r.duplicate));
    const res = await api().post("/api/import/commit").set(user.auth).send({ bank: "csv", rows: again.body.rows });
    assert.strictEqual(res.body.inserted, 0);
    assert.strictEqual(res.body.skipped, 6);
  });

  it("отклоняет файл без операций и пустой commit", async () => {
    const res = await api()
      .post("/api/import/preview")
      .set(user.auth)
      .attach("file", Buffer.from("просто текст без операций"), { filename: "empty.csv", contentType: "text/csv" });
    assert.strictEqual(res.status, 422);
    const empty = await api().post("/api/import/commit").set(user.auth).send({ rows: [] });
    assert.strictEqual(empty.status, 400);
  });

  it("отклоняет опасные и подделанные файлы", async () => {
    const exe = await api()
      .post("/api/import/preview")
      .set(user.auth)
      .attach("file", Buffer.from("MZ..."), { filename: "virus.exe", contentType: "application/x-msdownload" });
    assert.strictEqual(exe.status, 400);

    const fake = await api()
      .post("/api/import/preview")
      .set(user.auth)
      .attach("file", fixture("fake.pdf"), { contentType: "application/pdf" });
    assert.strictEqual(fake.status, 400);

    const none = await api().post("/api/import/preview").set(user.auth);
    assert.strictEqual(none.status, 400);
  });

  it("требует вход для импорта", async () => {
    const res = await api().post("/api/import/preview").attach("file", fixture("statement.csv"));
    assert.strictEqual(res.status, 401);
  });
});
