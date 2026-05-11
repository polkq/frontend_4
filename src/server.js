const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
require("dotenv").config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
  database: process.env.DB_NAME || "frontend_kr_4",
});

app.use(cors());
app.use(express.json());

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      first_name VARCHAR(100) NOT NULL,
      last_name VARCHAR(100) NOT NULL,
      age INTEGER NOT NULL CHECK (age >= 0),
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    );
  `);
}

function parseAge(age) {
  const parsed = Number(age);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

function normalizeUserPayload(payload) {
  const firstName = String(payload.first_name || "").trim();
  const lastName = String(payload.last_name || "").trim();
  const age = parseAge(payload.age);

  if (!firstName || !lastName || age === null) {
    return null;
  }

  return { firstName, lastName, age };
}

app.post("/api/users", async (req, res) => {
  const user = normalizeUserPayload(req.body);
  if (!user) {
    return res.status(400).json({
      message: "Invalid payload. first_name, last_name and non-negative integer age are required.",
    });
  }

  const now = Date.now();
  const query = `
    INSERT INTO users (first_name, last_name, age, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *;
  `;

  try {
    const { rows } = await pool.query(query, [
      user.firstName,
      user.lastName,
      user.age,
      now,
      now,
    ]);
    return res.status(201).json(rows[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.get("/api/users", async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM users ORDER BY id ASC;");
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.get("/api/users/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "User id must be a positive integer." });
  }

  try {
    const { rows } = await pool.query("SELECT * FROM users WHERE id = $1;", [id]);
    if (!rows[0]) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json(rows[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.patch("/api/users/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "User id must be a positive integer." });
  }

  const updates = [];
  const values = [];
  let index = 1;

  if (req.body.first_name !== undefined) {
    const firstName = String(req.body.first_name).trim();
    if (!firstName) {
      return res.status(400).json({ message: "first_name cannot be empty." });
    }
    updates.push(`first_name = $${index}`);
    values.push(firstName);
    index += 1;
  }

  if (req.body.last_name !== undefined) {
    const lastName = String(req.body.last_name).trim();
    if (!lastName) {
      return res.status(400).json({ message: "last_name cannot be empty." });
    }
    updates.push(`last_name = $${index}`);
    values.push(lastName);
    index += 1;
  }

  if (req.body.age !== undefined) {
    const age = parseAge(req.body.age);
    if (age === null) {
      return res.status(400).json({ message: "age must be a non-negative integer." });
    }
    updates.push(`age = $${index}`);
    values.push(age);
    index += 1;
  }

  if (!updates.length) {
    return res.status(400).json({ message: "No valid fields passed for update." });
  }

  updates.push(`updated_at = $${index}`);
  values.push(Date.now());
  values.push(id);

  try {
    const { rows } = await pool.query(
      `UPDATE users SET ${updates.join(", ")} WHERE id = $${index + 1} RETURNING *;`,
      values,
    );
    if (!rows[0]) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json(rows[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "User id must be a positive integer." });
  }

  try {
    const { rowCount } = await pool.query("DELETE FROM users WHERE id = $1;", [id]);
    if (!rowCount) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json({ message: "User deleted successfully." });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
