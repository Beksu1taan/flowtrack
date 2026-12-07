const AppError = require("../utils/AppError");

function validate(validator, source = "body") {
  return (req, res, next) => {
    const errors = {};
    const value = validator(req[source] || {}, errors, req);
    const fields = Object.keys(errors);
    if (fields.length) return next(AppError.badRequest(errors[fields[0]], errors));
    req.valid = value;
    next();
  };
}

module.exports = { validate };
