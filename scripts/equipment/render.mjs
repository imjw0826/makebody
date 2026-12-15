// Compose the two animation endpoints in a common 360-unit coordinate system.
// The lossless source artwork is the reviewed atlas set in PR #2.
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const source = 'e44bf41d7c4d80a9c1b9a53396ce4acedb050be4'
const catalog = Object.entries(
  JSON.parse(execFileSync('git', ['show', source + ':src/data/exercise-media.json'])),
)
const [output, ...selection] = process.argv.slice(2)
mkdirSync(output, { recursive: true })
const rect = (x, y, r, b, c = 'white', radius = 0) =>
  `<rect x="${x}" y="${y}" width="${r - x}" height="${b - y}" fill="${c}" rx="${radius}"/>`
const polygon = (points, c = 'white') => `<polygon points="${points}" fill="${c}"/>`
const shape = (p, c) => (Array.isArray(p) ? rect(...p, c) : polygon(p, c))
const circle = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const line = (points, w = 1.7, c = '#252525') =>
  `<polyline points="${points}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
const steel = (pts, w = 10) =>
  line(pts, w + 1.6, '#393939') +
  line(pts, w, '#969696') +
  line(pts, w * 0.52, '#bcbcbc') +
  line(pts, w * 0.1, '#e6e6e6')
const bolt = (x, y, r = 8) =>
  circle(x, y, r + 0.9, '#393939') +
  circle(x, y, r, 'url(#metal)') +
  circle(x, y, r * 0.4, '#444') +
  circle(x - 0.4, y - 0.6, r * 0.3, '#ccc')
const transform = (t, svg) => `<g transform="${t}">${svg}</g>`
const move = (x, y, svg) => transform(`translate(${x} ${y})`, svg)
const rotate = (x, y, a, svg) => transform(`rotate(${a} ${x} ${y})`, svg)
const gradient = (id, a, b, c) =>
  `<linearGradient id="${id}"><stop stop-color="${a}"/><stop offset=".4" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`
const defs =
  '<radialGradient id="bell" cx="32%" cy="28%" r="74%"><stop stop-color="#777"/><stop offset=".55" stop-color="#414141"/><stop offset="1" stop-color="#222"/></radialGradient>' +
  gradient('metal', '#777', '#e5e5e5', '#888') +
  gradient('rubber', '#242424', '#474747', '#202020')
let counter = 0
function clip(region, svg) {
  const id = 'm' + counter++
  return `<clipPath id="${id}">${shape(region)}</clipPath><g clip-path="url(#${id})">${svg}</g>`
}
const tile = (i, p, x = 0, y = 0) => move(x, y, clip(p, `<use xlink:href="#p${i}"/>`))
const full = [0, 0, 360, 360]
const A = (p = full, x, y) => tile(0, p, x, y)
const B = (p = full, x, y) => tile(1, p, x, y)
let audit, recording
function fixed(...regions) {
  if (recording) audit.fixed.push(...regions)
}
function weight(x, y, r, b, dx, dy) {
  if (recording) audit.translations.push({ box: [x, y, r, b], dx, dy })
}
// The selected plates move as a unit, leaving the unselected plates seated.
function stack(x, y, r, b, lift, i, top, plates = 7, pitch = 6) {
  assert(lift > 0 && y - lift > top)
  if (recording) audit.stacks.push({ lift, top: y, x, right: r, raisedFrame: 1 - i })
  const w = r - x
  let s = rect(x, top, r, b, '#fefefe')
  for (const f of [0.25, 0.72]) {
    const at = x + w * f
    s += rect(at - 2, top, at + 2, b, 'url(#metal)') + line([at - 2, top, at - 2, b], 0.6)
  }
  const plate = (t) =>
    rect(x, t, r, t + pitch, '#111', 0.7) +
    rect(x + 0.45, t + 0.55, r - 0.45, t + pitch - 0.35, 'url(#rubber)', 0.45) +
    line([x + 1, t + 1, r - 1, t + 1], 0.4, '#737373')
  const t = y - lift * i
  s +=
    line([x + w * 0.49, top, x + w * 0.49, t], 1.5) +
    rect(x + w * 0.37, t - 4, x + w * 0.63, t + 2, 'url(#rubber)', 1)
  for (let j = 0; j < plates; j++) s += plate(t + j * pitch)
  for (let z = y + plates * pitch; z < b - 0.5; z += pitch) s += plate(z)
  return s + circle(x + w * 0.58, t + (plates - 0.6) * pitch, 1.7, '#ccc')
}
// Solve the perpendicular bisector of the grip positions for the axle.
// The whole crank, including any bends, turns through the same angle.
function crank(i, x0, y0, x1, y1, py, points = [], w = 10, r = 8) {
  const px = (x0 + x1) / 2 + ((y1 - y0) * ((y1 + y0) / 2 - py)) / (x1 - x0)
  const a = Math.atan2(y1 - py, x1 - px) - Math.atan2(y0 - py, x0 - px)
  if (!i) audit.arms.push({ pivot: [px, py], start: [x0, y0], end: [x1, y1] })
  return (
    rotate(px, py, (i * a * 180) / Math.PI, steel([px, py, ...points, x0, y0], w)) +
    bolt(Math.round(px * 2) / 2, py, r)
  )
}

function pivotAudit(i, x, y, x0, y0, degrees) {
  if (i) return
  const a = (degrees * Math.PI) / 180
  const end = [
    x + (x0 - x) * Math.cos(a) - (y0 - y) * Math.sin(a),
    y + (x0 - x) * Math.sin(a) + (y0 - y) * Math.cos(a),
  ]
  audit.arms.push({ pivot: [x, y], start: [x0, y0], end })
}
// In a frontal view part of the lever points into the picture.
function project(i, x, y, x0, y0, x1, y1, w) {
  const a = Math.hypot(x0 - x, y0 - y),
    b = Math.hypot(x1 - x, y1 - y),
    length = Math.max(a, b)
  if (!i)
    audit.arms.push({
      pivot: [x, y, 0],
      start: [x0, y0, Math.sqrt(length ** 2 - a ** 2)],
      end: [x1, y1, Math.sqrt(length ** 2 - b ** 2)],
    })
  return steel(i ? [x, y, x1, y1] : [x, y, x0, y0], w) + bolt(x, y, w * 0.83)
}
// Reusable dumbbell end (sleeve and recessed circular face). The source
// fingers remain visible in the channel between the two collars.
function cap(x, y, w, h, side = 1, angle = 0) {
  const rx = w * 0.36
  const face = x + side * (w * 0.14)
  const ellipse = (cx, rx, ry, c) => `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`
  return rotate(
    x,
    y,
    angle,
    ellipse(x - side * w * 0.15, rx, h * 0.5, 'url(#rubber)') +
      rect(x - w * 0.15, y - h * 0.5, x + w * 0.15, y + h * 0.5, 'url(#rubber)') +
      ellipse(face, rx, h * 0.5, '#232323') +
      ellipse(face, rx - 0.9, h * 0.5 - 0.9, 'url(#rubber)') +
      ellipse(face, rx - 1.5, h * 0.5 - 1.5, '#383838') +
      ellipse(face - side * 0.7, rx * 0.26, h * 0.116, '#565656') +
      ellipse(face, rx * 0.21, h * 0.091, '#292929'),
  )
}
function draw(id, i) {
  recording = !i
  const pose = i ? B : A
  // Preserve the whole first frame outside a moving silhouette.
  const body = (p, x = 0, y = 0) => (i ? A() + B(p, x, y) : A())
  switch (id) {
    case 6: {
      // Chest press. Two linked bell cranks, with the near one in front of the seat.
      fixed([41, 25, 89, 89], [56, 305, 149, 320], [199, 291, 210, 300])
      const frame =
        A() +
        rect(72, 49, 121, 281, 'white') +
        rect(209, 84, 284, 178) +
        polygon('240 173 274 173 274 188 256 187 245 182') +
        rect(75, 277, 109, 299, '#858585') +
        steel([86, 291, 124, 286], 12) +
        rect(121, 53, 137, 222, '#838383') +
        rect(120, 146, 129, 216, '#838383') +
        '<path d="M121 68Q121 54 135 54L157 54L148 191Q149 220 138 217L131 215Z" fill="url(#rubber)"/>' +
        stack(72, 169, 120, 277, 41, i, 49, 9)
      const far =
        steel([213, 297, 298, 291, 305, 296], 10) +
        crank(i, 251, 130, 314, 122, 291, [292, 221, 272, 162], 8, 8)
      const torso = i
        ? B('125 94 147 80 186 72 351 83 351 130 317 128 278 133 220 128 204 142 158 158 137 138')
        : A(
            '89 126 94 116 101 108 109 102 117 98 122 89 134 80 148 78 232 81 253 122 250 140 211 144 208 179 152 174 135 142 106 146 91 139',
          )
      const core = A('154 145 171 138 190 130 204 139 211 159 207 178 154 177')
      const legs = A(
        '139 173 154 170 211 175 239 178 242 181 250 184 260 188 265 191 281 204 284 226 281 276 276 287 276 300 258 300 249 255 244 229 220 227 216 247 213 286 194 287 182 252 179 243 139 221',
      )
      const arm = crank(i, 140, 133, 221, 122, 295, [92, 269, 127, 154], 11, 10)
      return (
        frame +
        far +
        torso +
        core +
        legs +
        steel([152, 309, 206, 299, 217, 297], 13) +
        arm +
        (i
          ? B('218 117 231 105 251 107 254 127 236 130 220 130')
          : A('139 128 151 117 170 122 167 142 146 142 139 139'))
      )
    }
    case 9: {
      fixed([67, 250, 312, 340], [211, 115, 219, 151])
      // Plate-loaded lever. The loading horn and grip share one through-shaft.
      const angle = -32 * i
      pivotAudit(i, 209, 27, 42, 62, -32)
      const frame =
        A() +
        rect(19, 9, 169, 84) +
        rect(166, 8, 340, 83) +
        rect(232, 80, 327, 125) +
        rect(250, 90, 291, 172) +
        rect(274, 117, 307, 141) +
        steel([208, 27, 214, 75, 235, 156], 13) +
        steel([211, 59, 270, 111, 303, 302], 10) +
        steel([214, 73, 170, 73], 8) +
        steel([182, 87, 173, 61], 8)
      const lever = rotate(
        209,
        27,
        angle,
        circle(243, 72, 31, 'url(#rubber)') +
          circle(243, 72, 25, '#212121') +
          circle(294, 91, 31, 'url(#rubber)') +
          circle(294, 91, 26, '#212121') +
          steel([42, 62, 209, 27, 294, 91], 12) +
          bolt(294, 91, 4) +
          line([42, 62, 53, 92], 7) +
          line([70, 57, 84, 92], 6),
      )
      const arms = i
        ? B('104 152 129 153 141 102 174 83 185 119 201 151 192 214 148 214 123 185 104 182')
        : A('44 83 92 77 127 101 177 132 169 170 117 154 42 97')
      return (
        frame +
        (i ? rect(34, 82, 150, 157) : rect(34, 83, 139, 157)) +
        lever +
        arms +
        (i ? line([123, 143, 127, 157], 6) : '') +
        bolt(209, 27, 8)
      )
    }
    case 18: {
      fixed([77, 122, 285, 309])
      const frame =
        A() +
        rect(43, 5, 157, 87) +
        rect(218, 5, 301, 85) +
        steel([88, 113, 77, 86], 12) +
        steel([274, 105, 277, 87], 10)
      const arms = i
        ? B('100 33 161 34 164 111 128 103 113 97 103 97 100 85 106 72 104 55', 1, 0) +
          B('216 68 225 53 214 47 215 28 245 29 246 61 250 82 243 99 216 102')
        : A('88 11 147 12 159 98 127 95 102 62 95 39 87 38') + A('229 11 247 13 253 24 241 99 218 99 222 70')
      return (
        frame +
        arms +
        crank(i, 91, 33, 131, 57, 86, [], 9) +
        crank(i, 243, 33, 224, 54, 87, [], 9) +
        (i ? B([130, 39, 165, 60]) + B([214, 45, 245, 62]) : A([85, 13, 122, 39]) + A([227, 13, 248, 39]))
      )
    }
    case 23: {
      fixed([75, 152, 302, 325])
      const base =
        A() +
        rect(65, 7, 184, 58) +
        rect(222, 6, 289, 69) +
        rect(114, 44, 183, 87) +
        rect(228, 49, 265, 90) +
        rect(81, 58, 107, 92, 'url(#metal)') +
        rect(265, 69, 289, 97, 'url(#metal)')
      const arms = i
        ? B('111 12 139 12 169 114 146 112 129 91 111 86') + B('217 105 230 11 258 11 254 76 245 95 220 109')
        : A('115 89 130 56 148 53 158 39 186 43 169 114 143 101') + A('225 96 226 39 245 39 250 62 263 87')
      // The extension handles rise on the same axle as the elbow bolster.
      return (
        base +
        arms +
        crank(i, 167, 60, 130, 27, 103, [], 7) +
        crank(i, 231, 60, 248, 47, 106, [], 7) +
        (i ? B([103, 10, 148, 42]) + B([228, 12, 263, 50]) : A([153, 44, 183, 73]) + A([226, 44, 249, 67]))
      )
    }
    case 38: {
      fixed([104, 227, 311, 328], [294, 35, 320, 136])
      return (
        body('20 10 201 12 211 64 214 83 212 116 207 176 183 171 110 171 67 149 21 123') +
        (i ? polygon('193 29 218 31 211 64 210 79 203 77 194 51') + A([217, 18, 242, 61]) : '') +
        stack(249, 161, 290, 281, 32, i, 62, 9) +
        A('202 109 226 94 232 126 212 168 201 168') +
        rect(208, 112, 216, 168, '#959595') +
        bolt(211, 107, 8) +
        crank(i, 49, 111, 52, 109.5, 181, [], 8, 7) +
        bolt(i ? 52 : 49, i ? 109.5 : 111, 6)
      )
    }
    case 50: {
      fixed([46, 255, 301, 339])
      const base =
        A() +
        rect(151, 70, 284, 140) +
        polygon('176 118 306 111 312 245 282 242 263 213 221 231 198 192 195 126') +
        steel([198, 239, 198, 276, 275, 291, 298, 247], 12) +
        bolt(298, 247) +
        steel([230, 240, 253, 283], 12) +
        steel([195, 276, 230, 240], 11) +
        bolt(230, 240)
      const arms = i
        ? B('34 99 128 67 140 96 199 98 197 150 150 156 135 141 114 153 105 179 66 181 35 148')
        : A('114 80 195 77 273 86 266 137 211 136 141 126')
      return (
        base +
        crank(i, 186, 145, 137, 167, 239, [194, 193], 13) +
        crank(i, 243, 146, 175, 163, 247, [280, 195], 14) +
        arms +
        line(i ? [137, 166, 137, 151] : [186, 145, 190, 133], 6) +
        line(i ? [175, 163, 176, 148] : [243, 146, 246, 134], 8) +
        bolt(i ? 175 : 243, i ? 163 : 146, 6)
      )
    }
    case 57: {
      fixed([66, 226, 222, 298], [70, 23, 117, 52])
      const base =
        A() +
        rect(141, 9, 330, 58) +
        rect(139, 65, 172, 171) +
        rect(241, 65, 305, 171) +
        rect(166, 65, 179, 145) +
        rect(232, 65, 251, 146) +
        steel([163, 81, 233, 81, 235, 73], 10) +
        A([181, 59, 232, 173]) +
        steel([135, 64, 135, 183], 10) +
        stack(89, 180, 130, 258, 39, i, 66, 6)
      const arms = i
        ? B('149 12 189 11 184 108 200 127 174 161 153 109 160 73 164 40') +
          B('219 134 235 103 240 55 243 12 283 12 271 40 265 83 269 98 239 153 228 159')
        : A('126 96 148 96 158 106 175 123 195 129 173 160 151 168 120 168') +
          A('218 133 264 102 259 98 280 95 293 169 249 171')
      return (
        base +
        arms +
        (i ? B('166 116 180 116 195 131 210 133 231 115 254 123 237 172 169 169') : A([166, 113, 250, 160])) +
        steel([163.5, 81, 181, 81], 8) +
        crank(i, 120, 106, 146, 34, 81, [], 8, 6) +
        crank(i, 291, 106, 287, 34, 73, [], 8, 6) +
        (i ? B([139, 16, 193, 38]) + B([238, 16, 297, 39]) : A([114, 99, 165, 116]) + A([248, 99, 298, 116]))
      )
    }
    case 42: {
      // Horizontal fly levers turn about vertical pins, shortened in front projection.
      fixed([105, 16, 155, 78], [105, 187, 202, 271])
      return (
        A() +
        rect(28, 81, 104, 164) +
        rect(216, 80, 330, 163) +
        rect(221, 135, 260, 170) +
        rect(105, 72, 142, 148, '#959595') +
        line([119, 72, 119, 148], 3, '#ddd') +
        (i
          ? B('117 99 149 91 197 91 235 94 233 164 119 164', 11, 0)
          : A('35 82 151 95 208 95 324 78 325 154 237 154 211 128 142 129 115 144 35 146')) +
        steel([220, 204, 221, 176, 243, 157], 7) +
        A('201 177 214 179 222 199 216 208 195 205') +
        project(i, 109, 158, 53, 149, 178, 152, 7) +
        project(i, 243, 158, 308, 149, 204, 152, 7) +
        bolt(109, 158, 6) +
        bolt(243, 158, 6)
      )
    }
    case 22:
    case 41:
    case 45:
    case 46:
    case 48:
    case 58:
    case 59:
    case 65:
    case 67:
    case 71:
    case 78:
    case 97:
    case 118: {
      // A cable terminates at the swivel, before the rope or bar. Measure payout
      // there, not at the hands. The second pulley of the crossover is mirrored.
      const [region, anchor, start, end, ratio, pack, stationary] = cables[id]
      const distance = ([x, y]) => Math.hypot(x - anchor[0], y - anchor[1])
      const lift = Math.round((distance(end) - distance(start)) / ratio)
      if (!i) audit.cable = { anchor, start, end, ratio }
      fixed(...stationary)
      const [x, y, r, b, top, n, pitch] = pack
      let svg = body(region) + stack(x, y, r, b, lift, i, top, n, pitch)
      if (id === 41) svg += stack(307, 201, 322, 273, lift, i, 71, 6, 5)
      if (id === 45) {
        svg += A([110, 40, 134, 66])
        if (i)
          svg +=
            rect(110, 66, 137, 148) +
            line([117, 66, 117, 148], 2, '#777') +
            line([128, 66, 128, 148], 2, '#777') +
            line([119, 173, 143, 155, 234, 156, 265, 172], 5, '#313131') +
            B([137, 150, 154, 171]) +
            B([237, 151, 254, 171])
        svg += A('126 269 128 256 140 248 147 245 147 284 124 284')
        svg += line([191, 35, 192 + i * 2, 66 + i * 80], 1.4)
      }
      if (id === 67 && i) svg += line([188, 256, 198, 279], 1.4)
      if (id === 59 && i) svg += line([163, 69, 255, 74], 1.4)
      if (id === 97 && i) svg += line([213, 233, 248, 247], 1.5) + A([195, 269, 240, 306])
      // Keep the mounting feet and upper sheaves outside the changing cable.
      if (id === 22) svg += A([165, 302, 278, 348])
      if (id === 41) svg += A([22, 281, 66, 309]) + A([295, 279, 332, 313])
      if (id === 48) svg += A([187, 275, 303, 352])
      if (id === 59) svg += A([195, 302, 336, 348])
      if (id === 71) svg += A([185, 291, 312, 349])
      if (id === 97) svg += A([198, 280, 302, 317])
      return svg
    }
    case 34: {
      fixed([33, 16, 179, 64], [199, 246, 262, 311])
      const frame =
        A() +
        B('32 217 108 225 124 266 175 275 175 358 20 358', 0, -12) +
        rect(49, 305, 133, 356) +
        rect(95, 247, 167, 281) +
        steel([126, 283, 126, 242], 13) +
        steel([41, 316, 118, 283, 190, 307], 9) +
        steel([44, 242, 44, 312], 15)
      const legs = i
        ? B('95 135 119 124 135 130 153 125 174 109 188 121 234 154 213 224 186 265 118 251 84 217', 0, -13)
        : A('43 342 52 238 93 215 149 168 167 149 202 208 161 297 134 352')
      const roll = A('44 245 57 239 146 261 159 270 159 295 148 297 54 270 42 261')
      return (
        frame +
        stack(123, 123, 155, 186, 43, i, 66, 7, 5) +
        legs +
        crank(i, 55, 255, 91, 108, 184, [], 11, 12) +
        move(i * 36, i * -147, roll)
      )
    }
    case 35: {
      fixed([47, 309, 297, 346], [305, 218, 319, 250])
      // The rail carriage translates while the toes stay at the footplate.
      const base =
        A() + polygon('98 6 279 6 292 208 279 266 227 226 182 207 109 145') + rect(161, 202, 191, 210)
      const rider = A('103 12 201 8 199 163 180 191 189 213 130 211 112 165')
      const ankle = B('175 144 257 165 305 200 313 213 302 270 279 280 224 238 191 208 170 183', -4, 0)
      return i ? base + move(-9, -7, rider) + ankle + A('307 211 325 208 299 300 278 290') : A()
    }
    case 51: {
      fixed([224, 101, 262, 172], [95, 315, 273, 344])
      return (
        B() +
        A([72, 10, 279, 54]) +
        A([88, 49, 268, 183]) +
        (i
          ? B(
              '98 25 134 21 148 4 186 4 201 21 232 24 238 81 206 97 204 131 204 181 213 226 129 258 102 246 110 117 93 103',
            )
          : A('105 93 194 111 219 208 217 289 195 311 102 312 102 253')) +
        stack(221, 210, 246, 293, 32, 1 - i, 170, 8, 5)
      )
    }
    case 61: {
      fixed([138, 20, 220, 40], [116, 242, 237, 325])
      const frame =
        A() +
        rect(65, 63, 114, 178) +
        rect(84, 45, 134, 67) +
        rect(112, 115, 151, 181) +
        rect(114, 35, 137, 47) +
        steel([128, 165, 128, 196], 8) +
        steel([128, 161, 132, 64, 151, 53], 8) +
        line([149, 64, 149, 191], 2) +
        line([160, 64, 160, 190], 2) +
        stack(134, 193, 168, 222, 22, i, 162, 4, 4)
      const arms = i
        ? B('39 114 139 122 157 132 194 124 325 119 324 169 220 168 193 184 155 170 37 173')
        : A('81 112 107 114 139 118 165 119 183 148 145 165 81 174')
      return (
        frame +
        project(i, 158, 54, 96, 54, 80, 48, 8) +
        project(i, 209, 54, 218, 54, 291, 59, 8) +
        steel(i ? [80, 48, 59, 127] : [96, 54, 92, 127], 7) +
        steel(i ? [291, 59, 304, 127] : [218, 54, 227, 129], 7) +
        arms +
        (i ? '' : A([175, 61, 255, 188])) +
        bolt(158, 54, 6) +
        bolt(209, 54, 6)
      )
    }
    case 83: {
      fixed([55, 292, 302, 327], [303, 178, 319, 255])
      const frame =
        A() +
        rect(153, 53, 349, 148) +
        rect(181, 122, 264, 173) +
        polygon('161 168 247 130 171 246 154 224') +
        steel([315, 63, 315, 254], 12) +
        rect(247, 122, 278, 171) +
        steel([257, 181, 286, 139], 9) +
        steel([139, 232, 275, 32], 8) +
        steel([184, 255, 324, 33], 12)
      const legs = i
        ? B('96 157 121 144 185 144 222 155 212 196 178 211 159 255 117 231', -3, 0)
        : A('111 217 168 144 184 114 224 129 213 163 169 246 147 245')
      const sled = A(
        '166 65 217 54 233 73 260 78 276 68 318 65 319 102 348 105 348 117 318 115 305 146 275 145 258 135 236 142 209 151 199 138 185 154 177 143 190 119 171 96',
      )
      weight(277, 88, 310, 134, -29, 45)
      return (
        frame +
        legs +
        move(-29 * i, 45 * i, sled) +
        (i ? B('114 161 172 155 181 176 206 189 202 201 183 205 149 238 126 205', -3, 0) : '')
      )
    }
    case 84: {
      fixed([120, 16, 212, 48], [215, 278, 314, 339])
      const frame =
        A() +
        B('109 249 191 249 208 272 204 327 116 357', 0, -7) +
        rect(184, 232, 204, 259) +
        steel([189, 234, 189, 278], 12) +
        rect(179, 227, 216, 241, '#444', 2) +
        rect(115, 311, 196, 349) +
        stack(146, 128, 201, 220, 48, i, 55, 7)
      const legs = i
        ? B('17 179 91 195 126 190 157 183 176 183 239 178 253 228 149 253 50 259 20 242', 0, -7)
        : A('117 349 129 274 142 226 146 199 173 185 209 171 246 189 251 216 194 251 196 353')
      const roller = A('132 270 193 283 200 311 183 316 127 302')
      return (
        frame +
        legs +
        crank(i, 189, 299, 105, 215, 215, [], 12, 10) +
        move(i * -84, i * -84, roller) +
        bolt(i ? 105 : 189, i ? 215 : 299, 7)
      )
    }
    case 85: {
      fixed([28, 268, 327, 343], [310, 86, 326, 242])
      const base = A() + polygon('33 9 310 9 193 227 132 265 47 225')
      const carriage = A('151 10 288 11 280 65 231 169 207 170 187 153 153 118')
      const legs = i
        ? B('45 139 116 139 180 178 202 217 167 237 122 263 106 250 79 244 50 223')
        : A('69 235 134 138 185 110 213 137 193 183 129 266')
      return (
        base +
        move(-34 * i, 57 * i, carriage) +
        legs +
        steel([200, 237, 315, 33], 7) +
        A('194 254 318 19 336 6 255 183 190 268') +
        A('26 227 127 249 170 290 145 312 27 269')
      )
    }
    case 93: {
      fixed([148, 23, 227, 92], [230, 264, 305, 330])
      const arm = i ? B('11 177 104 179 141 191 233 203 229 236 192 350 109 350 12 330', 6, 0) : ''
      return (
        A() +
        stack(167, 134, 216, 217, 36, i, 60, 5, 5) +
        A('157 164 177 151 191 147 195 162 224 146 243 183 233 242 163 222') +
        arm +
        circle(124, 204, 40, 'url(#metal)') +
        crank(i, 66, 230, 130, 267, 204, [], 11) +
        circle(124, 204, 34, 'url(#metal)') +
        bolt(124, 204, 20) +
        (i ? B('132 197 167 192 178 211 156 248 137 244', 6, 0) : A('94 222 139 212 153 218 127 239 97 240'))
      )
    }
    case 106: {
      fixed([261, 224, 295, 261], [57, 317, 167, 338])
      pivotAudit(i, 253, 226, 89, 245, 16)
      const lever = A('27 156 85 153 104 191 131 192 135 230 87 263 29 244')
      const base =
        A() +
        rect(27, 108, 147, 253) +
        rotate(253, 226, i * 16, steel([253, 226, 89, 245], 12) + lever) +
        bolt(253, 226, 7)
      const legs = i
        ? B('138 108 211 102 267 101 295 129 253 211 218 221 210 302 143 311 148 239 139 228', -3, 0)
        : A('147 118 216 130 261 152 251 214 217 227 217 303 139 311')
      return (
        base +
        legs +
        (i ? B('198 225 229 229 227 271 208 314 179 311 186 284') : '') +
        steel([142, 308, 143, 227], 5) +
        line([143, 232, 150, 191], 7)
      )
    }
    case 107: {
      fixed([119, 320, 240, 347], [229, 118, 245, 280])
      return (
        A() +
        rect(96, 7, 250, 290) +
        steel([204, 280, 204, 294], 5) +
        steel([236, 290, 236, 66, 226, 66], 9) +
        steel([203, 288, 203, 76, 230, 76], 5) +
        move(0, -11 * i, A('102 19 244 16 247 86 216 124 216 191 196 202 124 214 101 147')) +
        (i ? B([124, 185, 193, 316]) : A([125, 183, 194, 320]))
      )
    }
    case 108: {
      fixed([99, 42, 138, 92], [85, 310, 249, 341])
      return (
        A() +
        stack(126, 223, 159, 299, 32, i, 101, 7, 5) +
        (i
          ? B(
              '142 8 291 6 294 167 251 199 255 268 188 302 159 295 160 252 165 222 166 186 147 169 147 115',
              0,
              0,
            )
          : '') +
        A([114, 154, 176, 178]) +
        line([149, 96, 149, 153], 2, '#888') +
        A([236, 154, 279, 178])
      )
    }
    case 113: {
      fixed([56, 21, 136, 83], [48, 246, 80, 300])
      return (
        body(
          '165 78 175 69 209 67 269 100 331 100 325 292 268 354 199 344 194 320 156 314 117 312 91 312 109 254 114 159',
        ) +
        A([112, 47, 159, 165]) +
        stack(73, 176, 118, 225, 39, i, 76, 6, 5)
      )
    }
    case 10:
      fixed([71, 20, 121, 76], [238, 24, 287, 76])
      return body([126, 1, 234, 359]) + A([141, 25, 165, 44]) + A([200, 24, 226, 44])
    case 11:
      fixed([52, 20, 107, 344], [261, 23, 309, 341])
      return body([108, 6, 252, 355], 0, -4) + A([115, 21, 132, 43]) + A([228, 21, 243, 43])
    case 43:
      fixed([155, 220, 310, 344])
      return (
        body('10 7 333 11 325 193 253 199 232 202 184 208 143 219 140 313 5 313') +
        A('175 214 193 214 218 216 222 221 178 226') +
        A([265, 202, 304, 208])
      )
    case 44:
      fixed([21, 171, 110, 258])
      return body('56 55 349 62 351 296 182 301 175 218 139 192 112 171 94 149 55 161')
    case 52:
      fixed([39, 265, 266, 347], [108, 212, 154, 238])
      return body('126 135 154 79 204 4 338 2 335 263 210 242 204 195 193 178 162 194')
    case 69: {
      fixed([24, 231, 92, 334])
      // Keep the bench and the hand contact. The lower pose clears the floor by 49 units.
      return (
        body('23 16 201 10 350 309 350 337 110 337 104 210 51 218', 2, 0) +
        A([73, 213, 106, 235]) +
        rect(14, 333, 344, 338, '#f3f3f3') +
        A([14, 333, 109, 338]) +
        '<ellipse cx="294" cy="335" rx="20" ry="2.4" fill="#cdcdcd"/>' +
        line([14, 338, 344, 338], 1.2, '#b9b9b9')
      )
    }
    case 73:
      fixed([68, 19, 122, 343], [228, 56, 246, 149], [215, 206, 273, 333])
      return body('143 154 199 151 205 170 256 175 269 148 302 151 297 200 209 201 194 327 144 327')
    case 74:
      fixed([75, 10, 125, 341], [246, 41, 272, 335])
      return body('136 145 225 149 240 166 241 338 135 338')
    case 79: {
      fixed([21, 294, 80, 345], [280, 294, 339, 345])
      const mat = `<path d="M40 246 H320 L348 351 H12 Z" fill="#eef0f2" stroke="#bcbec1" stroke-width="1.2"/><ellipse cx="180" cy="274" rx="76" ry="10" fill="#c9cbce"/><ellipse cx="180" cy="342" rx="47" ry="5" fill="#d1d2d4"/>`
      const seated = A(
        '54 6 298 6 283 232 240 245 238 253 232 264 225 270 216 274 211 314 218 335 218 345 181 346 181 280 176 280 179 345 141 346 140 337 149 316 144 274 135 267 126 253 123 249 119 267 112 273 91 275 77 270 72 254 73 245 53 234',
      )
      return mat + (i ? transform('translate(360 0) scale(-1 1)', seated) : seated)
    }
    case 90:
      fixed([98, 11, 102, 347])
      return body([103, 10, 301, 349])
    case 103:
      fixed([226, 12, 249, 66], [224, 106, 274, 324])
      return body('41 6 213 6 221 85 220 151 201 219 177 300 193 342 25 343') + A([210, 70, 250, 99])
    case 89:
      fixed([107, 279, 214, 337])
      weight(220, 197, 232, 211, -46, -51)
      return i
        ? A() +
            rect(121, 6, 273, 254) +
            rect(220, 228, 271, 333) +
            B('105 10 223 10 221 256 196 265 167 265 143 262 118 260') +
            A('216 192 244 188 259 196 260 215 215 216', -46, -51)
        : A()
    case 19: {
      fixed([28, 224, 330, 314])
      const scene = body('130 10 352 7 352 213 230 212 151 201 164 133')
      const plate = (x, y) =>
        transform(
          `translate(${x} ${y}) scale(.86 1)`,
          circle(0, 0, 26, 'url(#rubber)') +
            circle(0, 0, 21, '#313131') +
            circle(0, 0, 7, '#979797') +
            circle(0, 0, 4, '#555'),
        )
      // The bar tilts while maintaining a length of 110 units.
      const right = 228 + Math.sqrt(110 ** 2 - 20 ** 2)
      weight(165, 33, 181, 54, 55, 116)
      const base = i
        ? scene +
          rect(301, 108, 351, 174) +
          steel([228, 160, right, 140], 6) +
          B([243, 137, 268, 164]) +
          B([277, 129, 301, 154])
        : scene + rect(139, 10, 184, 77) + rect(280, 10, 332, 70)
      return base + (i ? plate(228, 160) + plate(right, 140) : plate(173, 44) + plate(283, 44))
    }
    case 39: {
      fixed([76, 27, 92, 51], [275, 29, 285, 49], [82, 210, 279, 334])
      weight(46, 109, 65, 172, 0, -79)
      const frame =
        B() +
        A([52, 201, 306, 350]) +
        rect(10, 6, 350, 109) +
        rect(42, 70, 94, 201) +
        rect(264, 64, 322, 201) +
        A([67, 23, 101, 92]) +
        A([259, 23, 293, 92]) +
        steel([82, 92, 82, 212], 13) +
        steel([275, 92, 275, 212], 13)
      return (
        frame +
        (i ? B([92, 46, 267, 201]) : A([94, 92, 266, 201])) +
        move(
          0,
          -79 * i,
          A('12 90 74 90 74 134 102 134 102 145 74 145 74 188 12 188') +
            A('269 134 289 134 289 91 350 91 350 192 289 192 289 145 269 145'),
        ) +
        (i ? B([96, 48, 269, 77]) : A([94, 126, 272, 151]))
      )
    }
    case 40: {
      fixed([66, 181, 88, 216], [232, 221, 308, 311])
      weight(60, 107, 83, 158, 3, -82)
      const frame =
        B() +
        A([29, 205, 336, 350]) +
        rect(24, 3, 347, 100) +
        rect(33, 65, 95, 185) +
        rect(246, 68, 326, 169) +
        steel([75, 25, 75, 222], 15) +
        steel([255, 30, 255, 173], 15) +
        line([81, 65, 89, 57], 5, '#555') +
        line([261, 66, 269, 59], 5, '#555')
      return (
        frame +
        (i ? B([97, 25, 243, 205]) : A([93, 80, 246, 205])) +
        move(
          3 * i,
          -82 * i,
          A('30 96 86 96 93 119 93 153 85 168 66 168 30 147') + A('267 89 328 89 328 166 266 166'),
        ) +
        steel(i ? [90, 48, 275, 48] : [90, 132, 275, 126], 5) +
        (i
          ? B([109, 37, 139, 59]) + B([221, 37, 245, 60])
          : A([108, 115, 136, 139]) + A([222, 115, 245, 139]))
      )
    }
    case 68: {
      fixed([66, 234, 263, 321])
      weight(43, 113, 85, 174, 2, -88)
      // Both press poses use a single bench, lower body and grip spacing.
      const frame = A() + B('9 5 333 5 335 184 243 185 201 202 180 211 82 205 17 203', 3, 0)
      const left = A('15 95 99 95 99 150 95 168 86 192 74 196 15 198')
      const right = A('228 92 308 92 310 164 278 182 248 181 228 162')
      return i
        ? frame +
            rect(12, 10, 102, 109) +
            rect(236, 9, 330, 109) +
            move(2, -88, left + right) +
            steel([93, 59, 238, 53], 5) +
            B([136, 44, 163, 72], 3, 0) +
            B([188, 43, 213, 74], 3, 0)
        : A()
    }
    case 96: {
      fixed([22, 215, 90, 286])
      weight(125, 190, 167, 239, 20, -52)
      const frame = A() + B('24 39 351 38 350 312 150 312 149 251 115 244 107 196 63 167 35 154', 2, 0)
      return i
        ? frame +
            A('112 187 135 170 156 172 174 181 182 204 179 231 166 254 137 257 116 246 108 222', 20, -52) +
            steel([102, 253, 140, 253], 11)
        : A()
    }
    case 98: {
      weight(42, 262, 76, 320, 0, -92)
      const plates = B([29, 154, 89, 252]) + B([266, 153, 332, 251])
      return i
        ? B()
        : A() +
            move(0, 92, plates) +
            A('63 350 85 333 89 298 114 298 123 352') +
            A('238 352 230 299 269 298 268 332 293 352')
    }
    case 47:
    case 53:
    case 54:
    case 55:
    case 63:
    case 81:
    case 82:
    case 91:
    case 94:
    case 105:
    case 110:
    case 111: {
      // Translate each bar as a single object. Preserve hands and occlusion at the trunk.
      const [left, right, dx, dy, slots] = bars[id]
      const [x, y, r, b] = left
      weight(x + 11, y + 19, r - 16, b - 20, dx, dy)
      if (!i) return A()
      let svg = B()
      if (slots) for (const p of slots) svg += shape(p)
      svg += move(dx, dy, A(left) + A(right))
      if (id === 47)
        svg += B('94 88 137 82 150 155 118 189 105 163 104 143 111 134') + steel([237, 148, 255, 148], 5)
      if (id === 53)
        svg += B('143 178 171 185 170 214 142 225') + B([202, 164, 233, 254]) + rect(140, 241, 144, 258)
      if (id === 55) svg += steel([113, 46, 134, 46], 5) + steel([229, 46, 246, 46], 5)
      if (id === 63) svg += B([118, 70, 128, 90]) + B([230, 70, 241, 89])
      if (id === 81) svg += B([229, 140, 252, 210])
      if (id === 91)
        svg +=
          B('120 210 167 210 171 279 141 277 139 238 126 230') +
          rect(137, 269, 141, 288) +
          B([203, 229, 223, 272])
      if (id === 94)
        svg += B([117, 110, 140, 132]) + B('204 85 228 86 239 135 248 157 261 160 253 191 216 169')
      if (id === 110)
        svg +=
          B([83, 48, 128, 85]) +
          B([227, 50, 266, 85]) +
          B('98 79 128 79 134 104 118 106 101 99') +
          B('235 78 257 78 260 87 248 102 232 106')
      if (id === 111) svg += B([121, 81, 145, 121])
      return svg
    }
    case 3: {
      fixed([90, 230, 328, 322])

      // Use the exposed bench from the overhead pose in both images.
      const bench = B()
      weight(141, 93, 158, 115, 35, -71)
      if (!i)
        return (
          bench +
          rect(121, 5, 316, 87) +
          A('124 71 350 73 352 197 294 209 272 199 232 191 186 208 136 185') +
          cap(149, 104, 30, 38, -1) +
          cap(186, 109, 27, 39) +
          cap(285, 132, 27, 40, -1) +
          cap(322, 138, 30, 41)
        )
      return (
        bench +
        cap(184, 33, 30, 38, -1) +
        cap(220, 34, 27, 39) +
        cap(244, 35, 27, 40, -1) +
        cap(281, 37, 30, 41)
      )
    }
    case 4: {
      fixed([119, 247, 314, 307])

      weight(141, 98, 157, 117, 33, -74)
      return i
        ? B() +
            cap(181, 32, 25, 36, -1) +
            cap(216, 35, 24, 38) +
            cap(234, 36, 24, 38, -1) +
            cap(267, 38, 27, 38)
        : B() +
            rect(157, 7, 310, 84) +
            A('128 81 328 78 328 181 246 175 226 183 164 191 132 180') +
            cap(148, 106, 25, 36, -1) +
            cap(181, 111, 24, 38) +
            cap(261, 115, 24, 38, -1) +
            cap(292, 118, 27, 38)
    }
    case 5: {
      fixed([134, 219, 226, 341])
      const base = i ? B() + A([90, 217, 260, 347]) : A()
      const bell = (x, y, a) => rotate(x, y, a, cap(x - 18, y, 17, 35, -1) + cap(x + 18, y, 17, 35))
      return base + (i ? bell(31, 163, 90) + bell(328, 163, 90) : bell(154, 31, 0) + bell(207, 31, 0))
    }
    case 7: {
      fixed([41, 219, 77, 312], [226, 204, 332, 316])
      const base = i
        ? B()
        : B() + A('51 5 205 9 255 65 233 112 209 169 188 181 158 211 160 287 88 285 78 211 52 207')
      const x = i ? 165 : 102,
        y = i ? 137 : 252
      weight(95, 238, 104, 265, 63, -115)
      return base + cap(x, y, 25, 43, -1) + cap(x + 38, y + 1, 25, 43)
    }
    case 8: {
      fixed([84, 245, 258, 294])
      const base = i
        ? B()
        : B() +
          rect(42, 20, 152, 118) +
          rect(229, 58, 348, 154) +
          A('98 11 284 10 275 236 211 243 189 222 192 174 158 138 125 112')
      return base + cap(i ? 312 : 235, i ? 111 : 222, 28, 30, -1) + cap(i ? 326 : 255, i ? 87 : 208, 25, 30)
    }
    case 14: {
      fixed([125, 215, 230, 319])
      const base = body('83 7 275 7 274 172 217 172 197 165 140 147 132 165 88 169')
      const y = i ? 31 : 103
      weight(92, 94, 101, 111, 23, -72)
      return (
        base +
        cap(i ? 120 : 97, y, 21, 33, -1) +
        cap(i ? 156 : 133, y, 21, 33) +
        cap(i ? 199 : 212, y + 2, 21, 33, -1) +
        cap(i ? 233 : 246, y + 2, 21, 33)
      )
    }
    case 17: {
      fixed([75, 250, 231, 313])
      const base = i
        ? B()
        : B() + A('86 82 177 85 281 67 287 160 286 236 245 232 219 186 147 173 146 236 73 237')
      weight(93, 210, 108, 229, 26, -118)
      return (
        base +
        cap(i ? 127 : 101, i ? 102 : 220, 24, 34, -1) +
        cap(i ? 163 : 137, i ? 102 : 220, 23, 34) +
        cap(i ? 259 : 271, i ? 100 : 214, 26, 32)
      )
    }
    case 21: {
      fixed([46, 226, 321, 329])
      const base = i ? B() + A([31, 211, 341, 349]) : A()
      return i
        ? base + cap(69, 81, 19, 36, -1, 90) + cap(69, 124, 19, 36, 1, 90)
        : base + cap(148, 163, 19, 36, -1) + cap(191, 163, 19, 36)
    }
    case 29: {
      fixed([200, 271, 322, 345])
      weight(90, 115, 105, 124, 1, 55)
      return (
        body('18 6 271 11 271 237 245 243 220 243 196 267 171 324 72 349 10 349') +
        A([82, 66, 115, 130], i, i * 55)
      )
    }
    case 32: {
      fixed([22, 226, 95, 300])
      weight(170, 221, 185, 233, 2, -64)
      return (
        body('20 29 345 30 351 321 151 321 110 242 90 209 86 175 28 158') +
        A('164 217 176 211 188 216 193 230 184 241 168 241', 2 * i, -64 * i)
      )
    }
    case 49: {
      fixed([148, 251, 319, 309])
      const base = i ? B() : B() + A('150 24 317 2 327 249 261 249 204 237 209 187 120 184 112 150')
      weight(267, 221, 279, 238, -17, -71)
      return base + cap(i ? 257 : 274, i ? 157 : 228, 29, 35, -1) + cap(i ? 287 : 304, i ? 149 : 220, 27, 35)
    }
    case 56: {
      fixed([134, 208, 261, 328])
      const base = body('109 6 285 7 280 168 200 178 143 184 116 114')
      const y = i ? 31 : 115
      weight(146, 104, 156, 123, -13, -84)
      return (
        base +
        cap(i ? 138 : 151, y, 18, 32, -1) +
        cap(i ? 173 : 181, y, 18, 32) +
        cap(i ? 220 : 195, y, 18, 32, -1) +
        cap(i ? 256 : 227, y, 18, 32)
      )
    }
    case 64: {
      fixed([144, 203, 262, 289])
      const base = i ? B() : B() + A('45 58 236 56 236 148 145 141 115 204 124 262 48 263')
      weight(66, 218, 83, 242, 11, -140)
      return base + cap(i ? 85 : 74, i ? 92 : 232, 31, 39, -1) + cap(i ? 120 : 109, i ? 92 : 232, 29, 39)
    }
    case 66: {
      fixed([44, 233, 111, 305], [217, 219, 259, 304])
      const base = i ? B() : B() + A('107 34 230 25 236 162 192 191 195 307 119 307 114 221')
      weight(132, 263, 148, 284, 35, -162)
      return base + cap(i ? 175 : 140, i ? 115 : 277, 29, 44, -1) + cap(i ? 216 : 181, i ? 115 : 277, 29, 44)
    }
    case 72: {
      fixed([22, 231, 222, 324])
      const base = body('12 4 191 10 202 167 163 198 130 199 73 213 27 205')
      return i
        ? base + cap(34, 120, 18, 32, -1, 90) + cap(35, 157, 18, 32, 1, 90)
        : base + cap(60, 53, 21, 32, -1) + cap(96, 49, 21, 32)
    }
    case 116: {
      fixed([93, 223, 267, 331])
      weight(219, 97, 242, 108, 93, 109)
      return (
        body('152 21 354 29 352 205 278 200 219 206 155 182') +
        cap(i ? 322 : 229, i ? 212 : 103, 21, 35, 1, 90) +
        cap(i ? 322 : 229, i ? 169 : 60, 16, 35, -1, 90)
      )
    }
    case 12:
    case 13:
    case 16:
    case 20:
    case 25:
    case 28:
    case 30:
    case 33:
    case 60:
    case 92:
    case 100:
    case 104:
    case 109:
    case 117: {
      let svg = pose()
      for (const [x, y, u, v, w, h, a = 0, b = a, side = -1] of bells[id]) {
        const half = Math.floor(Math.min(w, h) * 0.15)
        const visible = id === 12 && x === 153 ? x - 3 : x
        weight(visible - half, y - half, visible + half, y + half, u - x, v - y)
        svg += cap(i ? u : x, i ? v : y, w, h, side, i ? b : a)
      }
      if (id === 16 && i) svg += cap(145, 78, 20, 27, -1, 90) + cap(215, 78, 20, 27, -1, 90)
      if (id === 100) svg += steel(i ? [182, 281, 182, 306] : [184, 215, 184, 235], 8)
      return svg
    }
    case 15:
      weight(128, 112, 136, 124, 3, -76)
      return pose() + A('124 110 131 105 143 106 136 130 125 127', 3 * i, -76 * i)
    case 26:
      weight(179, 114, 199, 123, -2, 87)
      return (
        pose() +
        A(
          '179 75 201 73 204 84 199 93 200 108 206 111 207 128 174 128 174 115 183 108 182 90 178 85',
          -2 * i,
          87 * i,
        )
      )
    case 86:
      weight(171, 90, 197, 110, 1, 93)
      return (
        pose() +
        A('171 59 195 59 198 68 194 77 204 85 208 108 199 118 172 118 166 101 171 84 177 81', i, 93 * i)
      )
    case 88:
      weight(104, 190, 115, 207, 8, 44)
      return (
        pose() +
        A('101 183 117 183 123 192 119 211 106 214 99 206', 8 * i, 44 * i) +
        A('139 185 149 185 158 194 154 211 143 216 134 208 134 197', 10 * i, 44 * i)
      )
    case 95:
      weight(77, 244, 84, 253, 170, -157)
      return pose() + circle(i ? 254 : 84, i ? 91 : 248, 15, 'url(#bell)')
    default:
      throw Error('Unknown equipment ' + id)
  }
}
async function render(id) {
  const [name, entry] = catalog[id - 1]
  const src = execFileSync('git', ['show', source + ':public/' + entry.atlas], { maxBuffer: 3e6 })
  const images = await Promise.all(
    [0, 1].map(async (i) => {
      const png = await sharp(src)
        .extract({ left: i * 720, top: 0, width: 720, height: 720 })
        .png()
        .toBuffer()
      return `<image id="p${i}" width="360" height="360" xlink:href="data:image/png;base64,${png.toString('base64')}"/>`
    }),
  )
  audit = { number: id, name, fixed: [], translations: [], arms: [], stacks: [] }
  const frames = [0, 1].map((i) => draw(id, i))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1440" height="720" viewBox="0 0 720 360"><defs>${defs}${images.join('')}</defs>${rect(0, 0, 720, 360)}${frames[0]}${move(360, 0, frames[1])}</svg>`
  const raw = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer()
  // The red hamstring wash on the RDL is quite pale after palette reduction.
  if (id === 33) {
    for (let n = 0; n < raw.length; n += 3) {
      const red = raw[n] - raw[n + 1]
      if (red > 0) raw[n] = Math.min(255, raw[n] + Math.round(red * 0.35))
    }
  }
  const save = (data, file) =>
    sharp(data, { raw: { width: 1440, height: 720, channels: 3 } })
      .png()
      .toFile(join(output, file + '.png'))
  await save(raw, id)

  writeFileSync(join(output, id + '.json'), JSON.stringify(audit, null, 2))
}
// Moving silhouette, pulley tangent, two swivel positions, reeving ratio,
// stack bounds & plate count, and stationary equipment inspection windows.
const cables = {
  22: [
    [28, 46, 179, 352],
    [174, 46],
    [157, 132],
    [147, 189],
    2,
    [205, 207, 245, 297, 42, 7, 6],
    [
      [186, 14, 259, 43],
      [178, 303, 268, 347],
    ],
  ],
  41: [
    [57, 62, 302, 345],
    [57, 63],
    [73, 97],
    [142, 161],
    2,
    [38, 201, 53, 273, 71, 6, 5],
    [
      [23, 21, 62, 61],
      [294, 21, 334, 60],
      [22, 281, 59, 307],
    ],
  ],
  45: [
    '111 47 168 49 187 36 197 36 201 55 271 56 275 216 219 237 168 229 146 199 146 101 111 100',
    [191, 37],
    [192, 65],
    [194, 145],
    2,
    [110, 217, 140, 282, 102, 5, 6],
    [
      [93, 21, 190, 36],
      [96, 282, 203, 337],
    ],
  ],
  46: [
    [22, 70, 260, 215],
    [262, 175],
    [198, 170],
    [138, 182],
    2,
    [294, 143, 326, 222, 46, 7, 5],
    [
      [275, 26, 338, 41],
      [20, 230, 258, 336],
    ],
  ],
  48: [
    [39, 32, 234, 354],
    [232, 31],
    [199, 67],
    [141, 204],
    4,
    [248, 189, 279, 249, 34, 6, 5],
    [
      [234, 14, 280, 30],
      [211, 284, 295, 334],
    ],
  ],
  58: [
    '89 11 338 15 339 352 103 349 99 281 94 264 99 248 98 149 90 118',
    [98, 268],
    [171, 225],
    [279, 130],
    4,
    [64, 218, 78, 272, 47, 6, 5],
    [
      [53, 15, 82, 44],
      [48, 284, 97, 346],
    ],
  ],
  59: [
    [8, 12, 251, 352],
    [254, 77],
    [210, 78],
    [163, 69],
    1,
    [275, 220, 289, 298, 89, 7, 5],
    [
      [260, 25, 299, 86],
      [218, 313, 321, 347],
    ],
  ],
  65: [
    '44 8 167 8 173 238 178 284 166 288 148 347 37 345',
    [170, 289],
    [149, 218],
    [146, 125],
    2,
    [214, 198, 255, 295, 47, 8, 6],
    [
      [190, 14, 268, 40],
      [193, 303, 282, 342],
    ],
  ],
  67: [
    '40 13 191 14 191 270 195 280 189 284 153 350 38 350',
    [189, 284],
    [158, 239],
    [151, 161],
    2,
    [238, 199, 268, 289, 43, 6, 6],
    [
      [217, 20, 273, 42],
      [197, 299, 281, 339],
    ],
  ],
  71: [
    [32, 9, 231, 351],
    [232, 129],
    [170, 105],
    [142, 66],
    2,
    [254, 225, 286, 298, 63, 6, 6],
    [
      [237, 43, 291, 62],
      [234, 113, 251, 146],
      [207, 307, 312, 343],
    ],
  ],
  78: [
    '18 42 237 42 239 179 208 295 179 345 11 342',
    [234, 45],
    [207, 115],
    [198, 178],
    2,
    [260, 186, 285, 267, 58, 7, 6],
    [
      [231, 17, 300, 41],
      [220, 298, 317, 342],
    ],
  ],
  97: [
    '28 7 224 9 237 238 245 252 209 263 208 349 19 350',
    [245, 247],
    [217, 235],
    [157, 212],
    2,
    [249, 164, 273, 233, 59, 7, 5],
    [
      [236, 20, 277, 55],
      [205, 281, 301, 312],
    ],
  ],
  118: [
    '7 21 286 16 287 181 264 296 249 350 5 348',
    [264, 293],
    [161, 298],
    [63, 211],
    4,
    [306, 222, 320, 297, 54, 7, 5],
    [
      [289, 23, 325, 65],
      [265, 302, 337, 340],
    ],
  ],
}
const bars = {
  47: [
    [38, 179, 114, 265],
    [248, 181, 324, 275],
    0,
    -78,
    [
      [35, 97, 104, 184],
      [242, 100, 332, 197],
    ],
  ],
  53: [
    [65, 254, 142, 349],
    [229, 249, 297, 338],
    1,
    -87,
    [
      [63, 158, 143, 261],
      [226, 159, 302, 258],
    ],
  ],
  54: [[76, 92, 116, 143], [242, 91, 303, 144], 0, -81],
  55: [
    [58, 99, 117, 175],
    [241, 95, 300, 174],
    0,
    -89,
    [
      [55, 8, 121, 91],
      [240, 9, 308, 85],
    ],
  ],
  63: [
    [82, 166, 119, 217],
    [242, 165, 278, 216],
    0,
    -111,
    [
      [81, 50, 121, 103],
      [238, 50, 282, 105],
    ],
  ],
  81: [[35, 21, 125, 124], [241, 24, 326, 116], 0, 79],
  82: [[29, 33, 128, 122], [252, 34, 335, 123], 0, 84],
  91: [
    [77, 162, 141, 246],
    [221, 161, 286, 244],
    0,
    63,
    [
      [75, 220, 141, 318],
      [222, 216, 289, 304],
    ],
  ],
  94: [
    [69, 25, 137, 110],
    [252, 31, 306, 113],
    -20,
    54,
    [
      [47, 80, 119, 165],
      [242, 80, 304, 165],
    ],
  ],
  105: [[32, 27, 120, 119], [252, 29, 327, 119], 0, -4],
  110: [
    [53, 171, 117, 246],
    [245, 170, 307, 248],
    0,
    -90,
    [
      [50, 85, 111, 155],
      [249, 84, 315, 155],
    ],
  ],
  111: [[93, 169, 130, 224], [229, 169, 268, 223], 0, -106],
}
// Each entry gives two centre positions and one pair of dimensions.
// Optional in-plane angles are in degrees.
const bells = {
  12: [
    [123, 196, 178, 99, 23, 28],
    [153, 191, 208, 94, 22, 28, 0, 0, 1],
    [184, 186, 248, 91, 21, 28, 0, 0, 1],
    [166, 190, 229, 95, 22, 27],
  ],
  13: [
    [118, 193, 38, 88, 22, 30],
    [141, 196, 61, 91, 24, 30],
    [218, 196, 297, 91, 24, 30],
    [241, 193, 320, 88, 22, 30],
  ],
  16: [
    [130, 199, 145, 111, 26, 26],
    [230, 199, 215, 111, 26, 26],
  ],
  20: [
    [177, 20, 161, 68, 13, 30, 90],
    [179, 51, 163, 99, 13, 26, 90],
  ],
  25: [
    [138, 67, 144, 155, 20, 25],
    [169, 70, 176, 157, 20, 25, 0, 0, 1],
    [198, 68, 204, 155, 23, 25],
    [221, 70, 227, 157, 21, 25, 0, 0, 1],
  ],
  28: [
    [48, 197, 140, 254, 23, 34],
    [81, 198, 173, 255, 24, 34, 0, 0, 1],
  ],
  30: [
    [32, 204, 196, 295, 30, 30],
    [137, 204, 298, 293, 30, 30],
  ],
  33: [
    [84, 197, 84, 266, 20, 30],
    [104, 202, 104, 271, 23, 32, 0, 0, 1],
  ],
  60: [
    [153, 229, 31, 100, 29, 30],
    [230, 234, 323, 127, 30, 31],
  ],
  92: [[215, 196, 220, 258, 27, 31, 0, 0, 1]],
  100: [
    [184, 246, 182, 315, 18, 33, 90, 90, 1],
    [185, 205, 183, 274, 17, 20, 90],
  ],
  104: [
    [128, 203, 128, 195, 27, 32],
    [210, 205, 210, 197, 28, 33],
    [234, 203, 234, 195, 23, 32, 0, 0, 1],
  ],
  109: [
    [145, 209, 142, 186, 31, 36, 0, 0, 1],
    [236, 206, 238, 183, 29, 37, 0, 0, 1],
  ],
  117: [
    [113, 193, 117, 79, 18, 29],
    [149, 194, 153, 80, 18, 29, 0, 0, 1],
    [215, 194, 209, 80, 18, 29],
    [249, 194, 243, 80, 18, 29, 0, 0, 1],
  ],
}
const equipment = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 26, 28, 29, 30, 32, 33, 34,
  35, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 63, 64,
  65, 66, 67, 68, 69, 71, 72, 73, 74, 78, 79, 81, 82, 83, 84, 85, 86, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97,
  98, 100, 103, 104, 105, 106, 107, 108, 109, 110, 111, 113, 116, 117, 118,
]
if (!selection.length) selection.push(...equipment)
for (const id of selection) await render(+id)
writeFileSync(join(output, 'ids.json'), JSON.stringify(selection))
