export const MAX_FEEDS_PER_USER = 10

export const FEED_EXPIRY_OPTIONS = {
	never: { label: "Never", months: null },
	"6m": { label: "6 months", months: 6 },
	"1y": { label: "1 year", months: 12 },
} as const

export type FeedExpiry = keyof typeof FEED_EXPIRY_OPTIONS

export function feedExpiryDate(expiry: FeedExpiry, from = new Date()): Date | null {
	const { months } = FEED_EXPIRY_OPTIONS[expiry]
	if (months === null) return null
	const date = new Date(from)
	date.setMonth(date.getMonth() + months)
	return date
}

export const isFeedExpired = (expiresAt: Date | null, now = new Date()) => !!expiresAt && expiresAt <= now
