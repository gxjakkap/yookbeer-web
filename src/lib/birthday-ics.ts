export type FeedLang = "th" | "en"

export interface BirthdayStudent {
	stdid: string
	gen: number
	nameth: string | null
	nameen: string
	nickth: string | null
	nicken: string
	birthDay: number | null
	birthMonth: number | null
}

export const CALENDAR_NAME = "CPE Birthdays"
const REFRESH = "PT12H"
// Leap year, so a Feb 29 birthday has a valid first occurrence.
const BASE_YEAR = 2000

/**
 * Reads ?gens= and ?lang= from a feed URL.
 * Missing gens means every available gen; unknown gens are dropped. Language defaults to Thai.
 */
export function parseFeedQuery(params: URLSearchParams, availableGens: number[]) {
	const raw = params.get("gens")
	const gens =
		raw === null || raw.trim() === ""
			? availableGens
			: [...new Set(raw.split(",").map((g) => Number(g.trim())))].filter((g) =>
					availableGens.includes(g)
				)
	const lang: FeedLang = params.get("lang") === "en" ? "en" : "th"
	return { gens, lang }
}

export function escapeText(value: string) {
	return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n")
}

const encoder = new TextEncoder()

/** Folds a content line to at most 75 octets per line (RFC 5545 §3.1) without splitting a UTF-8 character. */
export function foldLine(line: string) {
	const parts: string[] = []
	let current = ""
	let size = 0
	for (const char of line) {
		const charSize = encoder.encode(char).length
		// Continuation lines start with a space, which counts toward their 75 octets.
		const limit = parts.length === 0 ? 75 : 74
		if (size + charSize > limit) {
			parts.push(current)
			current = ""
			size = 0
		}
		current += char
		size += charSize
	}
	parts.push(current)
	return parts.join("\r\n ")
}

const pad = (n: number) => String(n).padStart(2, "0")

const icsDate = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`

const icsDateTime = (d: Date) =>
	`${icsDate(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`

function birthdayStart(day: number | null, month: number | null): Date | null {
	if (!day || !month || !Number.isInteger(day) || !Number.isInteger(month)) return null
	if (month < 1 || month > 12 || day < 1) return null
	const date = new Date(Date.UTC(BASE_YEAR, month - 1, day))
	// Rejects days past the end of the month, e.g. Apr 31 rolling over to May 1.
	return date.getUTCMonth() === month - 1 ? date : null
}

function eventLines(s: BirthdayStudent, lang: FeedLang, baseUrl: string, stamp: string, domain: string) {
	const start = birthdayStart(s.birthDay, s.birthMonth)
	if (!start) return null
	const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
	const isLeapDay = s.birthMonth === 2 && s.birthDay === 29
	const nick = lang === "th" ? s.nickth || s.nicken : s.nicken
	const fullNames = lang === "th" ? [s.nameth, s.nameen] : [s.nameen, s.nameth]
	const url = `${baseUrl}/std/${encodeURIComponent(s.stdid)}`
	const description = [...fullNames.filter((n): n is string => !!n), url].join("\n")

	return [
		"BEGIN:VEVENT",
		`UID:${s.stdid}@${domain}`,
		`DTSTAMP:${stamp}`,
		`DTSTART;VALUE=DATE:${icsDate(start)}`,
		`DTEND;VALUE=DATE:${icsDate(end)}`,
		// Last day of February: Feb 28 in common years, Feb 29 in leap years.
		isLeapDay ? "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "RRULE:FREQ=YEARLY",
		`SUMMARY:${escapeText(`🎂 ${nick} (CPE${s.gen})`)}`,
		`DESCRIPTION:${escapeText(description)}`,
		`URL:${url}`,
		"TRANSP:TRANSPARENT",
		"END:VEVENT",
	]
}

/** Builds the full .ics body. Students with a missing or impossible birthday are skipped. */
export function buildBirthdayCalendar(opts: {
	students: BirthdayStudent[]
	lang: FeedLang
	baseUrl: string
	now?: Date
}) {
	const { students, lang, baseUrl, now = new Date() } = opts
	const stamp = icsDateTime(now)
	const domain = new URL(baseUrl).hostname

	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//yookbeer//Birthdays//EN",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		`X-WR-CALNAME:${CALENDAR_NAME}`,
		`NAME:${CALENDAR_NAME}`,
		`REFRESH-INTERVAL;VALUE=DURATION:${REFRESH}`,
		`X-PUBLISHED-TTL:${REFRESH}`,
		...students.flatMap((s) => eventLines(s, lang, baseUrl, stamp, domain) ?? []),
		"END:VCALENDAR",
	]
	return `${lines.map(foldLine).join("\r\n")}\r\n`
}
