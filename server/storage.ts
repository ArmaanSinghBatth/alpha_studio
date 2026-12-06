import crypto from "node:crypto";
import { ENV } from "./_core/env";
import { getSupabaseAdmin } from "./supabase";

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function ensureSpacePrefix(
  relKey: string,
  prefix: "public/" | "private/"
): string {
  const normalized = normalizeKey(relKey);
  if (normalized.startsWith(prefix)) return normalized;
  if (normalized.startsWith("public/") || normalized.startsWith("private/")) {
    throw new Error(
      `Storage key "${normalized}" conflicts with target space "${prefix}"`
    );
  }
  return `${prefix}${normalized}`;
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function storagePutPublic(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const supabase = getSupabaseAdmin();
  const key = appendHashSuffix(ensureSpacePrefix(relKey, "public/"));
  const body = typeof data === "string" ? Buffer.from(data) : data;

  const { error } = await supabase.storage
    .from(ENV.storageBucket)
    .upload(key, body, { contentType, upsert: false });

  if (error) {
    throw new Error(`Supabase storage upload failed: ${error.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(ENV.storageBucket)
    .getPublicUrl(key);

  return { key, url: urlData.publicUrl };
}

export async function storagePutPrivate(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string }> {
  const supabase = getSupabaseAdmin();
  const key = appendHashSuffix(ensureSpacePrefix(relKey, "private/"));
  const body = typeof data === "string" ? Buffer.from(data) : data;

  const { error } = await supabase.storage
    .from(ENV.storageBucket)
    .upload(key, body, { contentType, upsert: false });

  if (error) {
    throw new Error(`Supabase private storage upload failed: ${error.message}`);
  }

  return { key };
}

export async function storageGetSignedUrl(
  relKey: string,
  expiresSeconds = 300
): Promise<string> {
  const supabase = getSupabaseAdmin();
  const key = normalizeKey(relKey);
  const clamped = Math.min(3600, Math.max(60, Math.floor(expiresSeconds)));

  const { data, error } = await supabase.storage
    .from(ENV.storageBucket)
    .createSignedUrl(key, clamped);

  if (error || !data?.signedUrl) {
    throw new Error(
      `Supabase signed URL failed: ${error?.message ?? "No signed URL returned"}`
    );
  }

  return data.signedUrl;
}
