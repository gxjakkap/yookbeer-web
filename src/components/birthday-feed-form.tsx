"use client"

import { Check, Copy } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"
import { createCalendarFeed } from "@/app/(authorized)/birthdays/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { AVAILABLE } from "@/config/available-yearbook"
import { useToast } from "@/hooks/use-toast"
import type { FeedLang } from "@/lib/birthday-ics"
import { FEED_EXPIRY_OPTIONS, type FeedExpiry } from "@/lib/calendar-feed"

const ALL_GENS = AVAILABLE.map((a) => a.gen)

function feedUrl(token: string, gens: number[], lang: FeedLang) {
	const url = new URL(`/api/birthdays/${token}.ics`, window.location.origin)
	url.searchParams.set("gens", [...gens].sort().join(","))
	url.searchParams.set("lang", lang)
	// Keep the comma readable; it's valid unencoded in a query string.
	return url.toString().replace(/%2C/g, ",")
}

export function BirthdayFeedForm({ atLimit }: { atLimit: boolean }) {
	const [name, setName] = React.useState("")
	const [gens, setGens] = React.useState<number[]>(ALL_GENS)
	const [lang, setLang] = React.useState<FeedLang>("th")
	const [expiry, setExpiry] = React.useState<FeedExpiry>("never")
	const [createdUrl, setCreatedUrl] = React.useState<string | null>(null)
	const [copied, setCopied] = React.useState(false)
	const [isPending, startTransition] = React.useTransition()
	const { toast } = useToast()
	const router = useRouter()

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault()
		if (!name.trim() || !gens.length) return
		startTransition(async () => {
			const [res, err] = await createCalendarFeed({ name, expiry })
			if (err) {
				toast({ title: "Couldn't create feed", description: err.message, variant: "destructive" })
				return
			}
			setCreatedUrl(feedUrl(res.token, gens, lang))
			setCopied(false)
			setName("")
			router.refresh()
		})
	}

	const copy = async () => {
		if (!createdUrl) return
		try {
			await navigator.clipboard.writeText(createdUrl)
			setCopied(true)
		} catch {
			toast({ title: "Couldn't copy, select the link and copy it manually", variant: "destructive" })
		}
	}

	return (
		<>
			<form onSubmit={handleSubmit} className="flex max-w-md flex-col gap-y-5">
				<div className="flex flex-col gap-y-2">
					<Label htmlFor="feed-name">Name</Label>
					<Input
						id="feed-name"
						value={name}
						maxLength={50}
						placeholder="e.g. My phone"
						onChange={(e) => setName(e.target.value)}
					/>
					<p className="text-xs text-muted-foreground">Only you and admins see this name.</p>
				</div>

				<fieldset className="flex flex-col gap-y-2">
					<legend className="mb-2 text-sm font-medium">Generations</legend>
					{AVAILABLE.map((a) => (
						<div key={a.gen} className="flex items-center gap-x-2">
							<Checkbox
								id={`gen-${a.gen}`}
								checked={gens.includes(a.gen)}
								onCheckedChange={(checked) =>
									setGens(checked ? [...gens, a.gen] : gens.filter((g) => g !== a.gen))
								}
							/>
							<Label htmlFor={`gen-${a.gen}`} className="font-normal">
								{a.label}
							</Label>
						</div>
					))}
				</fieldset>

				<fieldset className="flex flex-col gap-y-2">
					<legend className="mb-2 text-sm font-medium">Nickname language</legend>
					<RadioGroup value={lang} onValueChange={(v) => setLang(v as FeedLang)}>
						<div className="flex items-center gap-x-2">
							<RadioGroupItem value="th" id="lang-th" />
							<Label htmlFor="lang-th" className="font-normal">
								Thai (English if missing)
							</Label>
						</div>
						<div className="flex items-center gap-x-2">
							<RadioGroupItem value="en" id="lang-en" />
							<Label htmlFor="lang-en" className="font-normal">
								English
							</Label>
						</div>
					</RadioGroup>
				</fieldset>

				<fieldset className="flex flex-col gap-y-2">
					<legend className="mb-2 text-sm font-medium">Link expires</legend>
					<RadioGroup value={expiry} onValueChange={(v) => setExpiry(v as FeedExpiry)}>
						{(Object.keys(FEED_EXPIRY_OPTIONS) as FeedExpiry[]).map((key) => (
							<div key={key} className="flex items-center gap-x-2">
								<RadioGroupItem value={key} id={`exp-${key}`} />
								<Label htmlFor={`exp-${key}`} className="font-normal">
									{FEED_EXPIRY_OPTIONS[key].label}
								</Label>
							</div>
						))}
					</RadioGroup>
				</fieldset>

				<div className="flex flex-col gap-y-2">
					<Button type="submit" disabled={isPending || atLimit || !name.trim() || !gens.length}>
						{isPending ? "Creating..." : "Create feed link"}
					</Button>
					{atLimit && (
						<p className="text-sm text-muted-foreground">
							You've reached the feed limit. Delete one to create another.
						</p>
					)}
				</div>
			</form>

			<Dialog open={!!createdUrl} onOpenChange={(open) => !open && setCreatedUrl(null)}>
				<DialogContent className="sm:max-w-lg">
					<DialogHeader>
						<DialogTitle>Your feed link</DialogTitle>
						<DialogDescription>
							Copy it now. It won't be shown again, so if you lose it, create a new feed. Anyone
							with this link can see the birthdays in it.
						</DialogDescription>
					</DialogHeader>
					<div className="flex items-center gap-x-2">
						<Input readOnly value={createdUrl ?? ""} onFocus={(e) => e.currentTarget.select()} />
						<Button
							type="button"
							variant="outline"
							size="icon"
							onClick={copy}
							aria-label="Copy link"
						>
							{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
						</Button>
					</div>
					<p className="text-sm text-muted-foreground">
						Google Calendar: Other calendars → + → From URL, then paste the link. Apple Calendar
						and Outlook can open it directly with the button below.
					</p>
					<DialogFooter>
						<Button asChild variant="outline">
							<a href={createdUrl?.replace(/^https?:\/\//, "webcal://") ?? "#"}>
								Add to calendar
							</a>
						</Button>
						<Button type="button" onClick={() => setCreatedUrl(null)}>
							Done
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	)
}
