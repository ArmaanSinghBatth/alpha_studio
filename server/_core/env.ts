function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed;
  }
}

export const ENV = {
  get supabaseUrl() {
    return normalizeSupabaseUrl(
      process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? ""
    );
  },
  get supabaseAnonKey() {
    return (
      process.env.SUPABASE_ANON_KEY ??
      process.env.VITE_SUPABASE_ANON_KEY ??
      ""
    ).trim();
  },
  get supabaseServiceRoleKey() {
    return (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  },
  get adminEmail() {
    return (
      process.env.ALPHA_ADMIN_EMAIL ??
      process.env.ALPHA_ADMIN_ID ??
      ""
    )
      .trim()
      .toLowerCase();
  },
  get storageBucket() {
    return (process.env.SUPABASE_STORAGE_BUCKET ?? "product-images").trim();
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
};
