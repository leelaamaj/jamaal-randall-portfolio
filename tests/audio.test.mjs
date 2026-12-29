// Exercise the production player without opening a network connection or a sound device.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { setImmediate as settle } from 'node:timers/promises'

const require = createRequire(import.meta.url)
let jsdom
try {
  jsdom = require.resolve(process.env.JSDOM_PATH || 'jsdom')
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error
}
const hasRecording = existsSync(new URL('../dist/media/jazzman.mp3',import.meta.url))
const check = (name, run) => test(name, { skip: !hasRecording ? 'No local song supplied' : !jsdom && 'Optional jsdom unavailable' }, run)
const read = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8')

async function player(t, path = '/', blocked = false) {
  const { JSDOM, VirtualConsole } = require(jsdom)
  const errors = []
  const log = new VirtualConsole().on('jsdomError', error => errors.push(error.message))
  const { window: w } = new JSDOM(read(path.slice(1) + 'index.html'), {
    url: 'https://example.test' + path, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: log
  })
  t.after(() => { w.close(); assert.deepEqual(errors, []) })
  const all = sel => [...w.document.querySelectorAll(sel)]
  const $ = sel => {
    const el = w.document.querySelector(sel)
    assert.ok(el, path + ' missing ' + sel)
    return el
  }
  w.fetch = w.XMLHttpRequest.prototype.send = () => errors.push('Unexpected network request')
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }

  assert.equal(all('audio').length, 1)
  const track = $('audio#track')
  assert.equal(track.preload, 'none')
  assert.equal(track.dataset.src, '/media/jazzman.mp3')
  assert.equal(track.autoplay, false)
  assert.equal(track.hasAttribute('src'), false)
  assert.equal(track.querySelector('source[src]'), null)
  const duration = 192.472
  const starts = []
  const emit = name => track.dispatchEvent(new w.Event(name))
  let paused = true, position = 0, loaded = false
  Object.defineProperties(track, {
    paused: { get: () => paused },
    currentTime: { get: () => position, set: value => { position = Number(value) } },
    ended: { get: () => position >= duration },
    duration: { get: () => loaded ? duration : NaN },
    readyState: { get: () => loaded ? 4 : 0 }
  })
  track.load = () => {}
  track.play = async () => {
    starts.push(track.src)
    if (blocked) throw new w.DOMException('Playback blocked', 'NotAllowedError')
    if (!loaded) { loaded = true; emit('loadedmetadata') }
    if (track.ended) position = 0
    paused = false
    emit('play')
    emit('playing')
  }
  track.pause = () => {
    if (paused) return
    paused = true
    emit('pause')
  }
  const seek = (name, second) => {
    const el = $(name)
    el.value = String(second)
    el.dispatchEvent(new w.Event('input', { bubbles: true }))
  }
  const labels = pattern => {
    for (const el of all('[data-play]')) assert.match(el.getAttribute('aria-label') || el.textContent, pattern)
  }
  w.eval(read('client.js'))
  await settle()
  const inline = all('[data-play]').find(el => !el.closest('#song'))
  assert.ok(inline, 'An inline play button is required')
  assert.equal(starts.length, 0)
  assert.equal(track.hasAttribute('src'), false)
  labels(/play/i)
  return { w, $, all, inline, dialog: $('#song [data-play]'), labels, starts, track, seek, emit }
}

for (const route of ['/', '/jazzman/']) {
  check('Audio is opt-in and both controls share one timeline on ' + route, async t => {
    const { $, inline, dialog, labels, starts, track, seek, emit } = await player(t, route)
    $('[data-record]').click()
    $('[data-cue="13"]').click()
    assert.equal($('#progress').valueAsNumber, 13)
    assert.equal(starts.length, 0)
    assert.equal(track.hasAttribute('src'), false)
    dialog.click()
    await settle()
    assert.deepEqual(starts, ['https://example.test/media/jazzman.mp3'])
    assert.equal(track.currentTime, 13)
    labels(/pause/i)
    track.currentTime = 70
    emit('timeupdate')
    assert.equal($('#time').valueAsNumber, 70)
    assert.equal($('#progress').valueAsNumber, 70)
    assert.equal($('#stamp').textContent, '1:10')
    seek('#time', 32)
    assert.equal(track.currentTime, 32)
    assert.equal($('#progress').valueAsNumber, 32)
    $('#song [data-close]').click()
    assert.ok(track.paused)
    labels(/play/i)
    seek('#progress', 15)
    assert.equal(track.currentTime, 15)
    assert.equal(starts.length, 1)
    inline.click()
    await settle()
    labels(/pause/i)
    $('[data-record]').click()
    assert.equal($('#time').valueAsNumber, 15)
    assert.equal(starts.length, 2)
    $('#song').close() // Native Escape and the close button both fire the dialog close event.
    assert.ok(track.paused)
    assert.equal(starts.length, 2)
  })
}

check('End, pause and navigation never start a new play on their own', async t => {
  const { w, inline, track, emit, labels, starts } = await player(t)
  inline.click()
  await settle()
  track.currentTime = track.duration
  emit('timeupdate')
  track.pause()
  emit('ended')
  await settle()
  assert.equal(starts.length, 1)
  labels(/replay/i)
  inline.click()
  await settle()
  assert.equal(track.currentTime, 0)
  assert.equal(starts.length, 2)
  inline.click()
  assert.ok(track.paused)
  w.dispatchEvent(new w.Event('pagehide'))
  w.dispatchEvent(new w.Event('pageshow'))
  await settle()
  assert.equal(starts.length, 2)
  assert.ok(track.paused)
})

check('A rejected play gives feedback and never retries automatically', async t => {
  const { inline, all, starts, track } = await player(t, '/', true)
  inline.click()
  await settle()
  assert.equal(starts.length, 1)
  assert.ok(track.paused)
  assert.ok(all('[data-player-error]').some(el => !el.closest('[hidden],dialog:not([open])') && el.textContent.trim()))
})
