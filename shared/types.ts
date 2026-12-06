/**
 * Unified type exports
 * Import shared types from this single entry point.
 */

export * from "./_core/errors";

export type UserRole = "user" | "admin";

export interface User {
  id: string;
  email: string | null;
  name: string | null;
  role: UserRole;
  createdAt: string;
  lastSignedIn: string | null;
}

export type OrderStatus = "new" | "contacted" | "fulfilled" | "cancelled";

export interface Order {
  id: number;
  customerName: string;
  phone: string;
  address: string;
  items: string;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface InsertOrder {
  customerName: string;
  phone: string;
  address: string;
  items: string;
  total: number;
  status?: OrderStatus;
}

export type Category =
  | "Shirts"
  | "Jeans"
  | "Sweaters"
  | "Jackets"
  | "Shoes"
  | "Belts"
  | "Perfumes"
  | "Watches"
  | "Clothing";

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price: number;
  oldPrice?: number;
  description: string;
  sizes: string[];
  colors: string[];
  available: boolean;
  soldOut?: boolean;
  isNew?: boolean;
  isDrop?: boolean;
  isBestseller?: boolean;
  tone: string;
  image?: string;
  images?: string[];
}
