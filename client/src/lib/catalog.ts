import type { Category, Product } from "@shared/types";

export type { Category, Product };

export const departments: { slug: string; label: Category; number: string; tagline: string }[] = [
  { slug: "shirts", label: "Shirts", number: "01", tagline: "Supima cotton oxfords, crisp broadcloth, and heritage checks for a considered daily rotation." },
  { slug: "jeans", label: "Jeans", number: "02", tagline: "Heavyweight indigo denim, vintage washes, and easy straight silhouettes." },
  { slug: "sweaters", label: "Sweaters", number: "03", tagline: "Fine cable-knit merino, cotton crews, and layered knitwear for refined seasonal dressing." },
  { slug: "jackets", label: "Jackets", number: "04", tagline: "Quilted field jackets and heritage outerwear engineered for crisp evenings." },
  { slug: "shoes", label: "Shoes", number: "05", tagline: "Low-profile suede and leather trainers, loafers, and curated studio footwear." },
  { slug: "belts", label: "Belts", number: "06", tagline: "Full-grain leather, reversible calfskin, and brushed brass hardware." },
  { slug: "perfumes", label: "Perfumes", number: "07", tagline: "Private-blend eau de parfum, smoky oud, and crisp bergamot selections." },
  { slug: "watches", label: "Watches", number: "08", tagline: "Classic steel chronographs, minimalist dress dials, and leather-strap timepieces." },
];

export const seedProducts: Product[] = [
  { id: "alpha-overshirt", name: "Utility Overshirt", brand: "Alpha Studio", category: "Jackets", price: 2499, oldPrice: 3299, description: "A clean, structured overshirt cut for daily layering. Brushed cotton, relaxed shoulder, and a considered weight for North Indian evenings.", sizes: ["S", "M", "L", "XL"], colors: ["Stone", "Black"], available: true, isNew: true, tone: "linear-gradient(145deg,#d8d0c5,#766f67)" },
  { id: "noir-denim", name: "Noir Straight Denim", brand: "Levi's", category: "Jeans", price: 3199, description: "A straight-leg denim with an easy break and just enough structure to move from day to night.", sizes: ["30", "32", "34", "36"], colors: ["Washed Black"], available: true, isBestseller: true, tone: "linear-gradient(145deg,#2c2b2b,#9b958c)" },
  { id: "minimal-coord", name: "Minimal Co-ord Set", brand: "Alpha Studio", category: "Sweaters", price: 2899, description: "A tonal two-piece set designed for the kind of plans that start casual and do not stay that way.", sizes: ["M", "L", "XL"], colors: ["Olive", "Sand"], available: true, isNew: true, tone: "linear-gradient(145deg,#9b9b7d,#d8cfc0)" },
  { id: "atlas-belt", name: "Atlas Leather Belt", brand: "Tommy Hilfiger", category: "Belts", price: 1799, oldPrice: 2199, description: "Full-grain leather, brushed metal hardware, and a quietly recognisable finish.", sizes: ["32", "34", "36", "38"], colors: ["Cognac", "Black"], available: true, isBestseller: true, tone: "linear-gradient(145deg,#b17745,#24201d)" },
  { id: "court-low", name: "Court Low Sneakers", brand: "Puma", category: "Shoes", price: 3999, description: "A low-profile court sneaker with a crisp upper and everyday cushioning.", sizes: ["7", "8", "9", "10", "11"], colors: ["White / Gum"], available: true, isDrop: true, tone: "linear-gradient(145deg,#f2eee8,#817c74)" },
  { id: "heritage-loafer", name: "Heritage Penny Loafer", brand: "Clarks", category: "Shoes", price: 5499, description: "A polished loafer with a soft leather upper for occasion dressing without the ceremony.", sizes: ["7", "8", "9", "10"], colors: ["Dark Tan"], available: false, soldOut: true, tone: "linear-gradient(145deg,#6e4937,#d5ad83)" },
  { id: "studio-chronograph", name: "Studio Steel Chronograph", brand: "Alpha Studio", category: "Watches", price: 6499, oldPrice: 7999, description: "Brushed stainless steel case, sapphire-coated crystal, and a clean sunray dial built for everyday tailoring.", sizes: ["40mm", "42mm"], colors: ["Silver / Navy"], available: true, isNew: true, tone: "linear-gradient(145deg,#333942,#b8bec6)" },
];

const STORAGE_KEY = "alpha-studio-products";
export function getProducts(): Product[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : seedProducts;
  } catch { return seedProducts; }
}
export function saveProducts(products: Product[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(products)); }

export async function fetchCatalogProducts(): Promise<Product[]> {
  try {
    const res = await fetch("/api/products", { cache: "no-store" });
    if (!res.ok) return getProducts();
    const data = (await res.json()) as {
      configured?: boolean;
      products?: Product[] | null;
    };
    if (data.configured && Array.isArray(data.products) && data.products.length > 0) {
      saveProducts(data.products);
      return data.products;
    }
  } catch {
    // Fall back to local/seed catalog when backend is unavailable
  }
  return getProducts();
}

export function money(value: number) { return `₹${value.toLocaleString("en-IN")}`; }
export function whatsappUrl(message: string) { return `https://wa.me/918550086000?text=${encodeURIComponent(message)}`; }
export function isProductAvailable(product: Product) { return product.available && !product.soldOut; }
export function getProductImages(product: Pick<Product, "image" | "images">): string[] {
  const list = [
    ...(Array.isArray(product.images) ? product.images : []),
    ...(product.image ? [product.image] : []),
  ]
    .map(item => item.trim())
    .filter(Boolean);
  return Array.from(new Set(list));
}
export function getPrimaryImage(product: Pick<Product, "image" | "images">): string | undefined {
  return getProductImages(product)[0];
}
