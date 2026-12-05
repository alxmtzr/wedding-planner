import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { countUsers, SESSION_COOKIE, validateSession, type SessionUser } from "./auth";
import { getDb } from "./db/client";

/** Reads and validates the current user session once per server render. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return validateSession(getDb(), token);
});

/** Requires an authenticated user; redirects to /setup or /login otherwise. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (user) return user;
  if (countUsers(getDb()) === 0) redirect("/setup");
  redirect("/login");
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    // Allow HTTP on local LAN; enable Secure only when explicitly requested.
    secure: process.env.COOKIE_SECURE === "true",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
