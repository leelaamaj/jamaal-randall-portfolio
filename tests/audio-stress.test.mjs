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
