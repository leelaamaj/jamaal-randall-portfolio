import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { check, read } from './audio.test.mjs'

const require = createRequire(import.meta.url)

function cardPage(t, reduced = false) {
  const { JSDOM, VirtualConsole } = require(process.env.JSDOM_PATH || 'jsdom')
  const errors = []
  const { window: w } = new JSDOM(read('index.html'), {
    url: 'https://example.test/', runScripts: 'outside-only', pretendToBeVisual: true,
    virtualConsole: new VirtualConsole().on('jsdomError', error => errors.push(error.message))
  })
  t.after(() => {
    w.close()
    assert.deepEqual(errors, [])
  })
  w.matchMedia = media => ({
    media,
    matches: media.includes('prefers-reduced-motion')
      ? media.includes('no-preference') !== reduced
      : /hover:\s*hover|pointer:\s*fine/.test(media),
    addEventListener() {}, removeEventListener() {}
  })
  const card = w.document.querySelector('.paper')
  for (const el of w.document.querySelectorAll('.paper, .card-hitbox')) {
    el.getBoundingClientRect = () => new w.DOMRect(100, 100, 800, 500)
  }
  w.eval(read('client.js'))

  function point(type, clientX, clientY, pointerType = 'mouse', buttons = 0) {
    const event = new w.MouseEvent(type, { clientX, clientY, buttons, bubbles: type === 'pointermove' })
    Object.defineProperty(event, 'pointerType', { value: pointerType })
    card.closest('.card-hitbox').dispatchEvent(event)
  }
  const frame = () => new Promise(resolve => w.requestAnimationFrame(resolve))
  const angles = () => ['--tilt-x', '--tilt-y'].map(key => card.style.getPropertyValue(key))
  function resting() {
    assert.equal(card.classList.contains('tilting'), false)
    assert.deepEqual(angles(), ['', ''])
  }
  return { w, card, point, frame, angles, resting }
}

check('Mouse entry tilts the card before Play and crossing the center reverses both angles', async t => {
  const { w, card, point, frame, angles, resting } = cardPage(t)
  resting()
  point('pointerenter', 180, 150)
  assert.ok(card.classList.contains('tilting'))
  const start = angles()
  point('pointermove', 820, 550)
  await frame()
  angles().forEach((value, i) => {
    assert.match(start[i], /deg$/)
    assert.match(value, /deg$/)
    assert.ok(parseFloat(value) * parseFloat(start[i]) < 0)
  })
  assert.equal(w.document.querySelector('audio, iframe, script[data-soundcloud], .portrait-ring.turning'), null)
  assert.match(card.querySelector('[data-play]').getAttribute('aria-label'), /^Play /)
  point('pointerleave', 920, 550)
  await frame()
  resting()
})

check('A centered entry lifts the card, dragging holds it steady and zero tilt disables it', t => {
  const { card, point, angles, resting } = cardPage(t)
  point('pointerenter', 500, 350)
  assert.ok(card.classList.contains('tilting'))
  const start = angles()
  assert.ok(start.every(value => parseFloat(value) === 0))
  point('pointermove', 100, 100, 'mouse', 1)
  assert.deepEqual(angles(), start)
  card.dataset.tilt = '0'
  point('pointermove', 100, 100)
  resting()
})

check('Cancellation and window blur clear tilt immediately after movement', async t => {
  const { w, card, point, frame, resting } = cardPage(t)
  for (const type of ['pointercancel', 'blur']) {
    point('pointerenter', 200, 200)
    await frame()
    assert.ok(card.classList.contains('tilting'))
    point('pointermove', 760, 450)
    if (type === 'blur') w.dispatchEvent(new w.Event('blur'))
    else point(type, 760, 450)
    await frame()
    resting()
  }
})

for (const [device, reduced] of [['touch', false], ['mouse', true]]) {
  check('The card stays still with ' + (reduced ? 'reduced motion' : 'touch input'), async t => {
    const { point, frame, resting } = cardPage(t, reduced)
    point('pointerenter', 200, 200, device)
    point('pointermove', 700, 420, device)
    await frame()
    resting()
  })
}
