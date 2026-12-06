import { createClient, type SupabaseClient, type User as SupabaseUser } from "@supabase/supabase-js";
import { COOKIE_NAME } from "@shared/const";
import type { User, UserRole } from "@shared/types";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { ENV } from "./_core/env";

let cachedAdminKey = "";
let cachedAdminUrl = "";
let cachedAdminClient: SupabaseClient | null = null;

let cachedAnonKey = "";
let cachedAnonUrl = "";
let cachedAnonClient: SupabaseClient | null = null;

function isPlaceholder(value: string): boolean {
  if (!value) return true;
  return (
    value.includes("your-project-ref.supabase.co") ||
    value.startsWith("your-supabase-") ||
    value === "..."
  );
}

function isValidHttpUrl(value: string): boolean {
  if (isPlaceholder(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSupabaseClientConfigured(): boolean {
  return isValidHttpUrl(ENV.supabaseUrl) && !isPlaceholder(ENV.supabaseAnonKey);
}

export function isSupabaseAdminConfigured(): boolean {
  return (
    isValidHttpUrl(ENV.supabaseUrl) &&
    !isPlaceholder(ENV.supabaseServiceRoleKey)
  );
}

export function getSupabaseAdmin(): SupabaseClient {
  if (!isSupabaseAdminConfigured()) {
    throw new Error(
      "Supabase admin is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  if (
    !cachedAdminClient ||
    cachedAdminUrl !== ENV.supabaseUrl ||
    cachedAdminKey !== ENV.supabaseServiceRoleKey
  ) {
    cachedAdminUrl = ENV.supabaseUrl;
    cachedAdminKey = ENV.supabaseServiceRoleKey;
    cachedAdminClient = createClient(ENV.supabaseUrl, ENV.supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return cachedAdminClient;
}

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseClientConfigured()) {
    throw new Error(
      "Supabase client is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY."
    );
  }
  if (
    !cachedAnonClient ||
    cachedAnonUrl !== ENV.supabaseUrl ||
    cachedAnonKey !== ENV.supabaseAnonKey
  ) {
    cachedAnonUrl = ENV.supabaseUrl;
    cachedAnonKey = ENV.supabaseAnonKey;
    cachedAnonClient = createClient(ENV.supabaseUrl, ENV.supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return cachedAnonClient;
}

export function resolveUserRole(supabaseUser: SupabaseUser): UserRole {
  const appRole = supabaseUser.app_metadata?.role;
  const userRole = supabaseUser.user_metadata?.role;
  if (appRole === "admin" || userRole === "admin") {
    return "admin";
  }
  if (
    ENV.adminEmail &&
    supabaseUser.email &&
    supabaseUser.email.trim().toLowerCase() === ENV.adminEmail
  ) {
    return "admin";
  }
  return "user";
}

export function mapSupabaseUser(supabaseUser: SupabaseUser): User {
  const metadataName =
    supabaseUser.user_metadata?.full_name ??
    supabaseUser.user_metadata?.name ??
    null;
  return {
    id: supabaseUser.id,
    email: supabaseUser.email ?? null,
    name: typeof metadataName === "string" ? metadataName : supabaseUser.email ?? null,
    role: resolveUserRole(supabaseUser),
    createdAt: supabaseUser.created_at,
    lastSignedIn: supabaseUser.last_sign_in_at ?? null,
  };
}

export function extractAccessToken(req: Request): string | null {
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

export async function getAuthenticatedUser(req: Request): Promise<User | null> {
  const token = extractAccessToken(req);
  if (!token) return null;

  const client = isSupabaseAdminConfigured()
    ? getSupabaseAdmin()
    : isSupabaseClientConfigured()
      ? getSupabaseClient()
      : null;

  if (!client) return null;

  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return null;
    return mapSupabaseUser(data.user);
  } catch {
    return null;
  }
}
