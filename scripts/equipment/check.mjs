// Check decoded output, independently of the compositor. Rows and regions
// use the plate/axle annotations in the review manifest (2 pixels per unit).
import sharp from 'sharp'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const [dir] = process.argv.slice(2)
const ids = dir ? JSON.parse(readFileSync(join(dir, 'ids.json'))) : []
const catalog = JSON.parse(readFileSync('src/data/exercise-media.json'))
const inspect = ids.length > 0
const review = 'design/review/equipment.json'
const entries = inspect
  ? ids.map((n) => JSON.parse(readFileSync(join(dir, n + '.json'))))
  : JSON.parse(readFileSync(review))
const failures = []
const summary = []
let total = 0
const sheet = []
for (const [index, entry] of entries.entries()) {
  const { name, fixed, translations, arms, stacks, cable } = entry
  const path = inspect ? join(dir, ids[index] + '.png') : join('public', catalog[name].atlas)
  const raw = await sharp(path).removeAlpha().raw().toBuffer()
  assert.equal(raw.length, 720 * 1440 * 3)
  const hash = createHash('sha256').update(raw).digest('hex')
  if (inspect) entry.rgbSha256 = hash
  else {
    assert.equal(catalog[name].artwork, 'imagegen-equipment-v2', name)
    assert.equal(entry.rgbSha256, hash, name + ' changed since review')
  }
  const delta = Buffer.alloc(720 * 720 * 3)
  for (let y = 0; y < 720; y++)
    for (let x = 0; x < 2160; x++) {
      const n = y * 4320 + x
      delta[y * 2160 + x] = Math.abs(raw[n] - raw[n + 2160])
    }
  const equal = ([l, t, r, b], dx = 0, dy = 0) => {
    let bad = 0,
      ink = 0
    for (let y = t * 2; y < b * 2; y++)
      for (let x = l * 2; x < r * 2; x++) {
        const n = y * 4320 + x * 3,
          k = n + 2160 + dy * 8640 + dx * 6
        if (raw[n] < 225) ink++
        if (raw[n] !== raw[k] || raw[n + 1] !== raw[k + 1] || raw[n + 2] !== raw[k + 2]) bad++
      }
    const all = (b - t) * (r - l) * 4
    if (bad || !ink) failures.push([name, l, t, r, b, bad, all, ink])
    total += all
    return all
  }
  let stationary = fixed.reduce((s, p) => s + equal(p), 0)
  const moving = translations.reduce((s, { box, dx, dy }) => s + equal(box, dx, dy), 0)
  assert(stationary + moving > 0, name)
  for (const { start, end, pivot } of arms) {
    const [x, y] = pivot.map((v) => Math.round(v * 2) / 2)
    stationary += equal([x - 3, y - 3, x + 3, y + 3])
    const dist = (p) => Math.hypot(...p.map((v, i) => v - pivot[i]))
    assert(Math.abs(dist(start) - dist(end)) < 1e-6, name)
  }
  // Verify the motion on the pixels as well. The top 12 units must occupy
  // previously light guide space with the same dark plates as at rest.
  for (const { x, right, top, lift, raisedFrame } of stacks) {
    let overlap = 0,
      area = 0
    for (let y = 2 * (top - lift); y < 2 * (top - lift + 12); y++) {
      for (let col = 2 * x + 2; col < 2 * right - 2; col++) {
        const row = y * 4320 + col * 3
        const raised = raw[row + raisedFrame * 2160]
        const idle = row + (1 - raisedFrame) * 2160
        if (raw[idle] > 100 && raised < 95 && Math.abs(raw[idle + 8640 * lift] - raised) <= 1) overlap++
        area++
      }
    }
    assert(overlap > area / 2, name + ' stack travel')
  }
  if (cable) {
    const dist = ([x, y]) => Math.hypot(x - cable.anchor[0], y - cable.anchor[1])
    for (const { lift } of stacks)
      assert(Math.abs((dist(cable.end) - dist(cable.start)) / cable.ratio - lift) <= 0.5, name)
  }
  const changed = delta.reduce(
    (sum, v, j) => sum + (j % 3 === 0 && (v || delta[j + 1] || delta[j + 2]) ? 1 : 0),
    0,
  )
  assert(changed > 300, name)
  summary.push([name, changed, stationary, moving, arms.length, stacks.map((s) => s.lift * 2).join('/')])
  if (!inspect) continue
  const left = (index % 5) * 300,
    top = Math.floor(index / 5) * 330
  sheet.push({
    left,
    top,
    input: Buffer.from(
      `<svg width="300" height="30"><text x="6" y="21" fill="white" font-family="sans-serif" font-size="13">${name}</text></svg>`,
    ),
  })
  sheet.push({
    left,
    top: top + 30,
    input: await sharp(delta, { raw: { width: 720, height: 720, channels: 3 } })
      .resize(299, 299)
      .png()
      .toBuffer(),
  })
}
if (inspect) {
  writeFileSync(join(dir, 'report.json'), JSON.stringify(entries, null, 2))
  await sharp({
    create: { width: 1500, height: Math.ceil(entries.length / 5) * 330, channels: 3, background: '#121214' },
  })
    .composite(sheet)
    .jpeg({ quality: 94, chromaSubsampling: '4:4:4' })
    .toFile(join(dir, 'difference.jpg'))
  writeFileSync(
    join(dir, 'checks.csv'),
    [
      'exercise,changed pixels,static region pixels,translated region pixels,arms,plate travel px',
      ...summary.map((row) => row.join(',')),
    ].join('\n') + '\n',
  )
} else {
  assert.equal(entries.length, 98)
  assert.equal(new Set(entries.map((e) => e.name)).size, 98)
}
if (failures.length) {
  console.error(failures.map((a) => a.join(' ')).join('\n'))
  process.exitCode = 1
} else console.log('Verified', entries.length, 'pairs and', total, 'sampled pixels')
