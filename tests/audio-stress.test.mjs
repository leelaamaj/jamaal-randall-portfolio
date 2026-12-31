import assert from 'node:assert/strict'
import { setImmediate as settle } from 'node:timers/promises'
import { check, player, read } from './audio.test.mjs'

check('100 quick play/cancel pairs cannot queue a surprise start during a slow load', async t => {
  const { $, plays, instances, seeks, toggle, seek, labels, all } = player(t)
  for (let i = 0; i < 100; i++) {
    toggle()
    seek((i * 17) % 192)
    labels('Cancel')
    toggle()
    labels('Play')
    assert.ok(all('iframe').length <= 1)
  }
  await settle()
  for (const widget of instances) widget.emit('READY')
  assert.equal(plays.length, 0)
  labels('Play')
  const previous = instances.at(-1)
  toggle()
  seek(152)
  await settle()
  const widget = instances.at(-1)
  if (widget !== previous) widget.emit('READY')
  widget.emit('PLAY')
  assert.equal($('#progress').valueAsNumber, 152)
  assert.equal(seeks.at(-1), 152000)
  assert.equal(plays.length, 1)
  labels('Pause')
})

check('Early PAUSE events do not erase a pending request or disarm its timeout', async t => {
  const { w, instances, toggle, labels, plays, seeks, seek } = player(t)
  // Track the startup watchdog without waiting for a real network timeout.
  const timers = new Set()
  const start = w.setTimeout.bind(w), stop = w.clearTimeout.bind(w)
  w.setTimeout = (fn, ms, ...args) => {
    const id = start(fn, ms, ...args)
    if (ms >= 1000) timers.add(id)
    return id
  }
  w.clearTimeout = id => { timers.delete(id); stop(id) }
  toggle()
  const widget = instances[0]
  seek(13)
  widget.emit('PAUSE')
  labels('Cancel')
  assert.ok(timers.size)
  assert.equal(plays.length, 0)
  widget.emit('READY')
  assert.equal(plays.length, 1)
  assert.equal(seeks.at(-1), 13000)
  widget.emit('PAUSE')
  labels('Cancel')
  assert.ok(timers.size)
  widget.emit('PLAY')
  labels('Pause')
  assert.equal(timers.size, 0)
  widget.emit('PAUSE')
  labels('Play')
  assert.equal(plays.length, 1)
})

function checkListeningLinks(status) {
  assert.equal(status.closest('[hidden],dialog:not([open])'), null)
  for (const href of [
    'https://soundcloud.com/leelaamajwolfe/jazzman',
    'https://open.spotify.com/track/2qTCBDQrQHYWhCAJcjznpC',
    'https://music.apple.com/us/album/jazzman/1813529685?i=1813529686'
  ]) {
    const link = status.querySelector('a[href="' + href + '"]')
    assert.ok(link?.textContent.trim(), 'Missing listening link for ' + href)
    assert.equal(link.closest('[hidden]'), null)
  }
}

for (const action of ['play', 'cancel']) {
  check('A 1.5s stall after READY reveals the existing player and clears help on ' + action, t => {
    const { w, $, all, toggle, instances, labels, plays } = player(t)
    const timers = new Map()
    let id = 0
    w.setTimeout = (fn, ms) => { timers.set(++id, { fn, ms }); return id }
    w.clearTimeout = key => timers.delete(key)
    toggle()
    const widget = instances[0]
    widget.emit('READY')
    const status = $('.player [data-player-error]')
    assert.ok(status.hidden)
    const help = [...timers].find(([, timer]) => timer.ms === 1500)
    assert.ok(help, 'Expected a short timer for native playback help')
    timers.delete(help[0])
    help[1].fn()
    labels('Cancel')
    assert.equal(all('iframe').length, 1)
    assert.equal($('.player [data-widget] iframe'), widget.frame)
    assert.equal(widget.frame.closest('[hidden]'), null)
    checkListeningLinks(status)
    if (action === 'play') {
      widget.emit('PLAY')
      labels('Pause')
      assert.equal($('.player iframe'), widget.frame)
    } else {
      toggle()
      labels('Play')
      assert.equal(all('iframe').length, 0)
    }
    assert.equal(plays.length, 1)
    assert.ok(all('[data-player-error]').every(el => el.hidden))
    assert.equal(timers.size, 0)
  })
}

check('A failed SDK offers direct SoundCloud, Spotify and Apple Music links', t => {
  const { w, $, toggle, labels } = player(t, '/', false)
  toggle()
  $('script[data-soundcloud]').dispatchEvent(new w.Event('error'))
  labels('Play')
  checkListeningLinks($('.player [data-player-error]'))
})

for (const event of ['load', 'error']) {
  check('Cancellation before SDK ' + event + ' leaves the page silent', async t => {
    const { w, $, all, Widget, instances, toggle, labels, plays } = player(t, '/', false)
    toggle()
    const script = $('script[data-soundcloud]')
    labels('Cancel')
    toggle()
    if (event === 'load') w.SC = { Widget }
    script.dispatchEvent(new w.Event(event))
    await settle()
    labels('Play')
    assert.equal(all('iframe, audio').length, 0)
    assert.equal(plays.length, 0)
    assert.equal(instances.length, 0)
    assert.ok(all('[data-player-error]').every(el => el.hidden))
  })
}

check('772 seeks in both directions keep the waveform, needle and cues together', async t => {
  const { $, plays, instances, seek, seeks, labels } = player(t)
  $('[data-record]').click()
  let last
  for (let pass = 0; pass < 4; pass++) {
    $('#song [data-play]').click()
    await settle()
    const widget = instances.at(-1)
    if (widget !== last) widget.emit('READY')
    last = widget
    widget.emit('PLAY')
    for (let n = 0; n <= 192; n++) {
      const second = pass % 2 ? 192 - n : n
      seek(second, '#time')
      widget.emit('SEEK', second * 1000)
      assert.equal(seeks.at(-1), second * 1000)
      assert.equal($('#progress').valueAsNumber, second)
      const expected = second < 13 ? '0' : second < 152 ? '13' : '152'
      assert.equal($('[data-cue][aria-pressed="true"]').dataset.cue, expected)
      assert.equal($('#elapsed').textContent, $('#stamp').textContent)
    }
    widget.emit('PLAY_PROGRESS', 192000)
    widget.emit('FINISH')
    labels('Replay')
    assert.equal($('#elapsed').textContent, '3:12')
    await settle()
    assert.equal(plays.length, pass + 1)
  }
})

for (const ready of [false, true]) {
  check('Stale widget events are harmless after navigation ' + (ready ? 'during playback' : 'while loading'), async t => {
    const { w, $, instances, plays, toggle } = player(t)
    toggle()
    await settle()
    const widget = instances.at(-1)
    if (ready) { widget.emit('READY'); widget.emit('PLAY') }
    const pending = ['READY','PLAY','PLAY_PROGRESS','FINISH','ERROR'].map(name => widget.queued(name)).filter(Boolean)
    const next = new w.DOMParser().parseFromString(read('engineering/index.html'), 'text/html')
    w.document.body.replaceChildren(...next.body.childNodes)
    w.setupPortfolio()
    assert.equal(w.document.querySelector('iframe'), null)
    for (const fn of pending) fn({ currentPosition: 45000 })
    await settle()
    assert.equal(plays.length, Number(ready))
    assert.equal($('#projects').id, 'projects')
  })
}

check('Cancel after READY rejects delayed play and progress notifications', async t => {
  const { instances, plays, labels, all, toggle, $ } = player(t)
  toggle()
  const widget = instances.at(-1)
  widget.emit('READY')
  assert.equal(plays.length,1)
  const play = widget.queued('PLAY'), progress = widget.queued('PLAY_PROGRESS')
  toggle()
  play()
  progress({currentPosition:62000})
  labels('Play')
  assert.equal(all('iframe').length,0)
  assert.equal($('#elapsed').textContent,'0:00')
})
