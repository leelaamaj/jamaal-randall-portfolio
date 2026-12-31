// Simulate the documented SoundCloud Widget events. No external resources are loaded.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
export const check = (name, run) => test(name, { skip: !jsdom && 'Optional jsdom unavailable' }, run)
export const read = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8')

export function player(t, route = '/', withApi = true) {
  const { JSDOM, VirtualConsole } = require(jsdom)
  const errors = []
  const log = new VirtualConsole().on('jsdomError', error => errors.push(error.message))
  const { window: w } = new JSDOM(read(route.slice(1) + 'index.html'), {
    url: 'https://example.test' + route, runScripts: 'outside-only', virtualConsole: log
  })
  t.after(() => { w.close(); assert.deepEqual(errors, []) })
  const all = sel => [...w.document.querySelectorAll(sel)]
  const $ = sel => {
    const el = w.document.querySelector(sel)
    assert.ok(el, route + ' missing ' + sel)
    return el
  }
  w.fetch = w.XMLHttpRequest.prototype.send = () => errors.push('Unexpected network request')
  // Exercise the fallback when native recording playback is unavailable.
  w.Audio = undefined
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }
  const instances = [], plays = [], seeks = []
  function Widget(frame) {
    const handlers = new Map()
    const widget = {
      frame, paused: true,
      bind(name, fn) { handlers.set(name, fn) },
      unbind(name) { handlers.delete(name) },
      play() { plays.push(widget) },
      pause() { widget.paused = true },
      isPaused(cb) { cb(widget.paused) },
      seekTo(ms) { seeks.push(ms) },
      emit(name, currentPosition) {
        if (name === 'PLAY') widget.paused = false
        if (['PAUSE','ERROR','FINISH'].includes(name)) widget.paused = true
        handlers.get(Widget.Events[name])?.({ currentPosition })
      },
      queued(name) { return handlers.get(Widget.Events[name]) }
    }
    instances.push(widget)
    return widget
  }
  Widget.Events = Object.fromEntries(['READY','PLAY','PLAY_PROGRESS','SEEK','PAUSE','FINISH','ERROR'].map(e=>[e,e.toLowerCase()]))
  if (withApi) w.SC = { Widget }
  const seek = (n, selector = '#progress') => {
    const el = $(selector)
    assert.equal(el.type, 'range')
    el.value = String(n)
    el.dispatchEvent(new w.Event('input', { bubbles: true }))
  }
  const labels = action => {
    const buttons = all('[data-play]')
    assert.equal(buttons.length, 2)
    for (const el of buttons) {
      assert.match(el.getAttribute('aria-label') || el.textContent, new RegExp('^' + action, 'i'))
      assert.equal(el.querySelector('[data-action]').textContent, action)
      assert.equal(el.getAttribute('aria-busy') === 'true', action === 'Cancel')
    }
  }
  w.eval(read('client.js'))
  assert.equal(all('iframe, audio, script[src*="soundcloud.com"]').length, 0)
  assert.equal(plays.length, 0)
  labels('Play')
  return { w, $, all, labels, plays, seeks, seek, instances, Widget, toggle: () => $('.player [data-play]').click() }
}

function checkWidget(frame) {
  const src = new URL(frame.src)
  assert.equal(src.origin, 'https://w.soundcloud.com')
  assert.equal(src.searchParams.get('url'), 'https://api.soundcloud.com/tracks/2087883936')
  for (const name of ['download', 'auto_play']) assert.equal(src.searchParams.get(name), 'false')
}

function checkFallback({ all, $, labels }) {
  assert.equal(all('iframe').length, 1)
  checkWidget($('.player iframe'))
  assert.ok(!$('.player iframe').closest('[hidden]'))
  const status = $('.player [data-player-error]')
  assert.ok(!status.hidden && status.textContent.trim())
  assert.ok(status.querySelector('a[href="https://soundcloud.com/leelaamajwolfe/jazzman"]'))
  assert.equal(all('audio, a[href*=".mp3"], a[href^="data:audio/"]').length, 0)
  labels('Play')
}

// The stress suite imports the same harness, without registering these tests twice.
if (import.meta.main) {
  async function navigate(w, action, hash) {
    const changed = new Promise(resolve => w.addEventListener('hashchange', resolve, { once: true }))
    action()
    await changed
    assert.equal(w.location.hash, hash)
  }
  function expectFace({ $, all }, id) {
    assert.deepEqual(all('.faces [data-face]:not([hidden])').map(el => el.id), [id])
    assert.equal($('.go-home').hidden, id === 'identity')
    assert.equal($('.player').closest('[hidden]'), null)
  }
  check('Work, About and Back to card keep one face visible and the same song playing', async t => {
    const controls = player(t)
    const { w, $, toggle, instances, plays, labels } = controls
    expectFace(controls, 'identity')
    toggle()
    const widget = instances[0]
    widget.emit('READY')
    widget.emit('PLAY')
    widget.emit('PLAY_PROGRESS', 42000)
    for (const [link, hash, face] of [
      ['.view-work', '#work', 'work'],
      ['#work a[href="#about"]', '#about', 'about'],
      ['.go-home', '#main', 'identity']
    ]) {
      await navigate(w, () => $(link).click(), hash)
      expectFace(controls, face)
      assert.equal($('.player iframe'), widget.frame)
      assert.equal(widget.paused, false)
      assert.equal(plays.length, 1)
      assert.equal($('#progress').valueAsNumber, 42)
      labels('Pause')
    }
    widget.emit('PLAY_PROGRESS', 43000)
    assert.equal($('#elapsed').textContent, '0:43')
  })
  check('Escape closes listening options before returning from Work to the card', async t => {
    const controls = player(t)
    const { w, $, all } = controls
    const escape = () => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }))
    await navigate(w, () => $('.view-work').click(), '#work')
    const summary = $('.services > summary')
    summary.click()
    assert.equal($('.services').open, true)
    assert.equal(all('.services .platforms a').length, 8)
    $('.services .platforms a').focus()
    escape()
    assert.equal($('.services').open, false)
    assert.equal(w.document.activeElement, summary)
    expectFace(controls, 'work')
    await navigate(w, escape, '#main')
    expectFace(controls, 'identity')
    assert.equal(w.document.activeElement, $('.view-work'))
    assert.equal(all('iframe, audio, script[data-soundcloud]').length, 0)
  })
  check('Legacy bookmarks focus About or the email on the front of the card', async t => {
    const controls = player(t)
    const { w, $ } = controls
    for (const [hash, face, target] of [
      ['#experience', 'about', '#about'],
      ['#offers', 'identity', 'a.mail'],
      ['#work', 'work', '#work'],
      ['#contact', 'identity', 'a.mail']
    ]) {
      await navigate(w, () => { w.location.hash = hash }, hash)
      expectFace(controls, face)
      if (hash === '#experience') assert.equal($(hash).closest('[hidden]'), null)
      assert.equal($(target).closest('[hidden]'), null)
      assert.equal(w.document.activeElement, $(target))
    }
  })
  for (const route of ['/', '/jazzman/']) {
    check('Streaming is opt-in and both controls share a timeline on ' + route, async t => {
      const { $, all, labels, instances, plays, seeks, seek, toggle } = player(t, route)
      $('[data-record]').click()
      $('[data-cue="13"]').click()
      assert.equal($('#progress').valueAsNumber, 13)
      assert.equal(all('iframe, audio, script[src*="soundcloud.com"]').length, 0)
      $('#song [data-play]').click()
      await settle()
      assert.equal(all('iframe').length, 1)
      checkWidget($('iframe'))
      labels('Cancel')
      assert.equal(plays.length, 0)
      const widget = instances.at(-1)
      widget.emit('READY')
      assert.equal(plays.length, 1)
      labels('Cancel')
      widget.emit('PLAY')
      assert.equal(seeks.at(-1), 13000)
      labels('Pause')
      widget.emit('PLAY_PROGRESS', 70000)
      assert.equal($('#time').valueAsNumber, 70)
      assert.equal($('#progress').valueAsNumber, 70)
      assert.equal($('#stamp').textContent, '1:10')
      seek(32, '#time')
      assert.equal(seeks.at(-1), 32000)
      assert.equal($('#progress').valueAsNumber, 32)
      assert.equal($('#progress').getAttribute('aria-valuetext'), '0:32 of 3:12')
      $('#song [data-close]').click()
      assert.ok(widget.paused || !widget.frame.isConnected)
      labels('Play')
      seek(15)
      assert.equal(plays.length, 1)
      toggle()
      await settle()
      const current = instances.at(-1)
      if (current !== widget) current.emit('READY')
      current.emit('PLAY')
      labels('Pause')
      $('[data-record]').click()
      assert.equal($('#time').valueAsNumber, 15)
      assert.equal(plays.length, 2)
      $('#song').close() // Escape triggers the same native close event.
      assert.ok(current.paused || !current.frame.isConnected)
      assert.equal(plays.length, 2)
    })
  }
  check('End, pause and navigation never start a new play on their own', async t => {
    const { w, toggle, instances, plays, labels, $ } = player(t)
    toggle()
    await settle()
    const widget = instances.at(-1)
    widget.emit('READY')
    widget.emit('PLAY')
    widget.emit('PLAY_PROGRESS', 192000)
    widget.emit('FINISH')
    assert.equal(plays.length, 1)
    labels('Replay')
    toggle()
    await settle()
    const next = instances.at(-1)
    if (next !== widget) next.emit('READY')
    next.emit('PLAY')
    assert.equal($('#progress').valueAsNumber, 0)
    assert.equal(plays.length, 2)
    toggle()
    assert.ok(next.paused || !next.frame.isConnected)
    w.dispatchEvent(new w.Event('pagehide'))
    w.dispatchEvent(new w.Event('pageshow'))
    await settle()
    assert.equal(plays.length, 2)
    labels('Play')
  })
  check('A provider error leaves direct streaming links and no downloadable audio', async t => {
    const { toggle, instances, all, plays, $ } = player(t)
    toggle()
    await settle()
    const widget = instances.at(-1)
    widget.emit('READY')
    widget.emit('ERROR')
    await settle()
    assert.equal(plays.length, 1)
    assert.ok(all('[data-player-error]').some(el => !el.closest('[hidden],dialog:not([open])') && el.textContent.trim()))
    assert.equal(all('audio, a[href*=".mp3"], a[href^="data:audio/"]').length, 0)
    assert.ok($('a[href*="open.spotify.com/track/2qTCBDQrQHYWhCAJcjznpC"]'))
    assert.ok($('a[href*="music.apple.com/"][href*="1813529685"]'))
  })
  check('A delayed SDK attaches only to the latest request and never autoplays', async t => {
    const { w, $, all, toggle, Widget, instances, plays, labels } = player(t, '/', false)
    toggle()
    labels('Cancel')
    assert.equal(all('iframe').length, 0)
    const script = $('script[data-soundcloud]')
    assert.equal(script.src, 'https://w.soundcloud.com/player/api.js')
    toggle() // Cancel while the script is still loading.
    labels('Play')
    toggle()
    assert.equal(all('script[data-soundcloud]').length, 1)
    assert.equal(all('iframe').length, 0)
    w.SC = { Widget }
    $('script[data-soundcloud]').dispatchEvent(new w.Event('load'))
    await settle()
    assert.equal(instances.length, 1)
    assert.equal(instances[0].frame, $('iframe'))
    assert.equal(plays.length, 0)
    instances[0].emit('READY')
    instances[0].emit('READY')
    assert.equal(plays.length, 1)
    instances[0].emit('PLAY')
    w.dispatchEvent(new w.Event('pagehide'))
    assert.equal(all('iframe').length, 0)
    w.dispatchEvent(new w.Event('pageshow'))
    await settle()
    assert.equal(plays.length, 1)
  })
  check('A blocked SDK leaves the native player, eight listening destinations and an explicit retry', async t => {
    const controls = player(t, '/', false)
    const { w, $, all, toggle, plays, instances, labels, Widget } = controls
    toggle()
    const script = $('script[data-soundcloud]')
    script.dispatchEvent(new w.Event('error'))
    await settle()
    checkFallback(controls)
    assert.equal(all('script[data-soundcloud]').length, 0)
    assert.equal(plays.length, 0)
    assert.equal(instances.length, 0)
    const links = all('.platforms a')
    assert.equal(new Set(links.map(a => a.href)).size, 8)
    for (const link of links) {
      assert.equal(link.protocol, 'https:')
      assert.ok(!link.hasAttribute('download'))
    }
    toggle()
    labels('Cancel')
    assert.notEqual($('script[data-soundcloud]'), script)
    assert.equal(all('iframe').length, 0)
    w.SC = { Widget }
    $('script[data-soundcloud]').dispatchEvent(new w.Event('load'))
    await settle()
    assert.equal(all('iframe').length, 1)
    assert.equal(instances.length, 1)
    instances[0].emit('READY')
    assert.equal(plays.length, 1)
    instances[0].emit('PLAY')
    labels('Pause')
  })
  check('A throwing widget constructor keeps the native player available until retry', async t => {
    const controls = player(t)
    const { w, Widget, instances, toggle, all, plays, labels } = controls
    w.SC.Widget = () => { throw new Error('Cannot attach to frame') }
    toggle()
    await settle()
    checkFallback(controls)
    assert.equal(plays.length, 0)
    w.SC.Widget = Widget
    toggle()
    await settle()
    assert.equal(all('iframe').length, 1)
    assert.equal(instances.length, 1)
    instances[0].emit('READY')
    instances[0].emit('PLAY')
    assert.equal(plays.length, 1)
    labels('Pause')
  })
}
