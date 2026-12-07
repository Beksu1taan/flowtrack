const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const config = require("./config");
const routes = require("./routes");
const { apiLimiter } = require("./middleware/rateLimits");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => res.json({ name: "FlowTrack API", docs: "/api/docs" }));

app.use("/api", apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
