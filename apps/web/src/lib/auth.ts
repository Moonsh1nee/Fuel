import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { verifyCredentials } from "./credentials";
import { ApiError } from "./api/api-error";
import { ZodError } from "zod";

/**
 * Authentication is credentials-only (email + password, argon2). There is no
 * OAuth provider: Fuel is run locally by its owner, and the next-auth Account
 * table stays in the schema only because the Prisma adapter expects it.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (rawCredentials, request) => {
        try {
          return await verifyCredentials(rawCredentials, request);
        } catch (error) {
          if (error instanceof ZodError || error instanceof ApiError) return null;
          throw error;
        }
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user && "sessionVersion" in user) token.sessionVersion = user.sessionVersion;
      if (!token.sub) return null;
      const identity = await prisma.user.findUnique({ where: { id: token.sub }, select: { sessionVersion: true } });
      return identity && identity.sessionVersion === (token.sessionVersion ?? 0) ? token : null;
    },
    session: async ({ session, token }) => {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
