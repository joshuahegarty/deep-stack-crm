import { auth } from "@/lib/auth";

/**
 * Get the current session in a server context (API route or server component).
 * Returns the session user or null if not authenticated.
 */
export async function getSession() {
  const session = await auth();
  return session?.user ?? null;
}

/**
 * Type for the session user object returned by getSession().
 */
export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "MANAGER" | "MEMBER" | "SALES";
};
