import { NextResponse } from "next/server"
import NextAuth from "next-auth"
import { authConfig } from "@/auth.config"

const { auth } = NextAuth(authConfig)

export default auth((req) => {
	if (!req.auth) {
		const callbackUrl = encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)
		return NextResponse.redirect(new URL(`/login?callbackUrl=${callbackUrl}`, req.url))
	}
})

export const config = {
	matcher: [
		"/",
		"/gen/:path*",
		"/std/:path*",
		"/not-attending",
		"/admin/:path*",
		"/birthdays",
		"/noaccess",
		"/invite/:path*",
	],
}
