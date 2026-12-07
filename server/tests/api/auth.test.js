const { describe, it, before, after } = require("node:test");
const assert = require("node:assert");
const jwt = require("jsonwebtoken");
const { setup, teardown, createUser, api, db } = require("./helpers");

describe("Аутентификация и доступ", () => {
  before(setup);
  after(teardown);

  it("регистрирует пользователя и возвращает токен", async () => {
    const res = await api()
      .post("/api/register")
      .send({ name: "Бексултан", email: "bek@test.kz", password: "secret123", consent: true });
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.token);
    assert.strictEqual(res.body.user.email, "bek@test.kz");
    assert.strictEqual(res.body.user.password, undefined);
  });

  it("хранит пароль только в виде bcrypt-хеша", async () => {
    const [[row]] = await db().query("SELECT password FROM users WHERE email = ?", ["bek@test.kz"]);
    assert.match(row.password, /^\$2[aby]\$10\$/);
    assert.notStrictEqual(row.password, "secret123");
  });

  it("не пускает дубликат email", async () => {
    const res = await api()
      .post("/api/register")
      .send({ name: "Другой", email: "BEK@test.kz", password: "secret123", consent: true });
    assert.strictEqual(res.status, 409);
  });

  it("проверяет пароль, email и согласие на сервере", async () => {
    const weak = await api().post("/api/register").send({ name: "A", email: "a@test.kz", password: "123", consent: true });
    assert.strictEqual(weak.status, 400);
    assert.ok(weak.body.details.password);

    const badEmail = await api().post("/api/register").send({ name: "A", email: "not-an-email", password: "secret123", consent: true });
    assert.strictEqual(badEmail.status, 400);
    assert.ok(badEmail.body.details.email);

    const noConsent = await api().post("/api/register").send({ name: "A", email: "b@test.kz", password: "secret123" });
    assert.strictEqual(noConsent.status, 400);
    assert.ok(noConsent.body.details.consent);
  });

  it("входит с верным паролем и отказывает с неверным", async () => {
    const ok = await api().post("/api/login").send({ email: "bek@test.kz", password: "secret123" });
    assert.strictEqual(ok.status, 200);
    assert.ok(ok.body.token);

    const wrong = await api().post("/api/login").send({ email: "bek@test.kz", password: "wrong123" });
    assert.strictEqual(wrong.status, 401);

    const unknown = await api().post("/api/login").send({ email: "nobody@test.kz", password: "secret123" });
    assert.strictEqual(unknown.status, 401);
    assert.strictEqual(unknown.body.error, wrong.body.error);
  });

  it("закрывает приватные маршруты без токена", async () => {
    for (const path of ["/api/me", "/api/transactions", "/api/goal", "/api/insights", "/api/rules"]) {
      const res = await api().get(path);
      assert.strictEqual(res.status, 401, path);
    }
  });

  it("отклоняет поддельный, просроченный и alg=none токен", async () => {
    const user = await createUser();
    const forged = jwt.sign({ id: user.user.id }, "wrong-secret");
    const expired = jwt.sign({ id: user.user.id, exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ id: user.user.id })).toString("base64url")}.`;
    for (const token of [forged, expired, none]) {
      const res = await api().get("/api/me").set("Authorization", `Bearer ${token}`);
      assert.strictEqual(res.status, 401);
    }
    const good = await api().get("/api/me").set(user.auth);
    assert.strictEqual(good.status, 200);
  });

  it("блокирует подбор пароля после 10 ошибок", async () => {
    const user = await createUser();
    const codes = [];
    for (let i = 0; i < 11; i++) {
      const res = await api().post("/api/login").send({ email: user.email, password: `wrong${i}x1` });
      codes.push(res.status);
    }
    assert.deepStrictEqual(codes.slice(0, 10), Array(10).fill(401));
    assert.strictEqual(codes[10], 429);
  });

  it("удаляет аккаунт вместе со всеми данными (ON DELETE CASCADE)", async () => {
    const user = await createUser();
    await api().post("/api/transactions").set(user.auth).send({ amount: 500, type: "expense", category: "food" }).expect(201);
    await api().put("/api/goal").set(user.auth).send({ target_amount: 100000, deadline: "2030-01-01" }).expect(200);

    const wrong = await api().delete("/api/me").set(user.auth).send({ password: "wrong1234" });
    assert.strictEqual(wrong.status, 401);

    await api().delete("/api/me").set(user.auth).send({ password: user.password }).expect(200);
    const [[tx]] = await db().query("SELECT COUNT(*) AS n FROM transactions WHERE user_id = ?", [user.user.id]);
    const [[goal]] = await db().query("SELECT COUNT(*) AS n FROM goals WHERE user_id = ?", [user.user.id]);
    assert.strictEqual(tx.n, 0);
    assert.strictEqual(goal.n, 0);

    const after = await api().get("/api/me").set(user.auth);
    assert.strictEqual(after.status, 401);
  });
});
