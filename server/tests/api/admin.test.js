const { describe, it, before, after } = require("node:test");
const assert = require("node:assert");
const { setup, teardown, createUser, api, db } = require("./helpers");

describe("Роли и администрирование", () => {
  let adminUser;
  let user;
  let other;

  before(async () => {
    await setup();
    adminUser = await createUser({ name: "Админ" });
    user = await createUser({ name: "Айгерим" });
    other = await createUser({ name: "Ерлан" });
    await db().query("UPDATE users SET role = 'admin' WHERE id = ?", [adminUser.user.id]);
    await api()
      .post("/api/transactions")
      .set(user.auth)
      .send({ amount: 12345, type: "expense", category: "food", date: "2026-12-02", description: "GLOVO ALMATY" });
  });
  after(teardown);

  it("новый пользователь получает роль user", async () => {
    assert.strictEqual(user.user.role, "user");
    const me = await api().get("/api/me").set(adminUser.auth);
    assert.strictEqual(me.body.role, "admin");
  });

  it("обычный пользователь не имеет доступа к /api/admin", async () => {
    for (const [method, path] of [["get", "/api/admin/stats"], ["get", "/api/admin/users"], ["get", "/api/admin/merchants"], ["delete", `/api/admin/users/${other.user.id}`]]) {
      const res = await api()[method](path).set(user.auth);
      assert.strictEqual(res.status, 403, path);
    }
    const anon = await api().get("/api/admin/users");
    assert.strictEqual(anon.status, 401);
  });

  it("админ видит пользователей, но не их суммы и описания", async () => {
    const res = await api().get("/api/admin/users?search=Айгерим").set(adminUser.auth);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.total, 1);
    const row = res.body.items[0];
    assert.strictEqual(row.transactionsCount, 1);
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes("12345"));
    assert.ok(!text.includes("GLOVO"));
    assert.strictEqual(row.password, undefined);
  });

  it("список пользователей поддерживает фильтр, сортировку и страницы", async () => {
    const page = await api().get("/api/admin/users?limit=2&page=1&sort=name&order=asc").set(adminUser.auth);
    assert.strictEqual(page.body.items.length, 2);
    assert.strictEqual(page.body.total, 3);
    const admins = await api().get("/api/admin/users?role=admin").set(adminUser.auth);
    assert.strictEqual(admins.body.total, 1);
    const bad = await api().get("/api/admin/users?role=root").set(adminUser.auth);
    assert.strictEqual(bad.status, 400);
  });

  it("статистика только агрегированная", async () => {
    const res = await api().get("/api/admin/stats").set(adminUser.auth);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.users.total, 3);
    assert.strictEqual(res.body.transactions.total, 1);
    assert.ok(!JSON.stringify(res.body).includes("12345"));
  });

  it("блокировка закрывает вход и действующий токен", async () => {
    const blocked = await api().patch(`/api/admin/users/${other.user.id}`).set(adminUser.auth).send({ blocked: true });
    assert.strictEqual(blocked.status, 200);
    assert.strictEqual(blocked.body.blocked, true);
    const withToken = await api().get("/api/transactions").set(other.auth);
    assert.strictEqual(withToken.status, 403);
    const login = await api().post("/api/login").send({ email: other.email, password: other.password });
    assert.strictEqual(login.status, 403);
    await api().patch(`/api/admin/users/${other.user.id}`).set(adminUser.auth).send({ blocked: false });
    const back = await api().get("/api/transactions").set(other.auth);
    assert.strictEqual(back.status, 200);
  });

  it("админ не может заблокировать или понизить себя", async () => {
    const self = await api().patch(`/api/admin/users/${adminUser.user.id}`).set(adminUser.auth).send({ role: "user" });
    assert.strictEqual(self.status, 400);
    const bad = await api().patch(`/api/admin/users/${user.user.id}`).set(adminUser.auth).send({ role: "god" });
    assert.strictEqual(bad.status, 400);
  });

  it("назначает роль и удаляет пользователя вместе с данными", async () => {
    const promoted = await api().patch(`/api/admin/users/${other.user.id}`).set(adminUser.auth).send({ role: "admin" });
    assert.strictEqual(promoted.body.role, "admin");
    const asNewAdmin = await api().get("/api/admin/stats").set(other.auth);
    assert.strictEqual(asNewAdmin.status, 200);
    const del = await api().delete(`/api/admin/users/${user.user.id}`).set(adminUser.auth);
    assert.strictEqual(del.status, 204);
    const [rows] = await db().query("SELECT COUNT(*) AS n FROM transactions WHERE user_id = ?", [user.user.id]);
    assert.strictEqual(rows[0].n, 0);
    const missing = await api().delete(`/api/admin/users/999999`).set(adminUser.auth);
    assert.strictEqual(missing.status, 404);
  });

  it("CRUD общего словаря магазинов", async () => {
    const created = await api().post("/api/admin/merchants").set(adminUser.auth).send({ key: "Coffee Boom", category: "food" });
    assert.strictEqual(created.status, 201);
    assert.strictEqual(created.body.key, "coffee boom");
    const list = await api().get("/api/admin/merchants?search=coffee").set(adminUser.auth);
    assert.strictEqual(list.body.total, 1);
    const updated = await api().put("/api/admin/merchants/coffee%20boom").set(adminUser.auth).send({ category: "entertainment" });
    assert.strictEqual(updated.body.category, "entertainment");
    const bad = await api().put("/api/admin/merchants/coffee%20boom").set(adminUser.auth).send({ category: "nope" });
    assert.strictEqual(bad.status, 400);
    const del = await api().delete("/api/admin/merchants/coffee%20boom").set(adminUser.auth);
    assert.strictEqual(del.status, 204);
    const gone = await api().delete("/api/admin/merchants/coffee%20boom").set(adminUser.auth);
    assert.strictEqual(gone.status, 404);
  });
});
