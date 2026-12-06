import type { User } from "@shared/types";
import type { Request } from "express";
import { getAuthenticatedUser } from "./supabase";

export async function getAdminUser(req: Request): Promise<User | null> {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function isAdminRequest(req: Request): Promise<boolean> {
  const admin = await getAdminUser(req);
  return admin !== null;
}
