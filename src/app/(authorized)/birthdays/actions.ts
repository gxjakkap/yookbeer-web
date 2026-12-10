"use server"

import { count, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import z from "zod"
import { db } from "@/db"
import { calendarFeeds } from "@/db/schema"
import { FEED_EXPIRY_OPTIONS, type FeedExpiry, feedExpiryDate, MAX_FEEDS_PER_USER } from "@/lib/calendar-feed"
import { generateFeedToken, hashFeedToken } from "@/lib/calendar-feed-token"
import { ForbiddenError, PublicError } from "@/lib/errors"
import { actionLog, LogAction } from "@/lib/log"
import { isAdmin, isAuthorized } from "@/lib/rba"
import { authedProcedure } from "@/lib/server-actions"

const expiryKeys = Object.keys(FEED_EXPIRY_OPTIONS) as [FeedExpiry, ...FeedExpiry[]]

export const createCalendarFeed = authedProcedure
	.createServerAction()
	.input(
		z.object({
			name: z.string().trim().min(1).max(50),
			expiry: z.enum(expiryKeys),
		})
	)
	.handler(async ({ input, ctx }) => {
		const { id: userId, role } = ctx.session.user
		if (!userId || !role || !isAuthorized(role)) throw new ForbiddenError()

		const [{ total }] = await db
			.select({ total: count() })
			.from(calendarFeeds)
			.where(eq(calendarFeeds.userId, userId))
		if (total >= MAX_FEEDS_PER_USER)
			throw new PublicError(`You can have at most ${MAX_FEEDS_PER_USER} feeds. Delete one first.`)

		const token = generateFeedToken()
		const expiresAt = feedExpiryDate(input.expiry)
		const [feed] = await db
			.insert(calendarFeeds)
			.values({ userId, name: input.name, tokenHash: hashFeedToken(token), expiresAt })
			.returning({ id: calendarFeeds.id })

		void actionLog({
			action: LogAction.CREATE_CALENDAR_FEED,
			actor: userId,
			target: String(feed.id),
			details: JSON.stringify({ name: input.name, expiresAt }),
		})
		revalidatePath("/birthdays")
		revalidatePath("/admin")
		return { token }
	})

export const deleteCalendarFeed = authedProcedure
	.createServerAction()
	.input(z.object({ id: z.number().int() }))
	.handler(async ({ input, ctx }) => {
		const { id: userId, role } = ctx.session.user
		if (!userId || !role || !isAuthorized(role)) throw new ForbiddenError()

		const [feed] = await db.select().from(calendarFeeds).where(eq(calendarFeeds.id, input.id)).limit(1)
		if (!feed) throw new PublicError("Feed not found")
		if (feed.userId !== userId && !isAdmin(role)) throw new ForbiddenError()

		await db.delete(calendarFeeds).where(eq(calendarFeeds.id, input.id))

		void actionLog({
			action: LogAction.DELETE_CALENDAR_FEED,
			actor: userId,
			target: String(feed.id),
			details: JSON.stringify({ name: feed.name, owner: feed.userId, expiresAt: feed.expiresAt }),
		})
		revalidatePath("/birthdays")
		revalidatePath("/admin")
	})
