import NextAuth from "next-auth";
import type { Adapter, AdapterUser } from "next-auth/adapters";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { User } from "@/lib/generated/prisma/client";

export const CredentialsSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

/** Turn "Jamie.Lee+food@x.com" into a free username like "jamie.leefood" or "jamie.leefood2". */
export async function generateUniqueUsername(seed: string): Promise<string> {
  const base =
    seed
      .split("@")[0]
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, "")
      .replace(/^[._]+|[._]+$/g, "")
      .slice(0, 20) || "foodie";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}${i + 1}`;
    const taken = await prisma.user.findUnique({ where: { username: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${base}${Date.now().toString(36)}`;
}

/**
 * The stock Prisma adapter writes only name/email/image/emailVerified, but our
 * User also needs a unique username. Wrap createUser to fill it in.
 */
function createAdapter(): Adapter {
  const base = PrismaAdapter(prisma);
  return {
    ...base,
    async createUser(data: AdapterUser): Promise<AdapterUser> {
      const user = await prisma.user.create({
        data: {
          email: data.email.toLowerCase(),
          name: data.name ?? null,
          image: data.image ?? null,
          emailVerified: data.emailVerified,
          username: await generateUniqueUsername(data.email),
        },
      });
      return { ...user, emailVerified: user.emailVerified };
    },
  };
}

const providers: Provider[] = [];
// OAuth providers switch on only when their credentials are configured.
if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) providers.push(GitHub);
if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) providers.push(Google);
providers.push(
  Credentials({
    credentials: { email: { type: "email" }, password: { type: "password" } },
    async authorize(raw) {
      const parsed = CredentialsSchema.safeParse(raw);
      if (!parsed.success) return null;
      const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
      if (!user?.passwordHash) return null;
      const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
      return ok ? { id: user.id, email: user.email, name: user.name, image: user.avatarUrl ?? user.image } : null;
    },
  }),
);

/** OAuth providers that are configured, for the sign-in page buttons. */
export const oauthProviders: Array<{ id: "github" | "google"; name: string }> = [
  ...(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET ? [{ id: "github" as const, name: "GitHub" }] : []),
  ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET ? [{ id: "google" as const, name: "Google" }] : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: createAdapter(),
  // JWT sessions are required for the Credentials provider; OAuth accounts
  // are still linked and stored through the adapter.
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  providers,
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});

// ---------- Session helpers (server only) ----------

/** The signed-in user's id, or null. Cheap: reads only the session cookie. */
export async function getSessionUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** The signed-in user's full row, or null (also null if the row was deleted). */
export async function getCurrentUser(): Promise<User | null> {
  const id = await getSessionUserId();
  if (!id) return null;
  return prisma.user.findUnique({ where: { id } });
}

/** For pages: the signed-in user, or a redirect to sign in that comes back here. */
export async function requireUser(returnTo: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/signin?callbackUrl=${encodeURIComponent(returnTo)}`);
  return user;
}

/** For pages that need a finished profile: also sends new users to onboarding. */
export async function requireOnboardedUser(returnTo: string): Promise<User> {
  const user = await requireUser(returnTo);
  if (!user.onboardedAt) redirect(`/onboarding?callbackUrl=${encodeURIComponent(returnTo)}`);
  return user;
}

/** For route handlers: the user id, or a ready-made 401 response. */
export async function requireApiUser(): Promise<{ userId: string } | { response: Response }> {
  const userId = await getSessionUserId();
  if (!userId) {
    return { response: Response.json({ error: "Sign in required" }, { status: 401 }) };
  }
  return { userId };
}

/** Only allow same-site relative redirects after sign-in. */
export function safeCallbackUrl(value: string | undefined | null, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}
