// Generates build/icon.png (512x512) — a branded coin mark, no external deps.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const S = 512
const __dirname = dirname(fileURLToPath(import.meta.url))

function lerp(a, b, t) {
  return a + (b - a) * t
}

// Accent gradient (violet -> indigo) with a lighter coin ring.
const A = [139, 92, 246]
const B = [79, 70, 229]
const RING = [237, 233, 254]

const px = Buffer.alloc(S * S * 4)
const cx = S / 2
const cy = S / 2
const rOuter = 190
const rInner = 150
const rDot = 60

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const t = (x + y) / (2 * S)
    let r = Math.round(lerp(A[0], B[0], t))
    let g = Math.round(lerp(A[1], B[1], t))
    let b = Math.round(lerp(A[2], B[2], t))
    let a = 255

    const dx = x - cx
    const dy = y - cy
    const dist = Math.sqrt(dx * dx + dy * dy)

    // Rounded-square background mask
    const corner = 96
    const inCorner =
      Math.abs(dx) > S / 2 - corner &&
      Math.abs(dy) > S / 2 - corner &&
      Math.hypot(Math.abs(dx) - (S / 2 - corner), Math.abs(dy) - (S / 2 - corner)) > corner
    if (inCorner) a = 0

    // Coin ring
    if (dist < rOuter && dist > rInner) {
      r = RING[0]
      g = RING[1]
      b = RING[2]
    }
    // Center dot
    if (dist < rDot) {
      r = RING[0]
      g = RING[1]
      b = RING[2]
    }

    const i = (y * S + x) * 4
    px[i] = r
    px[i + 1] = g
    px[i + 2] = b
    px[i + 3] = a
  }
}

// Encode PNG (truecolor + alpha)
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type, 'ascii')
  const body = Buffer.concat([typeBuf, data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body) >>> 0)
  return Buffer.concat([len, body, crc])
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return c ^ 0xffffffff
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(S, 0)
ihdr.writeUInt32BE(S, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // color type RGBA
ihdr[10] = 0
ihdr[11] = 0
ihdr[12] = 0

// Add filter byte (0) per scanline
const raw = Buffer.alloc(S * S * 4 + S)
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0
  px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
])

const out = resolve(__dirname, '..', 'build', 'icon.png')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, png)
console.log(`Wrote ${out} (${png.length} bytes, ${S}x${S})`)
