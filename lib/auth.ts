import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import { admin } from "better-auth/plugins";

const baseURL =
  process.env.BETTER_AUTH_URL ??
  process.env.URL ??
  (process.env.NETLIFY ? undefined : "http://localhost:3000");

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL,
  emailAndPassword: { enabled: true, disableSignUp: true },
      plugins: [
    admin({
      bannedUserMessage: "This account has been deactivated. Please contact the shop owner.",
    }),
  ],
});