const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config");
const userRepository = require("../repositories/userRepository");
const AppError = require("../utils/AppError");

const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 10);
const BCRYPT_ROUNDS = 10;

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role === "admin" ? "admin" : "user", aiConsent: Boolean(u.ai_consent) });

function signToken(userId) {
  return jwt.sign({ id: userId }, config.jwtSecret, { expiresIn: config.jwtExpires, algorithm: "HS256" });
}

async function register({ name, email, password, aiConsent }) {
  if (await userRepository.emailExists(email)) throw AppError.conflict("Пользователь с таким email уже есть");
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const id = await userRepository.create({ name, email, passwordHash, privacyVersion: config.privacyVersion, aiConsent });
  return { token: signToken(id), user: publicUser({ id, name, email, ai_consent: aiConsent }) };
}

async function login({ email, password }) {
  const user = await userRepository.findByEmailWithPassword(email);
  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw AppError.unauthorized("Неверный email или пароль");
  }

  let ok = false;
  if (/^\$2[aby]\$/.test(user.password)) {
    ok = await bcrypt.compare(password, user.password);
  } else if (user.password === password) {
    ok = true;
    await userRepository.updatePassword(user.id, await bcrypt.hash(password, BCRYPT_ROUNDS));
  }
  if (!ok) throw AppError.unauthorized("Неверный email или пароль");
  if (user.blocked_at) throw new AppError(403, "Аккаунт заблокирован. Напиши в поддержку");
  return { token: signToken(user.id), user: publicUser(user) };
}

async function verifyPassword(userId, password) {
  const hash = await userRepository.findPasswordHash(userId);
  if (!hash || !(await bcrypt.compare(password, hash))) throw AppError.unauthorized("Неверный пароль");
}

module.exports = { register, login, verifyPassword, signToken, publicUser };
