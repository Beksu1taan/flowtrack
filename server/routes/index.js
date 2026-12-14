const { Router } = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { validate } = require("../validators");
const { statementFile } = require("../middleware/upload");
const limits = require("../middleware/rateLimits");
const asyncHandler = require("../middleware/asyncHandler");

const authValidator = require("../validators/authValidator");
const transactionValidator = require("../validators/transactionValidator");
const goalValidator = require("../validators/goalValidator");
const importValidator = require("../validators/importValidator");
const assistantValidator = require("../validators/assistantValidator");
const adminValidator = require("../validators/adminValidator");

const meta = require("../controllers/metaController");
const authController = require("../controllers/authController");
const me = require("../controllers/meController");
const transactions = require("../controllers/transactionController");
const importController = require("../controllers/importController");
const rules = require("../controllers/ruleController");
const goal = require("../controllers/goalController");
const insights = require("../controllers/insightsController");
const assistant = require("../controllers/assistantController");
const admin = require("../controllers/adminController");

const h = asyncHandler;
const router = Router();

router.get("/health", meta.health);
router.get("/categories", meta.categories);

router.post("/register", limits.registerLimiter, validate(authValidator.register), h(authController.register));
router.post("/login", limits.loginIpLimiter, limits.loginLimiter, validate(authValidator.login), h(authController.login));

router.use(requireAuth);

router.get("/me", h(me.getMe));
router.patch("/me", limits.writeLimiter, validate(authValidator.updateMe), h(me.updateMe));
router.delete("/me", validate(authValidator.deleteAccount), h(me.deleteMe));
router.get("/me/export", h(me.exportMe));

router.get("/transactions", h(transactions.list));
router.post("/transactions", limits.writeLimiter, validate(transactionValidator.transaction), h(transactions.create));
router.delete("/transactions", h(transactions.removeAll));
router.get("/transactions/:id", h(transactions.get));
router.put("/transactions/:id", limits.writeLimiter, validate(transactionValidator.transaction), h(transactions.update));
router.patch("/transactions/:id", limits.writeLimiter, validate(transactionValidator.categoryChange), h(transactions.changeCategory));
router.delete("/transactions/:id", h(transactions.remove));

router.post("/import/preview", limits.importLimiter, statementFile, h(importController.preview));
router.post("/import/commit", limits.writeLimiter, validate(importValidator.commit), h(importController.commit));

router.get("/rules", h(rules.list));
router.delete("/rules/:id", h(rules.remove));

router.get("/goal", h(goal.get));
router.put("/goal", limits.writeLimiter, validate(goalValidator.goal), h(goal.save));
router.delete("/goal", h(goal.remove));

router.get("/insights", h(insights.get));

router.post("/assistant/chat", limits.assistantLimiter, validate(assistantValidator.chat), h(assistant.chat));
router.post("/assistant/deals", limits.assistantLimiter, validate(assistantValidator.deals), h(assistant.deals));

const adminOnly = requireRole("admin");
router.get("/admin/stats", adminOnly, h(admin.stats));
router.get("/admin/users", adminOnly, validate(adminValidator.userList, "query"), h(admin.listUsers));
router.patch("/admin/users/:id", adminOnly, limits.writeLimiter, validate(adminValidator.userUpdate), h(admin.updateUser));
router.delete("/admin/users/:id", adminOnly, limits.writeLimiter, h(admin.removeUser));
router.get("/admin/merchants", adminOnly, validate(adminValidator.merchantList, "query"), h(admin.listMerchants));
router.post("/admin/merchants", adminOnly, limits.writeLimiter, validate(adminValidator.merchant), h(admin.createMerchant));
router.put("/admin/merchants/:key", adminOnly, limits.writeLimiter, validate(adminValidator.merchant), h(admin.updateMerchant));
router.delete("/admin/merchants/:key", adminOnly, limits.writeLimiter, h(admin.removeMerchant));

module.exports = router;
