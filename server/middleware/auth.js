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

    if (!(await userRepository.exists(payload.id))) throw AppError.unauthorized("Аккаунт не найден");
    req.userId = payload.id;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth };
