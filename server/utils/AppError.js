class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }

  static badRequest(message, details) {
    return new AppError(400, message, details);
  }

  static unauthorized(message = "Нужно войти в аккаунт") {
    return new AppError(401, message);
  }

  static notFound(message = "Не найдено") {
    return new AppError(404, message);
  }

  static conflict(message) {
    return new AppError(409, message);
  }

  static unprocessable(message) {
    return new AppError(422, message);
  }
}

module.exports = AppError;
