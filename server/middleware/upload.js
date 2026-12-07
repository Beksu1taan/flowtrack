const multer = require("multer");
const config = require("../config");
const AppError = require("../utils/AppError");

const ALLOWED_EXT = /\.(pdf|csv|txt|xlsx)$/i;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "text/csv",
  "text/plain",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
]);

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.upload.maxBytes, files: 1, fields: 5 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_EXT.test(file.originalname || "") || !ALLOWED_MIME.has(file.mimetype)) {
      return cb(AppError.badRequest("Можно загружать только PDF, CSV или Excel (.xlsx)"));
    }
    cb(null, true);
  },
});

function hasValidSignature(file) {
  const name = file.originalname.toLowerCase();
  const head = file.buffer.subarray(0, 8);
  if (name.endsWith(".pdf")) return head.subarray(0, 5).toString() === "%PDF-";
  if (name.endsWith(".xlsx")) return head[0] === 0x50 && head[1] === 0x4b;
  return !file.buffer.subarray(0, 4096).includes(0);
}

function statementFile(req, res, next) {
  multerUpload.single("file")(req, res, (err) => {
    if (err) return next(err);
    if (!req.file) return next(AppError.badRequest("Файл не получен"));
    if (!hasValidSignature(req.file)) return next(AppError.badRequest("Содержимое файла не совпадает с его типом"));
    next();
  });
}

module.exports = { statementFile, hasValidSignature };
