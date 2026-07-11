import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// ---------- better-auth tables (standard shapes) ----------

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", {
    mode: "timestamp_ms",
  }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", {
    mode: "timestamp_ms",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
});

// ---------- Beacon app tables ----------

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("free"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const bots = sqliteTable("bots", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  siteUrl: text("site_url"),
  color: text("color").notNull().default("#079257"),
  welcomeMessage: text("welcome_message")
    .notNull()
    .default("Hi! Ask me anything about our product."),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const sources = sqliteTable(
  "sources",
  {
    id: text("id").primaryKey(),
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // 'crawl' | 'text'
    url: text("url"),
    title: text("title").notNull(),
    status: text("status").notNull().default("ready"), // 'ready' | 'crawling' | 'error'
    error: text("error"),
    pageCount: integer("page_count").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("sources_bot_idx").on(t.botId)],
);

export const chunks = sqliteTable(
  "chunks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    url: text("url"),
    title: text("title"),
    content: text("content").notNull(),
    idx: integer("idx").notNull().default(0),
  },
  (t) => [index("chunks_bot_idx").on(t.botId), index("chunks_source_idx").on(t.sourceId)],
);

export const messages = sqliteTable(
  "messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    visitorId: text("visitor_id").notNull(),
    role: text("role").notNull(), // 'user' | 'assistant'
    content: text("content").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("messages_bot_idx").on(t.botId, t.createdAt)],
);

export const usage = sqliteTable(
  "usage",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    month: text("month").notNull(), // 'YYYY-MM'
    messages: integer("messages").notNull().default(0),
    replies: integer("replies").notNull().default(0),
  },
  (t) => [uniqueIndex("usage_ws_month_idx").on(t.workspaceId, t.month)],
);

export const monitors = sqliteTable(
  "monitors",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    url: text("url").notNull(),
    intervalSec: integer("interval_sec").notNull().default(300),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    status: text("status").notNull().default("pending"), // 'up' | 'down' | 'pending'
    failCount: integer("fail_count").notNull().default(0),
    lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
    lastResponseMs: integer("last_response_ms"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("monitors_ws_idx").on(t.workspaceId)],
);

export const checks = sqliteTable(
  "checks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    monitorId: text("monitor_id")
      .notNull()
      .references(() => monitors.id, { onDelete: "cascade" }),
    ok: integer("ok", { mode: "boolean" }).notNull(),
    httpStatus: integer("http_status"),
    responseMs: integer("response_ms"),
    error: text("error"),
    checkedAt: integer("checked_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("checks_monitor_time_idx").on(t.monitorId, t.checkedAt)],
);

export const incidents = sqliteTable(
  "incidents",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    monitorId: text("monitor_id").references(() => monitors.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    kind: text("kind").notNull().default("manual"), // 'auto' | 'manual'
    status: text("status").notNull().default("open"), // 'open' | 'resolved'
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
  },
  (t) => [index("incidents_ws_idx").on(t.workspaceId, t.createdAt)],
);

export const incidentUpdates = sqliteTable(
  "incident_updates",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    incidentId: text("incident_id")
      .notNull()
      .references(() => incidents.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("incident_updates_idx").on(t.incidentId)],
);

export const statusPages = sqliteTable(
  "status_pages",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description"),
    monitorIds: text("monitor_ids").notNull().default("[]"), // JSON array
    botId: text("bot_id").references(() => bots.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("status_pages_ws_idx").on(t.workspaceId)],
);

export const googleConnections = sqliteTable(
  "google_connections",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    googleAccountId: text("google_account_id"), // "accounts/123"
    locationId: text("location_id"), // "accounts/123/locations/456"
    locationName: text("location_name"),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    tokenExpiresAt: integer("token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    autoPost: integer("auto_post", { mode: "boolean" }).notNull().default(false),
    // 'pending' | 'pending_location' | 'connected' | 'error' | 'revoked'
    status: text("status").notNull().default("pending"),
    lastSyncedAt: integer("last_synced_at", { mode: "timestamp_ms" }),
    lastSyncError: text("last_sync_error"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [uniqueIndex("google_connections_ws_idx").on(t.workspaceId)],
);

export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    googleReviewId: text("google_review_id").notNull(), // Google review resource name
    reviewerName: text("reviewer_name").notNull(),
    rating: integer("rating").notNull(), // 1-5
    comment: text("comment"), // rating-only reviews have none
    googleCreateTime: integer("google_create_time", { mode: "timestamp_ms" }).notNull(),
    googleUpdateTime: integer("google_update_time", { mode: "timestamp_ms" }),
    dismissedAt: integer("dismissed_at", { mode: "timestamp_ms" }), // "no reply needed"
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("reviews_ws_google_idx").on(t.workspaceId, t.googleReviewId),
    index("reviews_ws_time_idx").on(t.workspaceId, t.createdAt),
  ],
);

export const reviewReplies = sqliteTable(
  "review_replies",
  {
    id: text("id").primaryKey(),
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    source: text("source").notNull().default("ai"), // 'ai' | 'human'
    status: text("status").notNull().default("draft"), // 'draft' | 'posted' | 'error'
    postError: text("post_error"),
    postedAt: integer("posted_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("review_replies_review_idx").on(t.reviewId),
    index("review_replies_ws_idx").on(t.workspaceId),
  ],
);

export const alerts = sqliteTable(
  "alerts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    monitorId: text("monitor_id").references(() => monitors.id, {
      onDelete: "cascade",
    }),
    incidentId: text("incident_id"),
    type: text("type").notNull(), // 'down' | 'recovered'
    message: text("message").notNull(),
    read: integer("read", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("alerts_ws_idx").on(t.workspaceId, t.createdAt)],
);
