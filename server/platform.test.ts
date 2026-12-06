import type { User as SupabaseUser } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE_NAME } from "../shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import {
  extractAccessToken,
  isSupabaseAdminConfigured,
  isSupabaseClientConfigured,
  mapSupabaseUser,
  resolveUserRole,
} from "./supabase";

afterEach(() => {
  vi.unstubAllEnvs();
});

function fakeSupabaseUser(
  overrides: Partial<SupabaseUser> = {}
): SupabaseUser {
  return {
    id: "user-123",
    app_metadata: {},
    user_metadata: { name: "Ashish" },
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
    email: "ashish@alpha.std",
    ...overrides,
  };
}

describe("supabase platform integration", () => {
  it("treats placeholder Supabase credentials as unconfigured", () => {
    vi.stubEnv("SUPABASE_URL", "https://your-project-ref.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "your-supabase-anon-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "your-supabase-service-role-key");

    expect(isSupabaseClientConfigured()).toBe(false);
    expect(isSupabaseAdminConfigured()).toBe(false);
  });

  it("recognizes valid Supabase client and admin environment config", () => {
    vi.stubEnv("SUPABASE_URL", "https://demo-project.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.anon");
    vi.stubEnv(
      "SUPABASE_SERVICE_ROLE_KEY",
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.service"
    );

    expect(isSupabaseClientConfigured()).toBe(true);
    expect(isSupabaseAdminConfigured()).toBe(true);
  });

  it("grants admin role via app_metadata or configured ALPHA_ADMIN_EMAIL", () => {
    vi.stubEnv("ALPHA_ADMIN_EMAIL", "ashish@alpha.std");

    expect(resolveUserRole(fakeSupabaseUser({ email: "ashish@alpha.std" }))).toBe(
      "admin"
    );
    expect(resolveUserRole(fakeSupabaseUser({ email: "customer@example.com" }))).toBe(
      "user"
    );
    expect(
      resolveUserRole(
        fakeSupabaseUser({
          email: "customer@example.com",
          app_metadata: { role: "admin" },
        })
      )
    ).toBe("admin");

    const mapped = mapSupabaseUser(fakeSupabaseUser());
    expect(mapped).toMatchObject({
      id: "user-123",
      email: "ashish@alpha.std",
      name: "Ashish",
      role: "admin",
    });
  });

  it("extracts Bearer tokens first and falls back to the session cookie", () => {
    expect(
      extractAccessToken({
        headers: {
          authorization: "Bearer header-jwt",
          cookie: `${COOKIE_NAME}=cookie-jwt`,
        },
      } as never)
    ).toBe("header-jwt");

    expect(
      extractAccessToken({
        headers: {
          cookie: `${COOKIE_NAME}=cookie-jwt`,
        },
      } as never)
    ).toBe("cookie-jwt");
  });

  it("sets secure cookies in production or behind HTTPS", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(
      getSessionCookieOptions({ protocol: "http", headers: {} } as never)
    ).toMatchObject({ httpOnly: true, sameSite: "lax", secure: false });

    expect(
      getSessionCookieOptions({
        protocol: "http",
        headers: { "x-forwarded-proto": "https" },
      } as never)
    ).toMatchObject({ httpOnly: true, sameSite: "lax", secure: true });
  });
});
