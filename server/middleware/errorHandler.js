const multer = require("multer");
const AppError = require("../utils/AppError");
const config = require("../config");

function notFound(req, res, next) {
  next(AppError.notFound(`Маршрут ${req.method} ${req.originalUrl} не найден`));
}

function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    const body = { error: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }
  if (err && err.type === "entity.parse.failed") return res.status(400).json({ error: "Неверный формат JSON" });
  if (err && err.type === "entity.too.large") return res.status(413).json({ error: "Слишком большой запрос" });
  if (err instanceof multer.MulterError) {
    const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Файл больше 15 МБ" : "Ошибка загрузки файла" });
  }
  if (err && err.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "Такая запись уже существует" });
  if (!config.isTest) console.error(err);
  res.status(500).json({ error: "Ошибка сервера" });
}

module.exports = { notFound, errorHandler };
