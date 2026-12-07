import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const SESSION_COOKIE_NAME = "messy_session";
const ACTIVE_MESS_COOKIE_NAME = "messy_active_mess";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SessionPayload = {
  userId: string;
  tokenVersion: number;
  exp: number;
};

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET must be set (at least 16 characters)");
  }
  return secret;
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(
  userId: string,
  tokenVersion: number
): string {
  const payload: SessionPayload = {
    userId,
    tokenVersion,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0) {
    return null;
  }

  const encoded = token.slice(0, dotIndex);
  const signature = token.slice(dotIndex + 1);
  if (!encoded || !signature) {
    return null;
  }

  const expectedSignature = signPayload(encoded);
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expectedSignature, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<SessionPayload>;

    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.tokenVersion !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      userId: parsed.userId,
      tokenVersion: parsed.tokenVersion,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  userId: string,
  tokenVersion: number
): Promise<void> {
  const token = createSessionToken(userId, tokenVersion);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function readSessionCookie(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) {
    return null;
  }
  return verifySessionToken(raw);
}

export async function setActiveMessCookie(messId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_MESS_COOKIE_NAME, messId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function readActiveMessCookie(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(ACTIVE_MESS_COOKIE_NAME)?.value;
  if (!raw || !UUID_RE.test(raw)) {
    return null;
  }
  return raw;
}

export async function readAuthCookies(): Promise<{
  session: SessionPayload | null;
  activeMessId: string | null;
}> {
  const cookieStore = await cookies();
  const rawSession = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const rawActiveMess = cookieStore.get(ACTIVE_MESS_COOKIE_NAME)?.value;

  return {
    session: rawSession ? verifySessionToken(rawSession) : null,
    activeMessId:
      rawActiveMess && UUID_RE.test(rawActiveMess) ? rawActiveMess : null,
  };
}

export async function clearActiveMessCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_MESS_COOKIE_NAME);
}
