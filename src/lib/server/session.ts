import { cookies } from "next/headers";
import { getIronSession } from "iron-session";
import { ConfigurationError, HttpError } from "./errors";

export interface SessionData {
  shopId?: string;
}

function sessionOptions() {
  const password = process.env.SESSION_SECRET?.trim();
  if (!password || password.length < 32) {
    throw new ConfigurationError(
      "Sessions are not configured. Set SESSION_SECRET to a random value of at least 32 characters.",
      "SESSION_SECRET_MISSING",
    );
  }

  return {
    cookieName: "gbese_book_session",
    password,
    ttl: 60 * 60 * 24 * 30,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

export async function requireShopId(): Promise<string> {
  const session = await getSession();
  if (!session.shopId) {
    throw new HttpError(401, "Please sign in to continue.", "UNAUTHENTICATED");
  }
  return session.shopId;
}
