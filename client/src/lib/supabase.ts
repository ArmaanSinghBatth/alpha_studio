import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let clientPromise: Promise<SupabaseClient | null> | null = null;
let cachedClient: SupabaseClient | null = null;

function isValidConfig(url: string, key: string): boolean {
  if (!url || !key) return false;
  if (
    url.includes("your-project-ref.supabase.co") ||
    key.startsWith("your-supabase-")
  ) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeUrl(url: string): string {
  try {
    return new URL(url.trim()).origin;
  } catch {
    return url.trim();
  }
}

function createBrowserClient(url: string, anonKey: string): SupabaseClient {
  return createClient(normalizeUrl(url), anonKey.trim(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export function getSupabaseClientSync(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const envUrl = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();
  if (isValidConfig(envUrl, envKey)) {
    cachedClient = createBrowserClient(envUrl, envKey);
    return cachedClient;
  }
  return null;
}

export async function getSupabaseClientAsync(): Promise<SupabaseClient | null> {
  const sync = getSupabaseClientSync();
  if (sync) return sync;

  if (!clientPromise) {
    clientPromise = (async () => {
      try {
        const res = await fetch("/api/config", { cache: "no-store" });
        if (!res.ok) {
          clientPromise = null;
          return null;
        }
        const data = (await res.json()) as {
          configured?: boolean;
          supabaseUrl?: string;
          supabaseAnonKey?: string;
        };
        if (
          data.configured &&
          data.supabaseUrl &&
          data.supabaseAnonKey &&
          isValidConfig(data.supabaseUrl, data.supabaseAnonKey)
        ) {
          cachedClient = createBrowserClient(
            data.supabaseUrl,
            data.supabaseAnonKey
          );
          return cachedClient;
        }
      } catch {
        // Ignore network errors when checking runtime config
      }
      clientPromise = null;
      return null;
    })();
  }

  return clientPromise;
}

export async function getSupabaseAccessToken(): Promise<string | null> {
  const client = await getSupabaseClientAsync();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}
