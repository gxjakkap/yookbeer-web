import { desc, eq } from "drizzle-orm"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { BirthdayFeedForm } from "@/components/birthday-feed-form"
import { CalendarFeedTable } from "@/components/table/calendar-feed-table"
import { db } from "@/db"
import { calendarFeeds } from "@/db/schema"
import { MAX_FEEDS_PER_USER } from "@/lib/calendar-feed"

export const metadata: Metadata = {
	title: "Birthdays | yookbeer",
}

export default async function BirthdaysPage() {
	const session = await auth()
	if (!session?.user.id) redirect("/login")

	const feeds = await db
		.select({
			id: calendarFeeds.id,
			name: calendarFeeds.name,
			createdAt: calendarFeeds.createdAt,
			expiresAt: calendarFeeds.expiresAt,
			lastUsedAt: calendarFeeds.lastUsedAt,
		})
		.from(calendarFeeds)
		.where(eq(calendarFeeds.userId, session.user.id))
		.orderBy(desc(calendarFeeds.createdAt))

	return (
		<div className="mx-auto flex w-full max-w-[90vw] flex-col gap-y-12 pb-20 lg:max-w-4xl">
			<section className="flex flex-col gap-y-3">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">Birthday calendar</h1>
					<p className="text-sm text-muted-foreground">
						Subscribe to classmates' birthdays in Google Calendar, Apple Calendar or Outlook.
						Edits to student data show up the next time your calendar app refreshes.
					</p>
				</div>
				<BirthdayFeedForm atLimit={feeds.length >= MAX_FEEDS_PER_USER} />
			</section>
			<section className="flex flex-col gap-y-3">
				<div>
					<h2 className="text-xl font-semibold tracking-tight">Your feeds</h2>
					<p className="text-sm text-muted-foreground">
						{feeds.length} of {MAX_FEEDS_PER_USER}. Deleting a feed stops every calendar
						subscribed to it.
					</p>
				</div>
				<CalendarFeedTable data={feeds} />
			</section>
		</div>
	)
}
