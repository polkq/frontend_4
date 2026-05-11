const express = require("express");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const INSTANCE_NAME = process.env.INSTANCE_NAME || "practice22-backend";

app.get("/", (_req, res) => {
  res.json({
    message: "Response from backend server",
    instance: INSTANCE_NAME,
    port: PORT,
    timestamp: new Date().toISOString(),
  });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", instance: INSTANCE_NAME });
});

app.listen(PORT, () => {
  console.log(`Practice 22 backend ${INSTANCE_NAME} started on port ${PORT}`);
});
