import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { limitRequest } from "@/lib/request-limit";
import { auditSecurity } from "@/lib/security-audit";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";

const sessionVersion = (hash: string) => createHash("sha256").update(hash).digest("hex");
import { prisma } from "@/lib/prisma";
import "@/lib/auth-url";

/**
 * Single NextAuth config serving two audiences via a `role` claim:
 *  - "admin"    → dashboard access (src/app/admin/**)
 *  - "customer" → account area, order history, wishlist
 *
 * Kept as one provider set (rather than two separate NextAuth instances)
 * to keep deployment simple. Admin routes are gated in middleware/layout
 * by checking session.user.role === "admin".
 */
export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/account/login",
  },
  providers: [
    CredentialsProvider({
      id: "admin",
      name: "Admin",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (typeof credentials?.email !== "string" || typeof credentials?.password !== "string" || !credentials.email || credentials.email.length > 254 || !credentials.password || credentials.password.length > 1024) return null;
        const attempt = new Request(process.env.NEXTAUTH_URL || "http://localhost:3000", { headers: request.headers as HeadersInit });
        if (await limitRequest(attempt, "login-admin", credentials.email.trim().toLowerCase(), 10, 15)) return null;
        const admin = await prisma.admin.findUnique({ where: { email: credentials.email } });
        if (!admin) { await auditSecurity("login_rejected", "login-admin", 401); return null; }
        const valid = await bcrypt.compare(credentials.password, admin.passwordHash);
        if (!valid) { await auditSecurity("login_rejected", "login-admin", 401); return null; }
        await auditSecurity("login_accepted", "login-admin", 200);
        return { id: admin.id, email: admin.email, name: admin.name, role: "admin", version: sessionVersion(admin.passwordHash) };
      },
    }),
    CredentialsProvider({
      id: "customer",
      name: "Customer",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (typeof credentials?.email !== "string" || typeof credentials?.password !== "string" || !credentials.email || credentials.email.length > 254 || !credentials.password || credentials.password.length > 1024) return null;
        const attempt = new Request(process.env.NEXTAUTH_URL || "http://localhost:3000", { headers: request.headers as HeadersInit });
        if (await limitRequest(attempt, "login-customer", credentials.email.trim().toLowerCase(), 10, 15)) return null;
        const customer = await prisma.customer.findUnique({ where: { email: credentials.email } });
        if (!customer || !customer.passwordHash) { await auditSecurity("login_rejected", "login-customer", 401); return null; }
        const valid = await bcrypt.compare(credentials.password, customer.passwordHash);
        if (!valid) { await auditSecurity("login_rejected", "login-customer", 401); return null; }
        await auditSecurity("login_accepted", "login-customer", 200);
        return { id: customer.id, email: customer.email, name: customer.name ?? "", role: "customer" };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as any).role;
        if (token.role === "admin") token.version = (user as any).version;
        token.id = (user as any).id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.role === "admin") {
        const admin = typeof token.id === "string" && token.version
          ? await prisma.admin.findUnique({ where: { id: token.id }, select: { passwordHash: true } })
          : null;
        if (!admin || token.version !== sessionVersion(admin.passwordHash)) {
          return { expires: new Date(0).toISOString() };
        }
      }
      if (session.user) {
        (session.user as any).role = token.role;
        (session.user as any).id = token.id;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
