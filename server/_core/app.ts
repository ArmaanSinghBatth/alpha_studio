import "dotenv/config";
import { COOKIE_NAME } from "@shared/const";
import type { OrderStatus, Product } from "@shared/types";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import express from "express";
import { getAdminUser } from "../adminAuth";
import {
  createOrder,
  deleteProductFromDb,
  getOrders,
  getProductsFromDb,
  updateOrderStatus,
  upsertProductInDb,
} from "../db";
import { appRouter } from "../routers";
import {
  getAuthenticatedUser,
  getSupabaseClient,
  isSupabaseAdminConfigured,
  isSupabaseClientConfigured,
  resolveUserRole,
} from "../supabase";
import { createContext } from "./context";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  "new",
  "contacted",
  "fulfilled",
  "cancelled",
]);

function parseProductPayload(body: unknown): Product | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;
  if (
    typeof raw.id !== "string" ||
    !raw.id.trim() ||
    typeof raw.name !== "string" ||
    !raw.name.trim() ||
    typeof raw.brand !== "string" ||
    !raw.brand.trim() ||
    typeof raw.category !== "string" ||
    typeof raw.price !== "number" ||
    !Number.isFinite(raw.price) ||
    raw.price <= 0 ||
    typeof raw.description !== "string" ||
    !Array.isArray(raw.sizes) ||
    raw.sizes.length === 0
  ) {
    return null;
  }

  const rawImages = Array.isArray(raw.images)
    ? raw.images
        .filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
        .map(item => item.trim())
    : [];
  const primaryImage =
    typeof raw.image === "string" && raw.image.trim()
      ? raw.image.trim()
      : undefined;
  const images = Array.from(
    new Set(primaryImage && rawImages.length === 0 ? [primaryImage] : rawImages)
  );

  return {
    id: raw.id.trim(),
    name: raw.name.trim(),
    brand: raw.brand.trim(),
    category: raw.category as Product["category"],
    price: Math.round(raw.price),
    oldPrice:
      typeof raw.oldPrice === "number" && Number.isFinite(raw.oldPrice)
        ? Math.round(raw.oldPrice)
        : undefined,
    description: raw.description.trim(),
    sizes: raw.sizes.filter((item): item is string => typeof item === "string"),
    colors: Array.isArray(raw.colors)
      ? raw.colors.filter((item): item is string => typeof item === "string")
      : ["Studio Edition"],
    available: typeof raw.available === "boolean" ? raw.available : true,
    soldOut: Boolean(raw.soldOut),
    isNew: Boolean(raw.isNew),
    isDrop: Boolean(raw.isDrop),
    isBestseller: Boolean(raw.isBestseller),
    tone:
      typeof raw.tone === "string" && raw.tone.trim()
        ? raw.tone.trim()
        : "linear-gradient(145deg,#c9b9aa,#54483f)",
    image: images[0] ?? primaryImage,
    images,
  };
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  app.get("/api/health", (_req, res) =>
    res.json({
      status: "ok",
      supabaseConfigured: isSupabaseClientConfigured(),
      supabaseAdminConfigured: isSupabaseAdminConfigured(),
    })
  );

  // Public Supabase client config (anon key only — never expose service_role)
  app.get("/api/config", (_req, res) => {
    const configured = isSupabaseClientConfigured();
    res.set("Cache-Control", "no-store").json({
      configured,
      supabaseUrl: configured ? ENV.supabaseUrl : "",
      supabaseAnonKey: configured ? ENV.supabaseAnonKey : "",
    });
  });

  app.post("/api/admin/login", async (req, res) => {
    if (!isSupabaseClientConfigured()) {
      return res
        .status(503)
        .json({ error: "Supabase Auth is not configured on the server" });
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email =
      typeof body.email === "string"
        ? body.email.trim()
        : typeof body.id === "string"
          ? body.id.trim()
          : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user || !data.session) {
        return res
          .status(401)
          .json({ error: error?.message || "Invalid email or password" });
      }

      if (resolveUserRole(data.user) !== "admin") {
        return res
          .status(403)
          .json({ error: "This account does not have admin access" });
      }

      res.cookie(COOKIE_NAME, data.session.access_token, {
        ...getSessionCookieOptions(req),
        maxAge: (data.session.expires_in ?? 3600) * 1000,
      });

      return res.json({
        authenticated: true,
        id: data.user.email,
        accessToken: data.session.access_token,
      });
    } catch (error) {
      console.error("[AdminLogin] Failed:", error);
      return res.status(500).json({ error: "Authentication service error" });
    }
  });

  app.get("/api/admin/me", async (req, res) => {
    const user = await getAuthenticatedUser(req);
    const isAdmin = user?.role === "admin";
    return res.json({
      authenticated: isAdmin,
      id: isAdmin ? user.email ?? user.id : null,
      role: user?.role ?? null,
    });
  });

  app.post("/api/admin/logout", (req, res) => {
    res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(req), maxAge: -1 });
    return res.json({ authenticated: false });
  });

  app.get("/api/admin/orders", async (req, res) => {
    if (!(await getAdminUser(req))) {
      return res.status(401).json({ error: "Admin login required" });
    }
    try {
      return res.json({ orders: await getOrders() });
    } catch (error) {
      console.error("[Orders] Failed to list orders", error);
      return res.status(500).json({ error: "Orders are temporarily unavailable" });
    }
  });

  app.patch("/api/admin/orders/:id", async (req, res) => {
    if (!(await getAdminUser(req))) {
      return res.status(401).json({ error: "Admin login required" });
    }
    const orderId = Number(req.params.id);
    const status = (req.body as { status?: unknown } | undefined)?.status;
    if (
      !Number.isInteger(orderId) ||
      orderId <= 0 ||
      typeof status !== "string" ||
      !VALID_ORDER_STATUSES.has(status as OrderStatus)
    ) {
      return res.status(400).json({ error: "Invalid order ID or status" });
    }
    try {
      const order = await updateOrderStatus(orderId, status as OrderStatus);
      return res.json({ order });
    } catch (error) {
      console.error("[Orders] Failed to update order", error);
      return res.status(500).json({ error: "Could not update order status" });
    }
  });

  app.post("/api/orders", async (req, res) => {
    const { customerName, phone, address, items, total } = req.body ?? {};
    if (
      typeof customerName !== "string" ||
      customerName.trim().length < 2 ||
      typeof phone !== "string" ||
      phone.trim().length < 7 ||
      typeof address !== "string" ||
      address.trim().length < 8 ||
      !Array.isArray(items) ||
      items.length === 0 ||
      typeof total !== "number"
    ) {
      return res.status(400).json({
        error: "Please provide your name, phone, address, and at least one item",
      });
    }
    try {
      await createOrder({
        customerName: customerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        items: JSON.stringify(items),
        total: Math.round(total),
        status: "new",
      });
      return res.status(201).json({ success: true });
    } catch (error) {
      console.error("[Orders] Failed to create order", error);
      return res.status(500).json({
        error: "Order could not be saved. Please use WhatsApp instead.",
      });
    }
  });

  app.get("/api/products", async (_req, res) => {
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

  app.post("/api/admin/products", async (req, res) => {
    if (!(await getAdminUser(req))) {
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

  app.put("/api/admin/products/:id", async (req, res) => {
    if (!(await getAdminUser(req))) {
      return res.status(401).json({ error: "Admin login required" });
    }
    const product = parseProductPayload({
      ...(req.body ?? {}),
      id: req.params.id,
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

  app.delete("/api/admin/products/:id", async (req, res) => {
    if (!(await getAdminUser(req))) {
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

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  return app;
}
