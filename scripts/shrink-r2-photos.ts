// One-off: downscale student photos already in R2 to the same size new uploads get.
// Keeps each object's key and format, so the DB `img` column needs no change.
//   bun scripts/shrink-r2-photos.ts           # dry run, prints what would change
//   bun scripts/shrink-r2-photos.ts --write   # actually overwrites objects
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import sharp from "sharp"
import { MAX_PHOTO_EDGE } from "../src/lib/shrink-image"

const write = process.argv.includes("--write")
const Bucket = "yookbeer"
const S3 = new S3Client({
	region: "auto",
	endpoint: `https://${process.env.R2_ACCOUNTID}.r2.cloudflarestorage.com`,
	credentials: {
		accessKeyId: process.env.R2_ACCESSKEYID || "",
		secretAccessKey: process.env.R2_SECRET || "",
	},
})

let before = 0
let after = 0
let ContinuationToken: string | undefined
do {
	const page = await S3.send(new ListObjectsV2Command({ Bucket, ContinuationToken }))
	for (const { Key } of page.Contents ?? []) {
		const ext = Key?.match(/\.(jpe?g|png|webp)$/i)?.[1].toLowerCase()
		if (!Key || !ext) continue
		const obj = await S3.send(new GetObjectCommand({ Bucket, Key }))
		if (!obj.Body) continue
		const input = Buffer.from(await obj.Body.transformToByteArray())
		const img = sharp(input).rotate().resize(MAX_PHOTO_EDGE, MAX_PHOTO_EDGE, {
			fit: "inside",
			withoutEnlargement: true,
		})
		const output = await (ext === "png"
			? img.png()
			: ext === "webp"
				? img.webp({ quality: 82 })
				: img.jpeg({ quality: 82, mozjpeg: true })
		)
			.toBuffer()
			.catch((err: Error) => {
				// e.g. iPhone HEIC saved with a .jpg name; prebuilt sharp can't decode HEVC
				console.warn(`SKIP ${Key} (${obj.ContentType}): ${err.message.split("\n").pop()}`)
				return null
			})
		if (!output) continue

		before += input.length
		if (output.length >= input.length) {
			after += input.length
			continue
		}
		after += output.length
		console.log(`${Key}: ${(input.length / 1024).toFixed(0)}KB -> ${(output.length / 1024).toFixed(0)}KB`)
		if (write)
			await S3.send(new PutObjectCommand({ Bucket, Key, Body: output, ContentType: obj.ContentType }))
	}
	ContinuationToken = page.NextContinuationToken
} while (ContinuationToken)

console.log(
	`${write ? "Wrote" : "Dry run"}: ${(before / 1048576).toFixed(1)}MB -> ${(after / 1048576).toFixed(1)}MB`
)
