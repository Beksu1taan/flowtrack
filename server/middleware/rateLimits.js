const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const ipKey = (req) => ipKeyGenerator(req.ip);
const message = (error) => ({ error });
const common = { standardHeaders: "draft-7", legacyHeaders: false };

const apiLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  keyGenerator: ipKey,
  message: message("Слишком много запросов, подожди немного"),
});

const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKey(req)}|${String((req.body && req.body.email) || "").trim().toLowerCase()}`,
  message: message("Слишком много попыток входа. Попробуй через 15 минут"),
});

const loginIpLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 50,
  skipSuccessfulRequests: true,
  keyGenerator: ipKey,
  message: message("Слишком много попыток входа с этого адреса. Попробуй позже"),
});

const registerLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.REGISTER_LIMIT) || 10,
  keyGenerator: ipKey,
  message: message("Слишком много регистраций с этого адреса. Попробуй позже"),
});

const writeLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 60,
  keyGenerator: (req) => `u${req.userId || ipKey(req)}`,
  message: message("Слишком часто. Подожди минуту"),
});

const importLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => `i${req.userId || ipKey(req)}`,
  message: message("Слишком много загрузок, попробуй чуть позже"),
});

const assistantLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `a${req.userId || ipKey(req)}`,
  message: message("Слишком много вопросов подряд, подожди минуту"),
});

module.exports = { assistantLimiter, apiLimiter, loginLimiter, loginIpLimiter, registerLimiter, writeLimiter, importLimiter };
