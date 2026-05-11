const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();
const PORT = Number(process.env.P20_PORT) || 3001;
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://mongo:27017/frontend_kr_4_practice20";

app.use(cors());
app.use(express.json());

const userSchema = new mongoose.Schema(
  {
    first_name: { type: String, required: true, trim: true },
    last_name: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 0 },
    created_at: { type: Number, required: true },
    updated_at: { type: Number, required: true },
  },
  { versionKey: false },
);

userSchema.index({ last_name: 1, first_name: 1 });

const User = mongoose.model("Practice20User", userSchema);

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

app.post("/api/users", async (req, res) => {
  try {
    const now = Date.now();
    const payload = {
      first_name: String(req.body.first_name || "").trim(),
      last_name: String(req.body.last_name || "").trim(),
      age: Number(req.body.age),
      created_at: now,
      updated_at: now,
    };

    const user = await User.create(payload);
    return res.status(201).json(user);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

app.get("/api/users", async (_req, res) => {
  try {
    const users = await User.find().sort({ created_at: 1 });
    return res.json(users);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.get("/api/users/:id", async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user id format." });
  }

  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json(user);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.patch("/api/users/:id", async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user id format." });
  }

  const patch = {};
  if (req.body.first_name !== undefined) patch.first_name = String(req.body.first_name).trim();
  if (req.body.last_name !== undefined) patch.last_name = String(req.body.last_name).trim();
  if (req.body.age !== undefined) patch.age = Number(req.body.age);
  patch.updated_at = Date.now();

  try {
    const user = await User.findByIdAndUpdate(req.params.id, patch, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json(user);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid user id format." });
  }

  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json({ message: "User deleted successfully." });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", practice: 20 });
});

async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    app.listen(PORT, () => {
      console.log(`Practice 20 server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Practice 20 startup error:", error.message);
    process.exit(1);
  }
}

start();
