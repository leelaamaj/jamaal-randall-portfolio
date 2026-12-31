import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setImmediate as settle } from 'node:timers/promises'
import { check, read } from './audio.test.mjs'

const require = createRequire(import.meta.url)

function portrait(t, reduced = false) {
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
  return { ring, path, toggle, tick, at }
}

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
  const { path, toggle, at } = portrait(t, true)
  const idle = path()
  measure(idle)
  toggle()
  assert.equal(at(2), idle)
  assert.equal(at(89), idle)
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
  ring.removeAttribute('data-no-motion')
  await settle()
  assert.notEqual(at(45), still)
})
