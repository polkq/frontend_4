const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { createClient } = require("redis");
require("dotenv").config();

const app = express();
app.use(express.json());

const PORT = Number(process.env.P21_PORT) || 3002;
const REDIS_URL = process.env.REDIS_URL || "redis://redis:6379";

const ACCESS_SECRET = process.env.P21_ACCESS_SECRET || "practice21_access_secret";
const REFRESH_SECRET = process.env.P21_REFRESH_SECRET || "practice21_refresh_secret";
const ACCESS_EXPIRES_IN = "15m";
const REFRESH_EXPIRES_IN = "7d";

const USERS_CACHE_TTL = 60;
const PRODUCTS_CACHE_TTL = 600;

const users = [];
const products = [
  { id: "1", name: "Laptop", price: 120000, description: "Gaming laptop" },
  { id: "2", name: "Phone", price: 65000, description: "Flagship phone" },
];
const refreshTokens = new Set();

const redisClient = createClient({ url: REDIS_URL });
redisClient.on("error", (err) => console.error("Redis error:", err.message));

function generateAccessToken(user) {
  return jwt.sign(
    { sub: user.id, username: user.username, role: user.role },
    ACCESS_SECRET,
    { expiresIn: ACCESS_EXPIRES_IN },
  );
}

function generateRefreshToken(user) {
  return jwt.sign(
    { sub: user.id, username: user.username, role: user.role },
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES_IN },
  );
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  try {
    const payload = jwt.verify(token, ACCESS_SECRET);
    const user = users.find((u) => u.id === payload.sub);
    if (!user || user.blocked) {
      return res.status(401).json({ error: "User not found or blocked" });
    }
    req.user = payload;
    return next();
  } catch (_err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function roleMiddleware(allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    return next();
  };
}

function cacheMiddleware(keyBuilder, ttl) {
  return async (req, res, next) => {
    try {
      const key = keyBuilder(req);
      const cachedData = await redisClient.get(key);
      if (cachedData) {
        return res.json({ source: "cache", data: JSON.parse(cachedData) });
      }
      req.cacheKey = key;
      req.cacheTTL = ttl;
      return next();
    } catch (err) {
      console.error("Cache read error:", err.message);
      return next();
    }
  };
}

async function saveToCache(key, data, ttl) {
  try {
    await redisClient.set(key, JSON.stringify(data), { EX: ttl });
  } catch (err) {
    console.error("Cache save error:", err.message);
  }
}

async function invalidateUsersCache(userId = null) {
  try {
    await redisClient.del("users:all");
    if (userId) await redisClient.del(`users:${userId}`);
  } catch (err) {
    console.error("Users cache invalidate error:", err.message);
  }
}

async function invalidateProductsCache(productId = null) {
  try {
    await redisClient.del("products:all");
    if (productId) await redisClient.del(`products:${productId}`);
  } catch (err) {
    console.error("Products cache invalidate error:", err.message);
  }
}

app.post("/api/auth/register", async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "username and password are required" });
  }
  const exists = users.some((u) => u.username === username);
  if (exists) {
    return res.status(409).json({ error: "username already exists" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    id: String(users.length + 1),
    username: String(username).trim(),
    passwordHash,
    role: role || "user",
    blocked: false,
  };
  users.push(user);

  return res.status(201).json({
    id: user.id,
    username: user.username,
    role: user.role,
    blocked: user.blocked,
  });
});

app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "username and password are required" });
  }

  const user = users.find((u) => u.username === username);
  if (!user || user.blocked) {
    return res.status(401).json({ error: "Invalid credentials or user is blocked" });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  refreshTokens.add(refreshToken);

  return res.json({ accessToken, refreshToken });
});

app.post("/api/auth/refresh", (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ error: "refreshToken is required" });
  }
  if (!refreshTokens.has(refreshToken)) {
    return res.status(401).json({ error: "Invalid refresh token" });
  }

  try {
    const payload = jwt.verify(refreshToken, REFRESH_SECRET);
    const user = users.find((u) => u.id === payload.sub);
    if (!user || user.blocked) {
      return res.status(401).json({ error: "User not found or blocked" });
    }

    refreshTokens.delete(refreshToken);
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);
    refreshTokens.add(newRefreshToken);
    return res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (_err) {
    return res.status(401).json({ error: "Invalid or expired refresh token" });
  }
});

app.get("/api/auth/me", authMiddleware, roleMiddleware(["user", "seller", "admin"]), (req, res) => {
  const user = users.find((u) => u.id === req.user.sub);
  return res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    blocked: user.blocked,
  });
});

app.get(
  "/api/users",
  authMiddleware,
  roleMiddleware(["admin"]),
  cacheMiddleware(() => "users:all", USERS_CACHE_TTL),
  async (req, res) => {
    const data = users.map((u) => ({
      id: u.id,
      username: u.username,
      role: u.role,
      blocked: u.blocked,
    }));
    await saveToCache(req.cacheKey, data, req.cacheTTL);
    return res.json({ source: "server", data });
  },
);

app.get(
  "/api/users/:id",
  authMiddleware,
  roleMiddleware(["admin"]),
  cacheMiddleware((req) => `users:${req.params.id}`, USERS_CACHE_TTL),
  async (req, res) => {
    const user = users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    const data = {
      id: user.id,
      username: user.username,
      role: user.role,
      blocked: user.blocked,
    };
    await saveToCache(req.cacheKey, data, req.cacheTTL);
    return res.json({ source: "server", data });
  },
);

app.put("/api/users/:id", authMiddleware, roleMiddleware(["admin"]), async (req, res) => {
  const { username, role, blocked } = req.body;
  const user = users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });

  if (username !== undefined) user.username = String(username).trim();
  if (role !== undefined) user.role = String(role);
  if (blocked !== undefined) user.blocked = Boolean(blocked);

  await invalidateUsersCache(user.id);
  return res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    blocked: user.blocked,
  });
});

app.delete("/api/users/:id", authMiddleware, roleMiddleware(["admin"]), async (req, res) => {
  const user = users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });

  user.blocked = true;
  await invalidateUsersCache(user.id);
  return res.json({ message: "User blocked", id: user.id });
});

app.get(
  "/api/products",
  authMiddleware,
  roleMiddleware(["user", "seller", "admin"]),
  cacheMiddleware(() => "products:all", PRODUCTS_CACHE_TTL),
  async (req, res) => {
    const data = [...products];
    await saveToCache(req.cacheKey, data, req.cacheTTL);
    return res.json({ source: "server", data });
  },
);

app.get(
  "/api/products/:id",
  authMiddleware,
  roleMiddleware(["user", "seller", "admin"]),
  cacheMiddleware((req) => `products:${req.params.id}`, PRODUCTS_CACHE_TTL),
  async (req, res) => {
    const product = products.find((p) => p.id === req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });

    await saveToCache(req.cacheKey, product, req.cacheTTL);
    return res.json({ source: "server", data: product });
  },
);

app.post("/api/products", authMiddleware, roleMiddleware(["seller", "admin"]), async (req, res) => {
  const { name, price, description } = req.body;
  if (!name || Number.isNaN(Number(price))) {
    return res.status(400).json({ error: "name and numeric price are required" });
  }

  const newProduct = {
    id: String(products.length + 1),
    name: String(name).trim(),
    price: Number(price),
    description: String(description || "").trim(),
  };
  products.push(newProduct);
  await invalidateProductsCache();
  return res.status(201).json(newProduct);
});

app.put("/api/products/:id", authMiddleware, roleMiddleware(["seller", "admin"]), async (req, res) => {
  const product = products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found" });

  const { name, price, description } = req.body;
  if (name !== undefined) product.name = String(name).trim();
  if (price !== undefined) product.price = Number(price);
  if (description !== undefined) product.description = String(description).trim();

  await invalidateProductsCache(product.id);
  return res.json(product);
});

app.delete(
  "/api/products/:id",
  authMiddleware,
  roleMiddleware(["seller", "admin"]),
  async (req, res) => {
    const index = products.findIndex((p) => p.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: "Product not found" });

    const [removed] = products.splice(index, 1);
    await invalidateProductsCache(removed.id);
    return res.json({ message: "Product deleted", id: removed.id });
  },
);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", practice: 21 });
});

async function start() {
  try {
    await redisClient.connect();

    const adminHash = await bcrypt.hash("admin123", 10);
    users.push({
      id: "1",
      username: "admin",
      passwordHash: adminHash,
      role: "admin",
      blocked: false,
    });

    app.listen(PORT, () => {
      console.log(`Practice 21 server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Practice 21 startup error:", error.message);
    process.exit(1);
  }
}

start();
