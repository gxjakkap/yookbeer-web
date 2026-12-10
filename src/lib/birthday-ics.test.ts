import { describe, expect, test } from "bun:test"
import {
	type BirthdayStudent,
	buildBirthdayCalendar,
	escapeText,
	foldLine,
	parseFeedQuery,
} from "./birthday-ics"

const base: BirthdayStudent = {
	stdid: "660610001",
	gen: 40,
	nameth: "สมชาย ใจดี",
	nameen: "Somchai Jaidee",
	nickth: "ชาย",
	nicken: "Chai",
	birthDay: 15,
	birthMonth: 6,
}

const build = (students: BirthdayStudent[], lang: "th" | "en" = "th") =>
	buildBirthdayCalendar({
		students,
		lang,
		baseUrl: "https://yb.example.com",
		now: new Date(Date.UTC(2026, 11, 10, 8, 30, 0)),
	})

// Undo line folding so assertions can match whole properties.
const unfold = (ics: string) => ics.replace(/\r\n /g, "")

describe("parseFeedQuery", () => {
	const available = [38, 39, 40]

	test("missing gens means all available, lang defaults to th", () => {
		expect(parseFeedQuery(new URLSearchParams(""), available)).toEqual({ gens: available, lang: "th" })
	})

	test("unknown and duplicate gens are dropped", () => {
		expect(parseFeedQuery(new URLSearchParams("gens=40,99,abc,40,38"), available).gens).toEqual([40, 38])
	})

	test("only unknown gens gives an empty selection", () => {
		expect(parseFeedQuery(new URLSearchParams("gens=99"), available).gens).toEqual([])
	})

	test("lang=en is honored, anything else falls back to th", () => {
		expect(parseFeedQuery(new URLSearchParams("lang=en"), available).lang).toBe("en")
		expect(parseFeedQuery(new URLSearchParams("lang=fr"), available).lang).toBe("th")
	})
})

describe("escapeText", () => {
	test("escapes backslash, semicolon, comma and newlines", () => {
		expect(escapeText("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf")
	})
})

describe("foldLine", () => {
	test("leaves short lines alone", () => {
		expect(foldLine("SUMMARY:hi")).toBe("SUMMARY:hi")
	})

	test("keeps every physical line within 75 octets and never splits a Thai character", () => {
		const line = `DESCRIPTION:${"สวัสดี".repeat(30)}`
		const folded = foldLine(line)
		const physical = folded.split("\r\n")
		expect(physical.length).toBeGreaterThan(1)
		for (const p of physical) {
			expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75)
			expect(p).not.toContain("�")
		}
		expect(folded.replace(/\r\n /g, "")).toBe(line)
	})
})

describe("buildBirthdayCalendar", () => {
	test("calendar header uses the fixed name and 12h refresh, CRLF line endings", () => {
		const ics = build([])
		expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true)
		expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true)
		expect(ics).toContain("X-WR-CALNAME:CPE Birthdays\r\n")
		expect(ics).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT12H\r\n")
		expect(ics).toContain("X-PUBLISHED-TTL:PT12H\r\n")
		expect(ics).not.toContain("BEGIN:VEVENT")
		expect(ics.replace(/\r\n/g, "")).not.toContain("\n")
	})

	test("one yearly all-day event with a stable UID", () => {
		const ics = unfold(build([base]))
		expect(ics).toContain("UID:660610001@yb.example.com\r\n")
		expect(ics).toContain("DTSTAMP:20261210T083000Z\r\n")
		expect(ics).toContain("DTSTART;VALUE=DATE:20000615\r\n")
		expect(ics).toContain("DTEND;VALUE=DATE:20000616\r\n")
		expect(ics).toContain("RRULE:FREQ=YEARLY\r\n")
		expect(ics).toContain("URL:https://yb.example.com/std/660610001\r\n")
		expect(ics).not.toContain("VALARM")
	})

	test("Thai title by default, falling back to the English nickname", () => {
		expect(unfold(build([base]))).toContain("SUMMARY:🎂 ชาย (CPE40)\r\n")
		expect(unfold(build([{ ...base, nickth: null }]))).toContain("SUMMARY:🎂 Chai (CPE40)\r\n")
	})

	test("English title and name order with lang=en", () => {
		const ics = unfold(build([base], "en"))
		expect(ics).toContain("SUMMARY:🎂 Chai (CPE40)\r\n")
		expect(ics).toContain(
			"DESCRIPTION:Somchai Jaidee\\nสมชาย ใจดี\\nhttps://yb.example.com/std/660610001\r\n"
		)
	})

	test("Feb 29 recurs on the last day of February", () => {
		const ics = unfold(build([{ ...base, birthDay: 29, birthMonth: 2 }]))
		expect(ics).toContain("DTSTART;VALUE=DATE:20000229\r\n")
		expect(ics).toContain("DTEND;VALUE=DATE:20000301\r\n")
		expect(ics).toContain("RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1\r\n")
	})

	test("Dec 31 ends on Jan 1 of the next year", () => {
		const ics = unfold(build([{ ...base, birthDay: 31, birthMonth: 12 }]))
		expect(ics).toContain("DTEND;VALUE=DATE:20010101\r\n")
	})

	test("missing or impossible birthdays are skipped", () => {
		const bad: Partial<BirthdayStudent>[] = [
			{ birthDay: null },
			{ birthMonth: null },
			{ birthDay: 0 },
			{ birthMonth: 13 },
			{ birthDay: 31, birthMonth: 4 },
			{ birthDay: 30, birthMonth: 2 },
		]
		const ics = build(bad.map((b, i) => ({ ...base, ...b, stdid: String(i) })))
		expect(ics).not.toContain("BEGIN:VEVENT")
	})

	test("special characters in names are escaped", () => {
		const ics = unfold(build([{ ...base, nickth: "A,B;C" }]))
		expect(ics).toContain("SUMMARY:🎂 A\\,B\\;C (CPE40)\r\n")
	})
})
