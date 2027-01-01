// Verify the visitor's first click against the production HTML without fetching media.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setImmediate as settle } from 'node:timers/promises'
import { check, read } from './audio.test.mjs'

const require = createRequire(import.meta.url)

function recording(t, route = '/', phone = false) {
  const { JSDOM, VirtualConsole } = require(process.env.JSDOM_PATH || 'jsdom')
  const errors = [], starts = []
  const { window: w } = new JSDOM(read(route.slice(1) + 'index.html'), {
    url: 'https://example.test' + route, runScripts: 'outside-only',
    virtualConsole: new VirtualConsole().on('jsdomError', e => errors.push(e.message))
  })
  t.after(() => { w.close(); assert.deepEqual(errors, []) })
  const phoneQuery = Object.assign(new w.EventTarget(), { matches: phone })
  w.matchMedia = query => query === '(max-width: 700px)' ? phoneQuery :
    { matches: false, addEventListener() {}, removeEventListener() {} }
  w.fetch = w.XMLHttpRequest.prototype.send = () => errors.push('Unexpected network request')
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }
  const $ = selector => w.document.querySelector(selector)
  const noStream = () => assert.equal($('iframe,script[data-soundcloud],script[src*="soundcloud.com"]'), null)
  const labels = action => {
    assert.equal($(phoneQuery.matches ? '.signature [data-action]' : '.player [data-action]').textContent, action)
    assert.equal($('#song [data-action]').textContent, action)
  }
  const toggle = () => $(phoneQuery.matches ? '.signature [data-play]' : '.player [data-play]').click()

  // Leave play() unresolved until the test supplies an actual media event.
  const proto = w.HTMLMediaElement.prototype
  proto.play = function () {
    const pending = Promise.withResolvers()
    Object.defineProperties(this, {
      paused: { value: false, writable: true, configurable: true },
      ended: { value: false, writable: true, configurable: true },
      readyState: { value: this.readyState, writable: true, configurable: true }
    })
    const emit = name => this.dispatchEvent(new w.Event(name))
    const playing = () => {
      if (!this.readyState) {
        this.readyState = 1
        emit('loadedmetadata')
      }
      emit('playing')
      pending.resolve()
    }
    starts.push({ track: this, emit, playing, reject: pending.reject })
    return pending.promise
  }
  proto.pause = function () {
    if (this.paused) return
    this.paused = true
    this.dispatchEvent(new w.Event('pause'))
  }
  proto.load = () => {}
  w.eval(read('client.js'))
  noStream()
  labels('Play')
  assert.equal(starts.length, 0)
  return { w, $, toggle, labels, starts, noStream, phoneQuery }
}

check('The period and desktop player share the same button and recording across resizes', t => {
  const { w, $, toggle, labels, starts, noStream, phoneQuery } = recording(t, '/', true)
  const dot = $('.signature [data-play]')
  assert.equal(dot.previousElementSibling, $('#name'))
  assert.equal($('.mini [data-play]'), null)
  assert.equal($('.dot-options'), null)
  assert.equal($('.card-top .mail').getAttribute('href'), 'mailto:leealday@gmail.com')
  dot.focus()
  toggle()
  labels('Cancel')
  const { track, playing } = starts[0]
  playing()
  labels('Pause')
  assert.equal(track.src, 'https://example.test/media/jazzman.mp3')
  assert.ok($('.portrait-ring').classList.contains('turning'))
  for (const phone of [false, true]) {
    phoneQuery.matches = phone
    phoneQuery.dispatchEvent(new w.Event('change'))
    assert.equal($(phone ? '.signature [data-play]' : '.mini [data-play]'), dot)
    assert.equal(w.document.activeElement, dot)
    assert.equal(starts.length, 1)
    assert.equal(track.paused, false)
    labels('Pause')
  }
  toggle()
  labels('Play')
  assert.equal(track.paused, true)
  noStream()
})

for (const route of ['/', '/jazzman/']) {
  check('Play starts the recording in the click handler and shares one timeline on ' + route, t => {
    const { $, w, toggle, labels, starts, noStream } = recording(t, route)
    $('[data-record]').click()
    $('[data-cue="13"]').click()
    assert.equal(starts.length, 0)
    $('#song [data-play]').click()
    assert.equal(starts.length, 1)
    const { track, playing, emit } = starts[0]
    assert.equal(track.src, 'https://example.test/media/jazzman.mp3')
    playing()
    labels('Pause')
    assert.equal(track.currentTime, 13)
    track.currentTime = 70.8
    emit('timeupdate')
    assert.equal($('#elapsed').textContent, '1:10')
    assert.equal($('#stamp').textContent, '1:10')
    $('#time').value = '32'
    $('#time').dispatchEvent(new w.Event('input', { bubbles: true }))
    assert.equal(track.currentTime, 32)
    assert.equal($('#progress').valueAsNumber, 32)
    $('#song [data-close]').click()
    assert.equal(track.paused, true)
    labels('Play')
    toggle()
    starts[1].playing()
    assert.equal(starts[1].track.currentTime, 32)
    labels('Pause')
    toggle()
    assert.equal(starts[1].track.paused, true)
    labels('Play')
    toggle()
    const last = starts[2]
    last.playing()
    last.track.ended = last.track.paused = true
    last.emit('ended')
    labels('Replay')
    assert.equal($('#elapsed').textContent, '3:12')
    toggle()
    starts[3].playing()
    assert.equal(starts[3].track.currentTime, 0)
    labels('Pause')
    w.dispatchEvent(new w.Event('pagehide'))
    assert.equal(starts[3].track.paused, true)
    noStream()
  })
}

check('The recording continues through Work and About without a second play', async t => {
  const { w, $, toggle, starts, labels, noStream } = recording(t)
  toggle()
  const { track, emit, playing } = starts[0]
  playing()
  track.currentTime = 42
  emit('timeupdate')
  for (const face of ['work', 'about', 'main']) {
    const changed = new Promise(resolve => w.addEventListener('hashchange', resolve, { once: true }))
    w.location.hash = face
    await changed
    assert.equal(starts.length, 1)
    assert.equal(track.paused, false)
    assert.equal($('#elapsed').textContent, '0:42')
    assert.ok($('.portrait-ring').classList.contains('turning'))
    labels('Pause')
    noStream()
  }
})

check('Cancelling a pending recording ignores the late play rejection', async t => {
  const { w, $, toggle, starts, labels, noStream } = recording(t)
  toggle()
  labels('Cancel')
  toggle()
  assert.equal(starts[0].track.paused, true)
  starts[0].reject(new w.DOMException('Interrupted', 'AbortError'))
  await settle()
  labels('Play')
  assert.equal($('.player [data-player-error]').hidden, true)
  assert.equal(starts.length, 1)
  noStream()
})

check('Recording failure offers a direct track link and an opt-in SoundCloud player', async t => {
  const { $, toggle, starts, noStream } = recording(t)
  toggle()
  const { track, emit, reject } = starts[0]
  Object.defineProperty(track, 'error', { value: { code: 4 } })
  emit('error')
  reject(new Error('Source unavailable'))
  await settle()
  noStream()
  const status = $('.player [data-player-error]')
  assert.equal(status.closest('[hidden]'), null)
  assert.ok(status.querySelector('a[href="https://soundcloud.com/leelaamajwolfe/jazzman"]'))
  const retry = status.querySelector('button[data-stream-retry]')
  assert.ok(retry && !retry.disabled)
  retry.click()
  assert.equal($('script[data-soundcloud]').src, 'https://w.soundcloud.com/player/api.js')
  assert.equal(starts.length, 1)
  assert.equal(track.paused, true)
})
