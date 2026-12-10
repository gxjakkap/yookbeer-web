import { and, eq, gt, isNull, or } from "drizzle-orm"
import { apiKey } from "@/db/schema"

/** WHERE condition matching `key` only if it hasn't expired. */
export const validApiKey = (key: string) =>
	and(eq(apiKey.key, key), or(isNull(apiKey.expiresAt), gt(apiKey.expiresAt, new Date())))
