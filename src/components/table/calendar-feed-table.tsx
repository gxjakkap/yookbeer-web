"use client"

import { format } from "date-fns"
import { Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"
import { deleteCalendarFeed } from "@/app/(authorized)/birthdays/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"
import { isFeedExpired } from "@/lib/calendar-feed"

export interface CalendarFeedRow {
	id: number
	name: string
	createdAt: Date
	expiresAt: Date | null
	lastUsedAt: Date | null
	owner?: string
}

function DeleteButton({ feed }: { feed: CalendarFeedRow }) {
	const [open, setOpen] = React.useState(false)
	const [isPending, startTransition] = React.useTransition()
	const { toast } = useToast()
	const router = useRouter()

	const confirm = () =>
		startTransition(async () => {
			const [, err] = await deleteCalendarFeed({ id: feed.id })
			if (err) {
				toast({ title: "Couldn't delete feed", description: err.message, variant: "destructive" })
				return
			}
			toast({ title: "Feed deleted" })
			setOpen(false)
			router.refresh()
		})

	return (
		<>
			<Button
				variant="ghost"
				size="icon"
				onClick={() => setOpen(true)}
				className="h-8 w-8 p-0 text-destructive-text hover:bg-destructive/10 hover:text-destructive-text"
				disabled={isPending}
				aria-label={`Delete feed ${feed.name}`}
			>
				<Trash2 className="h-4 w-4" />
			</Button>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Delete feed "{feed.name}"?</DialogTitle>
						<DialogDescription>
							Calendars subscribed to this link stop updating. This can't be undone.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
							Cancel
						</Button>
						<Button variant="destructive" onClick={confirm} disabled={isPending}>
							{isPending ? "Deleting..." : "Delete"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	)
}

export function CalendarFeedTable({
	data,
	showOwner = false,
}: {
	data: CalendarFeedRow[]
	showOwner?: boolean
}) {
	const now = new Date()
	return (
		<div className="rounded-md border">
			<Table>
				<TableHeader className="bg-muted">
					<TableRow>
						{showOwner && <TableHead>Owner</TableHead>}
						<TableHead>Name</TableHead>
						<TableHead>Created</TableHead>
						<TableHead>Expires</TableHead>
						<TableHead>Last used</TableHead>
						<TableHead className="w-12" />
					</TableRow>
				</TableHeader>
				<TableBody>
					{data.length ? (
						data.map((feed) => (
							<TableRow key={feed.id}>
								{showOwner && <TableCell>{feed.owner}</TableCell>}
								<TableCell className="font-medium">{feed.name}</TableCell>
								<TableCell>{format(feed.createdAt, "PPP")}</TableCell>
								<TableCell>
									{isFeedExpired(feed.expiresAt, now) ? (
										<Badge variant="destructive">Expired</Badge>
									) : feed.expiresAt ? (
										format(feed.expiresAt, "PPP")
									) : (
										"Never"
									)}
								</TableCell>
								<TableCell>
									{feed.lastUsedAt ? format(feed.lastUsedAt, "PPp") : "Not yet"}
								</TableCell>
								<TableCell>
									<DeleteButton feed={feed} />
								</TableCell>
							</TableRow>
						))
					) : (
						<TableRow>
							<TableCell colSpan={showOwner ? 6 : 5} className="h-24 text-center">
								No feeds yet.
							</TableCell>
						</TableRow>
					)}
				</TableBody>
			</Table>
		</div>
	)
}
