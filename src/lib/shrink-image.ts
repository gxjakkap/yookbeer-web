// Longest edge we keep. The profile photo shows at most 500x450 CSS px, so this covers 2x screens.
export const MAX_PHOTO_EDGE = 1000

export function fitWithin(width: number, height: number, max = MAX_PHOTO_EDGE) {
	const scale = Math.min(1, max / Math.max(width, height))
	return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

function encode(canvas: HTMLCanvasElement, type: string) {
	return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82))
}

/**
 * Browser-only: downscale a photo to MAX_PHOTO_EDGE and re-encode as WebP
 * (JPEG where the browser can't encode WebP, e.g. Safari). Returns the original
 * file if that is already smaller.
 */
export async function shrinkImage(file: File): Promise<File> {
	// undecodable here (e.g. iPhone HEIC renamed to .jpg, outside Safari): upload as-is, like before
	const bitmap = await createImageBitmap(file).catch(() => null)
	if (!bitmap) return file
	const { width, height } = fitWithin(bitmap.width, bitmap.height)
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height)
	bitmap.close()

	let blob = await encode(canvas, "image/webp")
	// unsupported types silently fall back to PNG, which is the opposite of what we want
	if (blob?.type !== "image/webp") blob = await encode(canvas, "image/jpeg")
	if (!blob || blob.size >= file.size) return file

	const ext = blob.type === "image/webp" ? "webp" : "jpg"
	return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${ext}`, { type: blob.type })
}
