import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setImmediate as settle } from 'node:timers/promises'
import { check, read } from './audio.test.mjs'

const require = createRequire(import.meta.url)

function portrait(t, reduced = false, spectrum) {
  const { JSDOM, VirtualConsole } = require(process.env.JSDOM_PATH || 'jsdom')
  const errors = []
  const { window: w } = new JSDOM(read('index.html'), {
    url: 'https://example.test/', runScripts: 'outside-only', pretendToBeVisual: true,
    virtualConsole: new VirtualConsole().on('jsdomError', e => errors.push(e.message))
  })
  t.after(() => { w.close(); assert.deepEqual(errors, []) })
  w.matchMedia = media => ({
    matches: media.includes('prefers-reduced-motion') && media.includes('no-preference') !== reduced,
    addEventListener() {}, removeEventListener() {}
  })
  // The media clock can stop or seek independently of the animation clock.
  let now = 0, id = 0, track
  const frames = new Map()
  w.performance.now = () => now
  w.requestAnimationFrame = fn => { frames.set(++id, fn); return id }
  w.cancelAnimationFrame = key => frames.delete(key)
  const tick = (count = 1) => {
    for (let n = 0; n < count; n++) {
      now += 1000 / 60
      for (const [key, fn] of [...frames]) if (frames.delete(key)) fn(now)
    }
  }
  w.HTMLMediaElement.prototype.play = async function () {
    track = this
    Object.defineProperties(this, {
      paused: { value: false, writable: true, configurable: true },
      readyState: { value: 4, configurable: true }
    })
    this.dispatchEvent(new w.Event('loadedmetadata'))
    this.dispatchEvent(new w.Event('playing'))
  }
  w.HTMLMediaElement.prototype.pause = function () {
    this.paused = true
    this.dispatchEvent(new w.Event('pause'))
  }
  w.HTMLMediaElement.prototype.load = () => {}
  if (spectrum) w.document.querySelector('#spectrum').textContent = JSON.stringify(spectrum)
  w.eval(read('client.js'))
  const ring = w.document.querySelector('.portrait-ring')
  const svg = ring.querySelector('.grooves')
  assert.equal(svg.getAttribute('viewBox'), '0 0 640 640')
  const toggle = () => w.document.querySelector('.mini [data-play]').click()
  const path = () => svg.querySelector('path[data-bars]').getAttribute('d')
  const at = seconds => {
    track.currentTime = seconds
    track.dispatchEvent(new w.Event('timeupdate'))
    tick(6)
    return path()
  }
  tick(2)
  const finish = () => {
    Object.defineProperty(track, 'ended', { value: true })
    track.dispatchEvent(new w.Event('ended'))
    tick(2)
  }
  return { ring, path, toggle, tick, at, finish }
}

function assertQuiet(ring) {
  const desk = ring.closest('.desk')
  assert.ok(!desk.classList.contains('resonating'))
  assert.equal(desk.style.getPropertyValue('--reach'), '')
}

check('Only the ring rotates slowly and the spread follows the recording across seeks', t => {
  const { ring, toggle, at, tick, finish } = portrait(t)
  const desk = ring.closest('.desk')
  const grooves = ring.querySelector('.grooves')
  const angle = () => parseFloat(grooves.style.transform.match(/rotate\(([-.\d]+)deg\)/)?.[1])
  const reach = () => parseFloat(desk.style.getPropertyValue('--reach'))
  assertQuiet(ring)
  toggle()
  at(2)
  assert.ok(desk.classList.contains('resonating'))
  const start = reach(), initial = angle()
  at(3)
  const rotation = Math.abs(angle() - initial)
  assert.ok(rotation > 0 && rotation < 45, 'a small turn in one second')
  assert.equal(ring.style.transform, '')
  assert.equal(ring.querySelector('img').style.transform, '')
  at(8)
  const mid = [angle(), reach()]
  tick(90)
  assert.deepEqual([angle(), reach()], mid, 'a stalled recording holds the scene')
  assert.ok(start >= 0 && start < mid[1] && mid[1] > .25 && mid[1] < .5)
  at(12.8)
  const before = reach()
  at(14.3)
  assert.ok(before > mid[1] && reach() - before > .22, 'first bass drop pushes the wave out')
  assert.ok(reach() < 1)
  at(18)
  assert.equal(reach(), 1, 'full spread by the end of the intro')
  at(175)
  assert.equal(reach(), 1, 'later verses keep the whole scene reactive')
  at(8)
  assert.deepEqual([angle(), reach()], mid, 'a backward seek restores the same scene')
  toggle()
  assertQuiet(ring)
  const paused = grooves.style.transform
  tick(60)
  assert.equal(grooves.style.transform, paused)
  toggle()
  at(190)
  finish()
  assertQuiet(ring)
})

check('Music continues to spread across the Work face while the portrait is hidden', async t => {
  const { ring, toggle, at } = portrait(t)
  const desk = ring.closest('.desk')
  const w = ring.ownerDocument.defaultView
  toggle()
  at(4)
  const early = parseFloat(desk.style.getPropertyValue('--reach'))
  const changed = new Promise(resolve => w.addEventListener('hashchange', resolve, { once: true }))
  desk.querySelector('.view-work').click()
  await changed
  assert.ok(ring.closest('[hidden]'))
  assert.equal(desk.querySelector('#work').hidden, false)
  at(135)
  assert.ok(desk.classList.contains('resonating'))
  assert.ok(parseFloat(desk.style.getPropertyValue('--reach')) > early)
  toggle()
  assertQuiet(ring)
})

check('A bass hit travels from the portrait to distant contours before fading', t => {
  const fps = 30, bands = 16, frames = fps * 24, stride = bands + 2
  const bytes = Buffer.alloc(frames * stride)
  bytes[20 * fps * stride + bands + 1] = 255
  const { ring, toggle, at } = portrait(t, false, {
    fps, bands, frames, data: bytes.toString('base64')
  })
  const w = ring.ownerDocument.defaultView
  const sheet = ring.closest('.desk').querySelector('.sound-field')
  const print = ring.closest('.paper').querySelector('.sound-print')
  const size = (node, props) => {
    for (const [k, value] of Object.entries(props)) Object.defineProperty(node, k, { value })
  }
  size(sheet, { clientWidth: 1000, clientHeight: 700 })
  size(ring.closest('.paper'), { offsetWidth: 900, offsetHeight: 560 })
  size(ring, { offsetWidth: 400, offsetHeight: 400, offsetLeft: 500, offsetTop: 90 })
  // Record drawing calls without requiring a native canvas library.
  const widths = []
  let copies = 0
  w.CanvasRenderingContext2D = class {}
  sheet.getContext = () => ({
    setTransform() {}, clearRect() { widths.length = 0 },
    translate(x, y) { assert.deepEqual([x, y], [700, 290]) },
    createRadialGradient() { return { addColorStop() {} } },
    beginPath() {}, closePath() {}, arc() {}, fill() {}, fillRect() {},
    lineTo(x, y) { assert.ok(Number.isFinite(x) && Number.isFinite(y)) },
    stroke() { widths.push(this.lineWidth) }
  })
  print.getContext = () => ({ clearRect() {}, drawImage(source) { assert.equal(source, sheet); copies++ } })
  toggle()
  const strongest = seconds => { at(seconds); return widths.indexOf(Math.max(...widths)) }
  const near = strongest(20.1), far = strongest(20.7)
  assert.ok(near >= 0 && near < 10 && far > near + 20)
  assert.equal(strongest(20.1), near)
  assert.ok(copies >= 3)
  toggle()
})

// Check every spoke in portrait coordinates, allowing for SVG rounding.
function measure(d, size = 56) {
  const segments = d.split('M').filter(part => part.trim())
  assert.equal(segments.length, 144)
  const bases = [], lengths = [], angles = []
  for (const segment of segments) {
    const [x, y, u, v] = segment.trim().split(/[L,\s]+/).map(n => Number(n) - 320)
    const radius = Math.hypot(x, y)
    assert.ok(Math.abs(radius - (320 * size / 100 + 16)) < 1, 'base follows portrait size')
    assert.ok(Math.abs(x * v - y * u) / radius < 2, 'bar aligned to portrait center')
    assert.ok((x * u + y * v) / radius > radius, 'bar points outward')
    assert.ok(Math.hypot(u, v) <= 320.8, 'tip stays inside the SVG')
    bases.push([x, y])
    lengths.push(Math.hypot(u - x, v - y))
    angles.push(Math.atan2(y, x))
  }
  angles.sort((a, b) => a - b)
  angles.push(angles[0] + 2 * Math.PI)
  for (let i = 1; i < angles.length; i++) {
    assert.ok(angles[i] - angles[i - 1] < 0.06, 'bars surround the full circle')
  }
  return { bases, lengths }
}

check('Bass hits push the whole ring farther than treble and replay exactly on seek', t => {
  // Hold the other channels constant to isolate bass impact from broadband attacks.
  const fps = 30, bands = 16, frames = 60, stride = bands + 2
  const bytes = Buffer.alloc(frames * stride)
  bytes[15 * stride + bands + 1] = 255 // bass impact at 0.5s
  bytes[30 * stride + bands - 1] = 255 // top frequency band at 1s
  const { toggle, at, path, tick } = portrait(t, false, {
    fps, bands, frames, data: bytes.toString('base64')
  })
  const idle = path()
  toggle()
  const quiet = measure(at(0))
  const bass = at(0.5)
  const travel = d => {
    const { bases, lengths } = measure(d)
    assert.deepEqual(bases, quiet.bases)
    return lengths.reduce((sum, length, i) => sum + length - quiet.lengths[i], 0) / lengths.length
  }
  const kick = travel(bass)
  assert.ok(kick > 35, 'a full bass hit extends the bars by over 35 SVG units on average')
  assert.ok(kick > 3 * travel(at(1)), 'bass has more reach than treble')
  assert.equal(at(0.5), bass, 'seeking back reproduces the beat')
  tick(60)
  assert.equal(path(), bass, 'a stalled audio clock holds the same frame')
  toggle()
  tick(60)
  assert.equal(path(), idle, 'pausing on a kick returns to the resting ring')
})

check('JAZZMAN double kick separates at normal gain and the editor adjusts both hits', async t => {
  const { toggle, at, ring, path } = portrait(t)
  const peaks = ring.querySelector('[data-peaks]')
  const mean = d => {
    const { lengths } = measure(d)
    return lengths.reduce((a, b) => a + b) / lengths.length
  }
  toggle()
  const first = mean(at(85.5))
  const dip = mean(at(85 + 20 / 30))
  const second = mean(at(85.7))
  assert.ok(Math.min(first, second) > dip + 25)
  const caps = peaks.getAttribute('d')
  assert.ok(caps && !caps.includes('NaN'))
  ring.dataset.bass = '0'
  await settle()
  assert.ok(mean(path()) < second - 25)
  ring.dataset.bass = '100'
  await settle()
  assert.ok(mean(path()) > second + 5)
  ring.dataset.portraitSize = '78'
  await settle()
  measure(at(50.8), 78)
  for (const [, x, y] of peaks.getAttribute('d').matchAll(/M([\d.]+) ([\d.]+)/g)) {
    assert.ok(Math.hypot(x - 320, y - 320) < 317, 'peak markers fit the circle')
  }
  toggle()
  assert.equal(peaks.getAttribute('opacity'), '0')
  assert.equal(ring.querySelector('[data-bloom]').getAttribute('opacity'), '0')
})

check('The beat changes bar lengths within a second while every base stays fixed', t => {
  const { path, toggle, at, tick, ring } = portrait(t)
  const idle = measure(path())
  toggle()
  assert.ok(ring.classList.contains('turning'))
  const samples = [37.1, 37.3, 37.5, 37.7, 37.9].map(time => measure(at(time)))
  for (const sample of samples) assert.deepEqual(sample.bases, idle.bases)
  assert.ok(samples.slice(1).some(sample =>
    sample.lengths.some((length, i) => Math.abs(length - samples[0].lengths[i]) > 2)))
  toggle()
  assert.ok(!ring.classList.contains('turning'))
  tick(60)
  const paused = path()
  tick(60)
  assert.equal(path(), paused)
})

check('Reduced motion keeps a static circle while the recording plays', t => {
  const { path, toggle, at, ring } = portrait(t, true)
  const idle = path()
  const grooves = ring.querySelector('.grooves'), still = grooves.style.transform
  measure(idle)
  toggle()
  assert.equal(at(2), idle)
  assert.equal(at(89), idle)
  assert.equal(grooves.style.transform, still)
  assertQuiet(ring)
})

check('Editor size and motion controls keep the bars outside the portrait', async t => {
  const { ring, path, toggle, tick, at } = portrait(t)
  toggle()
  for (const [setting, size] of [[78, 78], [12, 44], [100, 78], [56, 56]]) {
    ring.dataset.portraitSize = String(setting)
    await settle()
    measure(at(setting), size)
  }
  ring.setAttribute('data-no-motion', '')
  await settle()
  tick(60)
  const still = path()
  assert.equal(at(15), still)
  assert.equal(at(75), still)
  assertQuiet(ring)
  ring.removeAttribute('data-no-motion')
  await settle()
  assert.notEqual(at(45), still)
  assert.ok(ring.closest('.desk').classList.contains('resonating'))
})
