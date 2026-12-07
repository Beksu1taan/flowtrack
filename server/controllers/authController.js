const authService = require("../services/authService");

async function register(req, res) {
  res.status(201).json(await authService.register(req.valid));
}

async function login(req, res) {
  res.json(await authService.login(req.valid));
}

module.exports = { register, login };
