"use server"

import { and, eq, ne, sql } from "drizzle-orm"
import { auth } from "@/auth"
import { db } from "@/db"
import { invite, users } from "@/db/schema"
import { InviteStatus } from "@/lib/const"
import { actionLog, LogAction } from "@/lib/log"
import { Roles } from "@/lib/rba"

import { RedeemInviteCodeStatus } from "./types"

export const redeemInviteCode = async (code: string) => {
	const session = await auth()

	if (!session?.user.id)
		return {
			status: RedeemInviteCodeStatus.UNAUTHORIZED,
			code: code,
		}

	const userId = session.user.id

	const [uRes] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1)

	if (uRes && uRes.role !== Roles.UNAUTHORIZED) {
		return {
			status: RedeemInviteCodeStatus.UNNECESSARY,
			code: code,
		}
	}

	// claim and promote in one transaction; the status guard makes the claim atomic,
	// so two concurrent redeems of one code can't both succeed
	const claimed = await db.transaction(async (tx) => {
		const [row] = await tx
			.update(invite)
			.set({ status: InviteStatus.CLAIMED, usedBy: userId, claimDate: sql`NOW()` })
			.where(and(eq(invite.code, code), ne(invite.status, InviteStatus.CLAIMED)))
			.returning({ id: invite.id })
		if (!row) return false
		await tx.update(users).set({ role: Roles.USER }).where(eq(users.id, userId))
		return true
	})

	if (!claimed) {
		const [exists] = await db.select({ id: invite.id }).from(invite).where(eq(invite.code, code)).limit(1)
		const used = !!exists

		void actionLog({
			action: LogAction.CLAIM_INVITE_FAILED,
			actor: userId,
			details: JSON.stringify({
				code: code,
				valid: false,
				status: used ? "invite code already used" : "invalid invite code",
				usedBy: userId,
				claimedDate: new Date(),
			}),
		})

		return {
			status: used ? RedeemInviteCodeStatus.USED : RedeemInviteCodeStatus.INVALID,
			code: code,
		}
	}

	void actionLog({
		action: LogAction.CLAIM_INVITE,
		actor: userId,
		details: JSON.stringify({
			code: code,
			valid: true,
			status: "success",
			usedBy: userId,
			claimedDate: new Date(),
		}),
	})

	return {
		status: RedeemInviteCodeStatus.OK,
		code: code,
	}
}
