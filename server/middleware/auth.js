const jwt = require("jsonwebtoken");
const config = require("../config");
const userRepository = require("../repositories/userRepository");
const AppError = require("../utils/AppError");

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw AppError.unauthorized("Нужно войти в аккаунт");

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    } catch {
      throw AppError.unauthorized("Сессия истекла, войди заново");
    }

    const user = await userRepository.findAccess(payload.id);
    if (!user) throw AppError.unauthorized("Аккаунт не найден");
    if (user.blocked_at) throw new AppError(403, "Аккаунт заблокирован. Напиши в поддержку");
    req.userId = user.id;
    req.userRole = user.role === "admin" ? "admin" : "user";
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.userRole !== role) return next(new AppError(403, "Недостаточно прав"));
    next();
  };
}

module.exports = { requireAuth, requireRole };
