// Run with: bun src/lib/shrink-image.check.ts
import assert from "node:assert"
import { fitWithin } from "./shrink-image"

assert.deepStrictEqual(fitWithin(4000, 3000), { width: 1000, height: 750 })
assert.deepStrictEqual(fitWithin(3024, 4032), { width: 750, height: 1000 })
assert.deepStrictEqual(fitWithin(800, 600), { width: 800, height: 600 }, "never upscales")
assert.deepStrictEqual(fitWithin(1000, 1000), { width: 1000, height: 1000 })
console.log("shrink-image ok")
