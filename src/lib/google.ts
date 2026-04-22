import { google } from "googleapis";
import { prisma } from "@/lib/prisma";

/**
 * Central Google OAuth2 helper. Creates an oauth2 client scoped to the
 * current environment's credentials and, when given a userId, attaches
 * that user's stored tokens (refreshing automatically if expired).
 *
 * Scopes requested during consent:
 *  - https://www.googleapis.com/auth/calendar        (Calendar read/write)
 *  - https://www.googleapis.com/auth/gmail.readonly   (Gmail read-only)
 *  - https://www.googleapis.com/auth/userinfo.email   (to know which Google account)
 */

const SCOPES = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

function getRedirectUri() {
  const base =
    process.env.NEXTAUTH_URL ||
    (process.env.RAILWAY_PUBLIC_DOMAIN
      ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
      : "http://localhost:3000");
  return `${base}/api/integrations/google/callback`;
}

/**
 * Build a bare OAuth2 client with app credentials but no user tokens.
 */
export function createOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    getRedirectUri()
  );
}

/**
 * Generate the consent URL the user should visit.
 * `state` carries the CRM userId so the callback can link the tokens.
 */
export function getConsentUrl(userId: string) {
  const client = createOAuth2Client();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // force to always get a refresh token
    scope: SCOPES,
    state: userId,
  });
}

/**
 * Exchange an authorization code for tokens and persist them on the user.
 */
export async function exchangeCodeForTokens(code: string, userId: string) {
  const client = createOAuth2Client();
  const { tokens } = await client.getToken(code);

  // Fetch the Google email address
  client.setCredentials(tokens);
  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const { data } = await oauth2.userinfo.get();

  await prisma.user.update({
    where: { id: userId },
    data: {
      googleAccessToken: tokens.access_token ?? null,
      googleRefreshToken: tokens.refresh_token ?? null,
      googleTokenExpiry: tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : null,
      googleEmail: data.email ?? null,
    },
  });

  return { email: data.email };
}

/**
 * Get an authenticated OAuth2 client for a specific user.
 * Automatically refreshes expired tokens and persists the new ones.
 * Returns null if the user has no Google tokens stored.
 */
export async function getAuthenticatedClient(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      googleAccessToken: true,
      googleRefreshToken: true,
      googleTokenExpiry: true,
    },
  });

  if (!user?.googleRefreshToken) return null;

  const client = createOAuth2Client();
  client.setCredentials({
    access_token: user.googleAccessToken,
    refresh_token: user.googleRefreshToken,
    expiry_date: user.googleTokenExpiry?.getTime(),
  });

  // Listen for token refresh events and persist new tokens
  client.on("tokens", async (tokens) => {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          googleAccessToken: tokens.access_token ?? undefined,
          googleTokenExpiry: tokens.expiry_date
            ? new Date(tokens.expiry_date)
            : undefined,
          ...(tokens.refresh_token && {
            googleRefreshToken: tokens.refresh_token,
          }),
        },
      });
    } catch (err) {
      console.error("[google] Failed to persist refreshed tokens:", err);
    }
  });

  return client;
}

/**
 * Disconnect Google — clear all stored tokens for a user.
 */
export async function disconnectGoogle(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      googleAccessToken: null,
      googleRefreshToken: null,
      googleTokenExpiry: null,
      googleEmail: null,
      gmailSyncEnabled: false,
      gmailLastSyncAt: null,
      gmailHistoryId: null,
    },
  });
}
