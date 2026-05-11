const express = require("express");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const SERVER_ID = process.env.SERVER_ID || "backend-unknown";

app.get("/", (_req, res) => {
  res.json({
    server: SERVER_ID,
    message: "Practice 23 load balancing response",
    timestamp: new Date().toISOString(),
  });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", server: SERVER_ID });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Practice23 backend ${SERVER_ID} listening on ${PORT}`);
});
