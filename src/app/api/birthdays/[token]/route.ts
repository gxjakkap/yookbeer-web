import { and, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm"
import type { NextRequest } from "next/server"
import { AVAILABLE } from "@/config/available-yearbook"
import { db } from "@/db"
import { calendarFeeds, students, users } from "@/db/schema"
import { buildBirthdayCalendar, parseFeedQuery } from "@/lib/birthday-ics"
import { isFeedExpired } from "@/lib/calendar-feed"
import { hashFeedToken } from "@/lib/calendar-feed-token"
import { StudentStatus } from "@/lib/const"
import { isAuthorized } from "@/lib/rba"

export const dynamic = "force-dynamic"

const notFound = () => new Response("Not found", { status: 404 })

// The app sits behind Traefik, so the request URL's own host is the container's.
function publicOrigin(req: NextRequest) {
	const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host")
	if (!host) return req.nextUrl.origin
	const proto = req.headers.get("x-forwarded-proto")?.split(",")[0] ?? req.nextUrl.protocol.replace(":", "")
	return `${proto}://${host}`
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
	const { token: raw } = await params
	const token = raw.endsWith(".ics") ? raw.slice(0, -4) : raw
	if (!token) return notFound()

	const [feed] = await db
		.select({ id: calendarFeeds.id, expiresAt: calendarFeeds.expiresAt, role: users.role })
		.from(calendarFeeds)
		.innerJoin(users, eq(users.id, calendarFeeds.userId))
		.where(eq(calendarFeeds.tokenHash, hashFeedToken(token)))
		.limit(1)

	// Feed access never outlives the owner's app access.
	if (!feed || isFeedExpired(feed.expiresAt) || !feed.role || !isAuthorized(feed.role)) return notFound()

	// Throttled to one write per hour so calendar polling doesn't write on every fetch.
	await db
		.update(calendarFeeds)
		.set({ lastUsedAt: sql`now()` })
		.where(
			and(
				eq(calendarFeeds.id, feed.id),
				or(
					isNull(calendarFeeds.lastUsedAt),
					lt(calendarFeeds.lastUsedAt, sql`now() - interval '1 hour'`)
				)
			)
		)

	const { gens, lang } = parseFeedQuery(
		req.nextUrl.searchParams,
		AVAILABLE.map((a) => a.gen)
	)

	const rows = gens.length
		? await db
				.select({
					stdid: students.stdid,
					gen: students.gen,
					nameth: students.nameth,
					nameen: students.nameen,
					nickth: students.nickth,
					nicken: students.nicken,
					birthDay: students.birthDay,
					birthMonth: students.birthMonth,
				})
				.from(students)
				.where(
					and(
						inArray(students.gen, gens),
						eq(students.status, StudentStatus.ATTENDING),
						isNotNull(students.birthDay),
						isNotNull(students.birthMonth)
					)
				)
				.orderBy(students.stdid)
		: []

	const body = buildBirthdayCalendar({ students: rows, lang, baseUrl: publicOrigin(req) })

	return new Response(body, {
		headers: {
			"Content-Type": "text/calendar; charset=utf-8",
			"Content-Disposition": 'inline; filename="cpe-birthdays.ics"',
			"Cache-Control": "private, no-store",
			"X-Robots-Tag": "noindex",
		},
	})
}
