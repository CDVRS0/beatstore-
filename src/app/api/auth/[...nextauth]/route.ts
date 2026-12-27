import NextAuth from "next-auth";
import "@/lib/auth-url";
import { authOptions } from "@/lib/auth";
import { secureRoute } from "@/lib/http-security";

const handler = NextAuth(authOptions);
export const GET = handler;
export const POST = secureRoute(handler, { scope: "/api/auth", json: false, maxBytes: 16384 });
