const config = require("../config");
const userRepository = require("../repositories/userRepository");
const transactionRepository = require("../repositories/transactionRepository");
const ruleRepository = require("../repositories/ruleRepository");
const goalRepository = require("../repositories/goalRepository");
const authService = require("./authService");
const ai = require("../lib/ai");
const { decrypt } = require("../lib/privacy");
const AppError = require("../utils/AppError");

async function getProfile(userId) {
  const u = await userRepository.findById(userId);
  if (!u) throw AppError.unauthorized("Пользователь не найден");
  return {
    ...authService.publicUser(u),
    consentAt: u.consent_at,
    privacyVersion: u.privacy_version,
    needsConsent: u.privacy_version !== config.privacyVersion,
  };
}

async function updateConsents(userId, { aiConsent, consent }) {
  if (typeof aiConsent === "boolean") await userRepository.setAiConsent(userId, aiConsent);
  if (consent) await userRepository.acceptPrivacy(userId, config.privacyVersion);
  return authService.publicUser(await userRepository.findById(userId));
}

async function exportData(userId) {
  const u = await userRepository.findById(userId);
  const [txs, rules, goal] = await Promise.all([
    transactionRepository.listForExport(userId),
    ruleRepository.listForExport(userId),
    goalRepository.findByUser(userId),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    user: {
      name: u.name,
      email: u.email,
      createdAt: u.created_at,
      consentAt: u.consent_at,
      privacyVersion: u.privacy_version,
      aiConsent: Boolean(u.ai_consent),
    },
    goal,
    rules,
    transactions: txs.map((t) => ({ ...t, description: decrypt(t.description) })),
  };
}

async function deleteAccount(userId, password) {
  await authService.verifyPassword(userId, password);
  await userRepository.remove(userId);
}

async function aiAllowed(userId) {
  if (!ai.isEnabled()) return false;
  const u = await userRepository.findById(userId);
  return Boolean(u && u.ai_consent);
}

module.exports = { getProfile, updateConsents, exportData, deleteAccount, aiAllowed };
