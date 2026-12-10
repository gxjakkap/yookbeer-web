import { boolean, integer, pgTable, primaryKey, text, timestamp, varchar } from "drizzle-orm/pg-core"
import { drizzle } from "drizzle-orm/postgres-js"
import type { AdapterAccountType } from "next-auth/adapters"
import postgres from "postgres"
import { ReportStatus, StudentStatus } from "@/lib/const"

const connectionString = process.env.DATABASE_URL || ""
const pool = postgres(connectionString, { max: 1 })

export const db = drizzle(pool)

export const thirtyeight = pgTable("thirtyeight", {
	stdid: varchar({ length: 20 }).primaryKey().notNull(),
	course: integer().notNull(),
	nameth: varchar({ length: 255 }),
	nameen: varchar({ length: 255 }).notNull(),
	nickth: varchar({ length: 255 }),
	nicken: varchar({ length: 255 }).notNull(),
	phone: varchar({ length: 20 }).notNull(),
	emailper: varchar({ length: 100 }),
	emailuni: varchar({ length: 100 }),
	emerphone: varchar({ length: 20 }),
	emerrelation: varchar({ length: 50 }),
	facebook: varchar({ length: 255 }),
	lineid: varchar({ length: 100 }),
	instagram: varchar({ length: 100 }),
	discord: varchar({ length: 100 }),
	img: varchar({ length: 20 }),
	status: text("status").notNull().default(StudentStatus.ATTENDING),
})

export const thirtynine = pgTable("thirtynine", {
	stdid: varchar({ length: 20 }).primaryKey().notNull(),
	course: integer().notNull(),
	nameth: varchar({ length: 255 }),
	nameen: varchar({ length: 255 }).notNull(),
	nickth: varchar({ length: 255 }),
	nicken: varchar({ length: 255 }).notNull(),
	phone: varchar({ length: 20 }).notNull(),
	emailper: varchar({ length: 100 }),
	emailuni: varchar({ length: 100 }),
	emerphone: varchar({ length: 20 }),
	emerrelation: varchar({ length: 50 }),
	facebook: varchar({ length: 255 }),
	lineid: varchar({ length: 100 }),
	instagram: varchar({ length: 100 }),
	discord: varchar({ length: 100 }),
	img: varchar({ length: 20 }),
	birthDay: integer("birth_day").notNull(),
	birthMonth: integer("birth_month").notNull(),
	status: text("status").notNull().default(StudentStatus.ATTENDING),
})

export const students = pgTable("students", {
	stdid: varchar({ length: 20 }).primaryKey().notNull(),
	gen: integer().notNull(),
	course: integer().notNull(),
	nameth: varchar({ length: 255 }),
	nameen: varchar({ length: 255 }).notNull(),
	nickth: varchar({ length: 255 }),
	nicken: varchar({ length: 255 }).notNull(),
	phone: varchar({ length: 20 }).notNull(),
	emailper: varchar({ length: 100 }),
	emailuni: varchar({ length: 100 }),
	emerphone: varchar({ length: 20 }),
	emerrelation: varchar({ length: 50 }),
	facebook: varchar({ length: 255 }),
	lineid: varchar({ length: 100 }),
	instagram: varchar({ length: 100 }),
	discord: varchar({ length: 100 }),
	img: varchar({ length: 20 }),
	birthDay: integer("birth_day"),
	birthMonth: integer("birth_month"),
	status: text("status").notNull().default(StudentStatus.ATTENDING),
})

export const invite = pgTable("invite", {
	id: integer().generatedAlwaysAsIdentity().notNull(),
	code: text("code").notNull().unique(),
	status: text("status").notNull().default("unused"),
	usedBy: text("used_by").references(() => users.id),
	createdBy: text("created_by")
		.notNull()
		.references(() => users.id, { onDelete: "cascade" }),
	creationDate: timestamp("creation_date", { withTimezone: true }).defaultNow().notNull(),
	claimDate: timestamp("claim_date", { withTimezone: true }),
})

export const apiKey = pgTable("api_key", {
	id: integer().generatedAlwaysAsIdentity().notNull(),
	name: varchar("name", { length: 50 }).notNull(),
	key: varchar("key", { length: 255 }).notNull(),
	expiresAt: timestamp("expiresAt"),
	owner: text("owner")
		.notNull()
		.references(() => users.id, { onDelete: "cascade" }),
})

export const calendarFeeds = pgTable("calendar_feed", {
	id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
	userId: text("user_id")
		.notNull()
		.references(() => users.id, { onDelete: "cascade" }),
	name: varchar("name", { length: 50 }).notNull(),
	// SHA-256 hex of the token; the token itself is only shown once at creation.
	tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
	expiresAt: timestamp("expires_at", { withTimezone: true }),
	lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
})

export const users = pgTable("user", {
	id: text("id")
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	name: text("name"),
	email: text("email").unique().notNull(),
	emailVerified: timestamp("emailVerified", { mode: "date" }),
	image: text("image"),
	role: varchar("role", { length: 100 }),
})

export const accounts = pgTable(
	"account",
	{
		userId: text("userId")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		type: text("type").$type<AdapterAccountType>().notNull(),
		provider: text("provider").notNull(),
		providerAccountId: text("providerAccountId").notNull(),
		refresh_token: text("refresh_token"),
		access_token: text("access_token"),
		expires_at: integer("expires_at"),
		token_type: text("token_type"),
		scope: text("scope"),
		id_token: text("id_token"),
		session_state: text("session_state"),
	},
	(account) => ({
		compoundKey: primaryKey({
			columns: [account.provider, account.providerAccountId],
		}),
	})
)

export const sessions = pgTable("session", {
	sessionToken: text("sessionToken").primaryKey(),
	userId: text("userId")
		.notNull()
		.references(() => users.id, { onDelete: "cascade" }),
	expires: timestamp("expires", { mode: "date" }).notNull(),
})

export const verificationTokens = pgTable(
	"verificationToken",
	{
		identifier: text("identifier").notNull(),
		token: text("token").notNull(),
		expires: timestamp("expires", { mode: "date" }).notNull(),
	},
	(verificationToken) => ({
		compositePk: primaryKey({
			columns: [verificationToken.identifier, verificationToken.token],
		}),
	})
)

export const authenticators = pgTable(
	"authenticator",
	{
		credentialID: text("credentialID").notNull().unique(),
		userId: text("userId")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		providerAccountId: text("providerAccountId").notNull(),
		credentialPublicKey: text("credentialPublicKey").notNull(),
		counter: integer("counter").notNull(),
		credentialDeviceType: text("credentialDeviceType").notNull(),
		credentialBackedUp: boolean("credentialBackedUp").notNull(),
		transports: text("transports"),
	},
	(authenticator) => ({
		compositePK: primaryKey({
			columns: [authenticator.userId, authenticator.credentialID],
		}),
	})
)

export const logs = pgTable("log", {
	id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
	action: text("action").notNull(),
	actor: text("actor")
		.notNull()
		.references(() => users.id, { onDelete: "no action" }),
	target: text("target"),
	details: text("details"),
	timestamp: timestamp("timestamp", { withTimezone: true }).defaultNow().notNull(),
})

export const reports = pgTable("report", {
	id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
	stdid: varchar({ length: 20 })
		.notNull()
		.references(() => students.stdid, { onDelete: "cascade" }),
	reporter: text("reporter").references(() => users.id, { onDelete: "set null" }),
	reasons: text("reasons").array().notNull(),
	deadSocials: text("dead_socials").array().notNull().default([]),
	wrongFields: text("wrong_fields").array().notNull().default([]),
	newStdid: varchar("new_stdid", { length: 20 }),
	note: text("note"),
	status: text("status").notNull().default(ReportStatus.UNRESOLVED),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	statusChangedBy: text("status_changed_by").references(() => users.id, { onDelete: "set null" }),
	statusChangedAt: timestamp("status_changed_at", { withTimezone: true }),
})
