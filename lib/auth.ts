import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import * as schema from "./db/schema";

// In dev, Next.js falls back to 3001, 3002… when 3000 is busy. Trust those
// localhost origins so a port fallback doesn't trigger "Invalid origin" on
// login. Production stays locked to APP_URL only.
const devOrigins =
  process.env.NODE_ENV === "production"
    ? []
    : Array.from({ length: 11 }, (_, i) => `http://localhost:${3000 + i}`);

export const auth = betterAuth({
  baseURL: process.env.APP_URL || "http://localhost:3000",
  trustedOrigins: devOrigins,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
  },
});

export type Session = typeof auth.$Infer.Session;
