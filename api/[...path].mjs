// server/_core/app.ts
import "dotenv/config";

// shared/const.ts
var COOKIE_NAME = "sb-access-token";
var ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
var UNAUTHED_ERR_MSG = "Please login (10001)";
var NOT_ADMIN_ERR_MSG = "You do not have required permission (10002)";

// server/_core/app.ts
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import express from "express";

// server/supabase.ts
import { createClient } from "@supabase/supabase-js";
import { parse as parseCookieHeader } from "cookie";

// server/_core/env.ts
function normalizeSupabaseUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed;
  }
}
var ENV = {
  get supabaseUrl() {
    return normalizeSupabaseUrl(
      process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? ""
    );
  },
  get supabaseAnonKey() {
    return (process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? "").trim();
  },
  get supabaseServiceRoleKey() {
    return (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  },
  get adminEmail() {
    return (process.env.ALPHA_ADMIN_EMAIL ?? process.env.ALPHA_ADMIN_ID ?? "").trim().toLowerCase();
  },
  get storageBucket() {
    return (process.env.SUPABASE_STORAGE_BUCKET ?? "product-images").trim();
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  }
};

// server/supabase.ts
var cachedAdminKey = "";
var cachedAdminUrl = "";
var cachedAdminClient = null;
var cachedAnonKey = "";
var cachedAnonUrl = "";
var cachedAnonClient = null;
function isPlaceholder(value) {
  if (!value) return true;
  return value.includes("your-project-ref.supabase.co") || value.startsWith("your-supabase-") || value === "...";
}
function isValidHttpUrl(value) {
  if (isPlaceholder(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function isSupabaseClientConfigured() {
  return isValidHttpUrl(ENV.supabaseUrl) && !isPlaceholder(ENV.supabaseAnonKey);
}
function isSupabaseAdminConfigured() {
  return isValidHttpUrl(ENV.supabaseUrl) && !isPlaceholder(ENV.supabaseServiceRoleKey);
}
function getSupabaseAdmin() {
  if (!isSupabaseAdminConfigured()) {
    throw new Error(
      "Supabase admin is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  if (!cachedAdminClient || cachedAdminUrl !== ENV.supabaseUrl || cachedAdminKey !== ENV.supabaseServiceRoleKey) {
    cachedAdminUrl = ENV.supabaseUrl;
    cachedAdminKey = ENV.supabaseServiceRoleKey;
    cachedAdminClient = createClient(ENV.supabaseUrl, ENV.supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  }
  return cachedAdminClient;
}
function getSupabaseClient() {
  if (!isSupabaseClientConfigured()) {
    throw new Error(
      "Supabase client is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY."
    );
  }
  if (!cachedAnonClient || cachedAnonUrl !== ENV.supabaseUrl || cachedAnonKey !== ENV.supabaseAnonKey) {
    cachedAnonUrl = ENV.supabaseUrl;
    cachedAnonKey = ENV.supabaseAnonKey;
    cachedAnonClient = createClient(ENV.supabaseUrl, ENV.supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  }
  return cachedAnonClient;
}
function resolveUserRole(supabaseUser) {
  const appRole = supabaseUser.app_metadata?.role;
  const userRole = supabaseUser.user_metadata?.role;
  if (appRole === "admin" || userRole === "admin") {
    return "admin";
  }
  if (ENV.adminEmail && supabaseUser.email && supabaseUser.email.trim().toLowerCase() === ENV.adminEmail) {
    return "admin";
  }
  return "user";
}
function mapSupabaseUser(supabaseUser) {
  const metadataName = supabaseUser.user_metadata?.full_name ?? supabaseUser.user_metadata?.name ?? null;
  return {
    id: supabaseUser.id,
    email: supabaseUser.email ?? null,
    name: typeof metadataName === "string" ? metadataName : supabaseUser.email ?? null,
    role: resolveUserRole(supabaseUser),
    createdAt: supabaseUser.created_at,
    lastSignedIn: supabaseUser.last_sign_in_at ?? null
  };
}
function extractAccessToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === "string" && cookieHeader.length > 0) {
    const cookies = parseCookieHeader(cookieHeader);
    const cookieToken = cookies[COOKIE_NAME];
    if (cookieToken) return cookieToken;
  }
  return null;
}
async function getAuthenticatedUser(req) {
  const token = extractAccessToken(req);
  if (!token) return null;
  const client = isSupabaseAdminConfigured() ? getSupabaseAdmin() : isSupabaseClientConfigured() ? getSupabaseClient() : null;
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return null;
    return mapSupabaseUser(data.user);
  } catch {
    return null;
  }
}

// server/adminAuth.ts
async function getAdminUser(req) {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== "admin") return null;
  return user;
}

// server/db.ts
function mapOrder(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    items: row.items,
    total: row.total,
    status: row.status,
    createdAt: row.created_at
  };
}
function normalizeImages(image, images) {
  const merged = [
    ...Array.isArray(images) ? images : [],
    ...typeof image === "string" ? [image] : []
  ].map((item) => item.trim()).filter(Boolean);
  return Array.from(new Set(merged));
}
function mapProduct(row) {
  const images = normalizeImages(row.image, row.images);
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    price: row.price,
    oldPrice: row.old_price ?? void 0,
    description: row.description,
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    colors: Array.isArray(row.colors) ? row.colors : [],
    available: Boolean(row.available),
    soldOut: Boolean(row.sold_out),
    isNew: Boolean(row.is_new),
    isDrop: Boolean(row.is_drop),
    isBestseller: Boolean(row.is_bestseller),
    tone: row.tone,
    image: images[0],
    images
  };
}
function getReadClient() {
  if (isSupabaseAdminConfigured()) return getSupabaseAdmin();
  if (isSupabaseClientConfigured()) return getSupabaseClient();
  throw new Error("Supabase is not configured");
}
async function createOrder(order) {
  const client = getReadClient();
  const { error } = await client.from("orders").insert({
    customer_name: order.customerName,
    phone: order.phone,
    address: order.address,
    items: order.items,
    total: order.total,
    status: order.status ?? "new"
  });
  if (error) {
    throw new Error(`Failed to create order: ${error.message}`);
  }
}
async function getOrders() {
  const client = getSupabaseAdmin();
  const { data, error } = await client.from("orders").select("*").order("created_at", { ascending: false });
  if (error) {
    throw new Error(`Failed to fetch orders: ${error.message}`);
  }
  return data.map(mapOrder);
}
async function updateOrderStatus(id, status) {
  const client = getSupabaseAdmin();
  const { data, error } = await client.from("orders").update({ status }).eq("id", id).select("*").single();
  if (error || !data) {
    throw new Error(`Failed to update order: ${error?.message ?? "Not found"}`);
  }
  return mapOrder(data);
}
async function getProductsFromDb() {
  const client = getReadClient();
  const { data, error } = await client.from("products").select("*").order("created_at", { ascending: false });
  if (error) {
    throw new Error(`Failed to fetch products: ${error.message}`);
  }
  return data.map(mapProduct);
}
async function upsertProductInDb(product) {
  const client = getSupabaseAdmin();
  const images = normalizeImages(product.image, product.images);
  const baseRow = {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    price: Math.round(product.price),
    old_price: product.oldPrice ? Math.round(product.oldPrice) : null,
    description: product.description,
    sizes: product.sizes,
    colors: product.colors,
    available: product.available,
    sold_out: Boolean(product.soldOut),
    is_new: Boolean(product.isNew),
    is_drop: Boolean(product.isDrop),
    is_bestseller: Boolean(product.isBestseller),
    tone: product.tone,
    image: images[0] ?? null,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  let { data, error } = await client.from("products").upsert({ ...baseRow, images }, { onConflict: "id" }).select("*").single();
  if (error && error.message.toLowerCase().includes("images")) {
    console.warn("[Products] 'images' column missing in Supabase; falling back to single 'image'. Re-run supabase/schema.sql to enable multi-image persistence.");
    ({ data, error } = await client.from("products").upsert(baseRow, { onConflict: "id" }).select("*").single());
  }
  if (error || !data) {
    throw new Error(`Failed to save product: ${error?.message ?? "Unknown error"}`);
  }
  return mapProduct(data);
}
async function deleteProductFromDb(id) {
  const client = getSupabaseAdmin();
  const { error } = await client.from("products").delete().eq("id", id);
  if (error) {
    throw new Error(`Failed to delete product: ${error.message}`);
  }
}

// server/_core/cookies.ts
function getSessionCookieOptions(req) {
  const forwardedProto = req.headers["x-forwarded-proto"];
  const isHttps = req.protocol === "https" || typeof forwardedProto === "string" && forwardedProto.includes("https");
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: ENV.isProduction || isHttps
  };
}

// server/_core/systemRouter.ts
import { z } from "zod";

// server/_core/trpc.ts
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
var t = initTRPC.context().create({
  transformer: superjson
});
var router = t.router;
var publicProcedure = t.procedure;
var requireUser = t.middleware(async (opts) => {
  const { ctx, next } = opts;
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user
    }
  });
});
var protectedProcedure = t.procedure.use(requireUser);
var adminProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);

// server/_core/systemRouter.ts
var systemRouter = router({
  health: publicProcedure.input(
    z.object({
      timestamp: z.number().min(0, "timestamp cannot be negative")
    })
  ).query(() => ({
    ok: true
  }))
});

// server/routers.ts
var appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true
      };
    })
  })
});

// server/_core/context.ts
async function createContext(opts) {
  const user = await getAuthenticatedUser(opts.req);
  return {
    req: opts.req,
    res: opts.res,
    user
  };
}

// server/_core/app.ts
var VALID_ORDER_STATUSES = /* @__PURE__ */ new Set([
  "new",
  "contacted",
  "fulfilled",
  "cancelled"
]);
function parseProductPayload(body) {
  if (!body || typeof body !== "object") return null;
  const raw = body;
  if (typeof raw.id !== "string" || !raw.id.trim() || typeof raw.name !== "string" || !raw.name.trim() || typeof raw.brand !== "string" || !raw.brand.trim() || typeof raw.category !== "string" || typeof raw.price !== "number" || !Number.isFinite(raw.price) || raw.price <= 0 || typeof raw.description !== "string" || !Array.isArray(raw.sizes) || raw.sizes.length === 0) {
    return null;
  }
  const rawImages = Array.isArray(raw.images) ? raw.images.filter((item) => typeof item === "string" && Boolean(item.trim())).map((item) => item.trim()) : [];
  const primaryImage = typeof raw.image === "string" && raw.image.trim() ? raw.image.trim() : void 0;
  const images = Array.from(
    new Set(primaryImage && rawImages.length === 0 ? [primaryImage] : rawImages)
  );
  return {
    id: raw.id.trim(),
    name: raw.name.trim(),
    brand: raw.brand.trim(),
    category: raw.category,
    price: Math.round(raw.price),
    oldPrice: typeof raw.oldPrice === "number" && Number.isFinite(raw.oldPrice) ? Math.round(raw.oldPrice) : void 0,
    description: raw.description.trim(),
    sizes: raw.sizes.filter((item) => typeof item === "string"),
    colors: Array.isArray(raw.colors) ? raw.colors.filter((item) => typeof item === "string") : ["Studio Edition"],
    available: typeof raw.available === "boolean" ? raw.available : true,
    soldOut: Boolean(raw.soldOut),
    isNew: Boolean(raw.isNew),
    isDrop: Boolean(raw.isDrop),
    isBestseller: Boolean(raw.isBestseller),
    tone: typeof raw.tone === "string" && raw.tone.trim() ? raw.tone.trim() : "linear-gradient(145deg,#c9b9aa,#54483f)",
    image: images[0] ?? primaryImage,
    images
  };
}
function createApp() {
  const app2 = express();
  app2.use(express.json({ limit: "50mb" }));
  app2.use(express.urlencoded({ limit: "50mb", extended: true }));
  app2.get(
    "/api/health",
    (_req, res) => res.json({
      status: "ok",
      supabaseConfigured: isSupabaseClientConfigured(),
      supabaseAdminConfigured: isSupabaseAdminConfigured()
    })
  );
  app2.get("/api/config", (_req, res) => {
    const configured = isSupabaseClientConfigured();
    res.set("Cache-Control", "no-store").json({
      configured,
      supabaseUrl: configured ? ENV.supabaseUrl : "",
      supabaseAnonKey: configured ? ENV.supabaseAnonKey : ""
    });
  });
  app2.post("/api/admin/login", async (req, res) => {
    if (!isSupabaseClientConfigured()) {
      return res.status(503).json({ error: "Supabase Auth is not configured on the server" });
    }
    const body = req.body ?? {};
    const email = typeof body.email === "string" ? body.email.trim() : typeof body.id === "string" ? body.id.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      if (error || !data.user || !data.session) {
        return res.status(401).json({ error: error?.message || "Invalid email or password" });
      }
      if (resolveUserRole(data.user) !== "admin") {
        return res.status(403).json({ error: "This account does not have admin access" });
      }
      res.cookie(COOKIE_NAME, data.session.access_token, {
        ...getSessionCookieOptions(req),
        maxAge: (data.session.expires_in ?? 3600) * 1e3
      });
      return res.json({
        authenticated: true,
        id: data.user.email,
        accessToken: data.session.access_token
      });
    } catch (error) {
      console.error("[AdminLogin] Failed:", error);
      return res.status(500).json({ error: "Authentication service error" });
    }
  });
  app2.get("/api/admin/me", async (req, res) => {
    const user = await getAuthenticatedUser(req);
    const isAdmin = user?.role === "admin";
    return res.json({
      authenticated: isAdmin,
      id: isAdmin ? user.email ?? user.id : null,
      role: user?.role ?? null
    });
  });
  app2.post("/api/admin/logout", (req, res) => {
    res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(req), maxAge: -1 });
    return res.json({ authenticated: false });
  });
  app2.get("/api/admin/orders", async (req, res) => {
    if (!await getAdminUser(req)) {
      return res.status(401).json({ error: "Admin login required" });
    }
    try {
      return res.json({ orders: await getOrders() });
    } catch (error) {
      console.error("[Orders] Failed to list orders", error);
      return res.status(500).json({ error: "Orders are temporarily unavailable" });
    }
  });
  app2.patch("/api/admin/orders/:id", async (req, res) => {
    if (!await getAdminUser(req)) {
      return res.status(401).json({ error: "Admin login required" });
    }
    const orderId = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(orderId) || orderId <= 0 || typeof status !== "string" || !VALID_ORDER_STATUSES.has(status)) {
      return res.status(400).json({ error: "Invalid order ID or status" });
    }
    try {
      const order = await updateOrderStatus(orderId, status);
      return res.json({ order });
    } catch (error) {
      console.error("[Orders] Failed to update order", error);
      return res.status(500).json({ error: "Could not update order status" });
    }
  });
  app2.post("/api/orders", async (req, res) => {
    const { customerName, phone, address, items, total } = req.body ?? {};
    if (typeof customerName !== "string" || customerName.trim().length < 2 || typeof phone !== "string" || phone.trim().length < 7 || typeof address !== "string" || address.trim().length < 8 || !Array.isArray(items) || items.length === 0 || typeof total !== "number") {
      return res.status(400).json({
        error: "Please provide your name, phone, address, and at least one item"
      });
    }
    try {
      await createOrder({
        customerName: customerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        items: JSON.stringify(items),
        total: Math.round(total),
        status: "new"
      });
      return res.status(201).json({ success: true });
    } catch (error) {
      console.error("[Orders] Failed to create order", error);
      return res.status(500).json({
        error: "Order could not be saved. Please use WhatsApp instead."
      });
    }
  });
  app2.get("/api/products", async (_req, res) => {
    if (!isSupabaseClientConfigured() && !isSupabaseAdminConfigured()) {
      return res.json({ configured: false, products: null });
    }
    try {
      const products = await getProductsFromDb();
      return res.json({ configured: true, products });
    } catch (error) {
      console.warn("[Products] Falling back to local catalog:", error);
      return res.json({ configured: false, products: null });
    }
  });
  app2.post("/api/admin/products", async (req, res) => {
    if (!await getAdminUser(req)) {
      return res.status(401).json({ error: "Admin login required" });
    }
    const product = parseProductPayload(req.body);
    if (!product) {
      return res.status(400).json({ error: "Invalid product payload" });
    }
    try {
      const saved = await upsertProductInDb(product);
      return res.status(201).json({ product: saved });
    } catch (error) {
      console.error("[Products] Failed to save product", error);
      return res.status(500).json({ error: "Could not save product" });
    }
  });
  app2.put("/api/admin/products/:id", async (req, res) => {
    if (!await getAdminUser(req)) {
      return res.status(401).json({ error: "Admin login required" });
    }
    const product = parseProductPayload({
      ...req.body ?? {},
      id: req.params.id
    });
    if (!product) {
      return res.status(400).json({ error: "Invalid product payload" });
    }
    try {
      const saved = await upsertProductInDb(product);
      return res.json({ product: saved });
    } catch (error) {
      console.error("[Products] Failed to update product", error);
      return res.status(500).json({ error: "Could not update product" });
    }
  });
  app2.delete("/api/admin/products/:id", async (req, res) => {
    if (!await getAdminUser(req)) {
      return res.status(401).json({ error: "Admin login required" });
    }
    try {
      await deleteProductFromDb(req.params.id);
      return res.json({ success: true });
    } catch (error) {
      console.error("[Products] Failed to delete product", error);
      return res.status(500).json({ error: "Could not delete product" });
    }
  });
  app2.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext
    })
  );
  return app2;
}

// server/_core/vercel.ts
var app = createApp();
function handler(req, res) {
  return app(req, res);
}
export {
  handler as default
};
