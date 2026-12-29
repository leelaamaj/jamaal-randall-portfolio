// Model HTMLMediaElement's separate play promise, metadata and queued events.
// All media and user actions stay inside the simulated DOM.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { setImmediate as settle } from 'node:timers/promises'

const require = createRequire(import.meta.url)
let jsdom
try {
  jsdom = require.resolve(process.env.JSDOM_PATH || 'jsdom')
} catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') throw err
}
const hasRecording = existsSync(new URL('../dist/media/jazzman.mp3',import.meta.url))
const check = (name, run) => test(name, { skip: !hasRecording ? 'No local song supplied' : !jsdom && 'Optional jsdom unavailable' }, run)
const read = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8')

function session(t) {
  const { JSDOM, VirtualConsole } = require(jsdom)
  const errors = []
  const log = new VirtualConsole().on('jsdomError', e => errors.push(e.message))
  const { window: w } = new JSDOM(read('index.html'), {
    url: 'https://example.test/', runScripts: 'outside-only', virtualConsole: log
  })
  t.after(() => { w.close(); assert.deepEqual(errors, []) })
  const $ = selector => w.document.querySelector(selector)
  w.fetch = w.XMLHttpRequest.prototype.send = () => { errors.push('unexpected request') }
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }

  const track = $('#track')
  const emit = name => track.dispatchEvent(new w.Event(name))
  const plays = []
  let ready = false, paused = true, position = 0
  const duration = 192.472
  Object.defineProperties(track, {
    readyState: { get: () => ready ? 4 : 0 },
    paused: { get: () => paused },
    ended: { get: () => ready && position >= duration },
    duration: { get: () => ready ? duration : NaN },
    currentTime: { get: () => position, set: n => { position = n } }
  })
  track.play = () => {
    paused = false
    emit('play')
    const promise = Promise.withResolvers()
    plays.push(promise)
    return promise.promise
  }
  track.pause = () => { paused = true; emit('pause') }
  track.load = () => { ready = false; position = 0 }
  const metadata = () => { ready = true; emit('loadedmetadata') }
  const seek = (n, target = '#progress') => {
    const el = $(target)
    el.value = String(n)
    el.dispatchEvent(new w.Event('input', { bubbles: true }))
  }
  const labels = action => {
    for (const label of w.document.querySelectorAll('[data-action]')) {
      assert.equal(label.textContent, action)
    }
  }
  w.eval(read('client.js'))
  return { w, $, track, plays, emit, seek, labels, metadata, toggle: () => $('.player [data-play]').click() }
}

check('The last seek wins during a slow start, even across 100 quick play/pause pairs', async t => {
  const { $, plays, track, toggle, seek, emit, metadata, labels } = session(t)
  for (let i = 0; i < 100; i++) {
    toggle()
    seek((i * 17) % 192)
    toggle()
    assert.ok(track.paused)
  }
  toggle()
  seek(152)
  emit('timeupdate')
  assert.equal($('#progress').valueAsNumber, 152)
  metadata()
  assert.equal(track.currentTime, 152)
  assert.equal(plays.length, 101)
  plays.at(-1).resolve()
  for (const p of plays.slice(0, -1).reverse()) p.reject(new Error('interrupted'))
  emit('pause') // A delayed event from an earlier press.
  await settle()
  assert.equal($('[data-player-error]').hidden, true)
  assert.ok(!track.paused)
  labels('Pause')
})

check('All samples scrub in both directions, with no accidental starts across three replays', async t => {
  const { $, track, plays, seek, metadata, labels, emit } = session(t)
  $('[data-record]').click()
  for (let pass = 0; pass < 4; pass++) {
    $('#song [data-play]').click()
    if (!pass) metadata()
    plays.at(-1).resolve()
    assert.equal(track.currentTime, 0)
    for (let n = 0; n <= 192; n++) {
      const second = pass % 2 ? 192 - n : n
      seek(second, '#time')
      emit('timeupdate')
      assert.equal(track.currentTime, second)
      assert.equal($('#progress').valueAsNumber, second)
      const expectedCue = second < 13 ? '0' : second < 152 ? '13' : '152'
      assert.equal($('[data-cue][aria-pressed="true"]').dataset.cue, expectedCue)
      assert.equal($('#elapsed').textContent, $('#stamp').textContent)
    }
    track.currentTime = track.duration
    track.pause()
    emit('ended')
    labels('Replay')
    assert.equal($('#elapsed').textContent, '3:12')
    await settle()
    assert.equal(plays.length, pass + 1)
  }
})

check('A queued ended event cannot overwrite a newer seek and play', async t => {
  const { track, plays, emit, metadata, toggle, seek, labels, $ } = session(t)
  toggle()
  metadata()
  plays[0].resolve()
  track.currentTime = track.duration
  track.pause()
  seek(70)
  toggle()
  plays[1].resolve()
  emit('ended') // Already queued by the previous run before the seek.
  await settle()
  assert.ok(!track.paused)
  assert.equal($('#progress').valueAsNumber, 70)
  labels('Pause')
})

check('Detached player ignores stale events and pending promises after a route change', async t => {
  const { w, $, track, plays, metadata, emit } = session(t)
  $('[data-record]').click()
  $('#song [data-play]').click()
  metadata()
  const next = new w.DOMParser().parseFromString(read('engineering/index.html'), 'text/html')
  w.document.body.replaceChildren(...next.body.childNodes)
  w.setupPortfolio()
  assert.ok(track.paused)
  assert.equal(track.hasAttribute('src'), false)
  assert.equal($('#track'), null)
  plays[0].reject(new Error('interrupted by navigation'))
  for (const name of ['loadedmetadata', 'play', 'timeupdate', 'ended', 'error']) emit(name)
  await settle()
  assert.equal(plays.length, 1)
  assert.equal($('#projects').id, 'projects')
})
