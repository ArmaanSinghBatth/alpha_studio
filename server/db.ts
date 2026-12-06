import type {
  InsertOrder,
  Order,
  OrderStatus,
  Product,
} from "@shared/types";
import {
  getSupabaseAdmin,
  getSupabaseClient,
  isSupabaseAdminConfigured,
  isSupabaseClientConfigured,
} from "./supabase";

type OrderRow = {
  id: number;
  customer_name: string;
  phone: string;
  address: string;
  items: string;
  total: number;
  status: OrderStatus;
  created_at: string;
};

type ProductRow = {
  id: string;
  name: string;
  brand: string;
  category: Product["category"];
  price: number;
  old_price: number | null;
  description: string;
  sizes: string[];
  colors: string[];
  available: boolean;
  sold_out: boolean;
  is_new: boolean;
  is_drop: boolean;
  is_bestseller: boolean;
  tone: string;
  image: string | null;
  images?: string[] | null;
};

function mapOrder(row: OrderRow): Order {
  return {
    id: row.id,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    items: row.items,
    total: row.total,
    status: row.status,
    createdAt: row.created_at,
  };
}

function normalizeImages(image: string | null | undefined, images: string[] | null | undefined): string[] {
  const merged = [
    ...(Array.isArray(images) ? images : []),
    ...(typeof image === "string" ? [image] : []),
  ]
    .map(item => item.trim())
    .filter(Boolean);
  return Array.from(new Set(merged));
}

function mapProduct(row: ProductRow): Product {
  const images = normalizeImages(row.image, row.images);
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    price: row.price,
    oldPrice: row.old_price ?? undefined,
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
    images,
  };
}

function getReadClient() {
  if (isSupabaseAdminConfigured()) return getSupabaseAdmin();
  if (isSupabaseClientConfigured()) return getSupabaseClient();
  throw new Error("Supabase is not configured");
}

export async function createOrder(order: InsertOrder): Promise<void> {
  const client = getReadClient();
  const { error } = await client.from("orders").insert({
    customer_name: order.customerName,
    phone: order.phone,
    address: order.address,
    items: order.items,
    total: order.total,
    status: order.status ?? "new",
  });
  if (error) {
    throw new Error(`Failed to create order: ${error.message}`);
  }
}

export async function getOrders(): Promise<Order[]> {
  const client = getSupabaseAdmin();
  const { data, error } = await client
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch orders: ${error.message}`);
  }

  return (data as OrderRow[]).map(mapOrder);
}

export async function updateOrderStatus(
  id: number,
  status: OrderStatus
): Promise<Order> {
  const client = getSupabaseAdmin();
  const { data, error } = await client
    .from("orders")
    .update({ status })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to update order: ${error?.message ?? "Not found"}`);
  }

  return mapOrder(data as OrderRow);
}

export async function getProductsFromDb(): Promise<Product[]> {
  const client = getReadClient();
  const { data, error } = await client
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch products: ${error.message}`);
  }

  return (data as ProductRow[]).map(mapProduct);
}

export async function upsertProductInDb(product: Product): Promise<Product> {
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
    updated_at: new Date().toISOString(),
  };

  let { data, error } = await client
    .from("products")
    .upsert({ ...baseRow, images }, { onConflict: "id" })
    .select("*")
    .single();

  if (error && error.message.toLowerCase().includes("images")) {
    console.warn("[Products] 'images' column missing in Supabase; falling back to single 'image'. Re-run supabase/schema.sql to enable multi-image persistence.");
    ({ data, error } = await client
      .from("products")
      .upsert(baseRow, { onConflict: "id" })
      .select("*")
      .single());
  }

  if (error || !data) {
    throw new Error(`Failed to save product: ${error?.message ?? "Unknown error"}`);
  }

  return mapProduct(data as ProductRow);
}

export async function deleteProductFromDb(id: string): Promise<void> {
  const client = getSupabaseAdmin();
  const { error } = await client.from("products").delete().eq("id", id);
  if (error) {
    throw new Error(`Failed to delete product: ${error.message}`);
  }
}
