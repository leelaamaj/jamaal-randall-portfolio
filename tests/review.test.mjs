// Optional smoke test for the already-built, single-file review. Never start a server.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { contacts, titles } from '../src/projects.ts'

const require = createRequire(import.meta.url)
let jsdom
try {
  jsdom = require.resolve(process.env.JSDOM_PATH || 'jsdom')
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error
}
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

test('Standalone review navigates all pages, runs demos and keeps email directly accessible', {
  skip: !jsdom && 'Optional jsdom unavailable', timeout: 15000
}, async t => {
  const { JSDOM, VirtualConsole } = require(jsdom)
  const errors = []
  const log = new VirtualConsole().on('jsdomError', error => errors.push(error.message))
  const url = new URL('../.review/Portfolio_2027.html', import.meta.url)
  const { window: w } = new JSDOM(readFileSync(url, 'utf8'), {
    url: url.href, runScripts: 'outside-only', virtualConsole: log
  })
  t.after(() => {
    w.close()
    assert.deepEqual(errors, [])
  })
  const d = w.document
  const $ = selector => {
    const el = d.querySelector(selector)
    assert.ok(el, selector + ' missing on ' + w.location.hash)
    return el
  }
  const click = selector => $(selector).click()
  const block = () => { errors.push('Unexpected network request') }
  w.fetch = w.XMLHttpRequest.prototype.send = block
  w.navigator.sendBeacon = block
  w.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {}
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  const audioStarts=[]
  w.HTMLMediaElement.prototype.play = async function(){
    if(this.tagName==='AUDIO')audioStarts.push(this)
  }
  w.HTMLMediaElement.prototype.load = () => {}
  w.HTMLMediaElement.prototype.pause = () => {}
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  w.HTMLDialogElement.prototype.close = function () { this.open = false }

  // Parse the media assignment as data. Execute only the two scripts identical to our sources.
  const scripts = [...d.querySelectorAll('script:not([type])')].map(el => el.textContent)
  assert.equal(scripts.length, 3)
  const [media, client, router] = scripts
  const prefix = 'window.portfolioReview=true;window.portfolioMedia='
  assert.ok(media.startsWith(prefix) && media.endsWith(';'))
  w.portfolioReview = true
  w.portfolioMedia = JSON.parse(media.slice(prefix.length, -1))
  const source = read('review.mjs').split('<script>').at(-1).split('</script>')[0]
  assert.equal(router, source.replace('${JSON.stringify(titles)}', JSON.stringify(titles)))
  assert.equal(client, read('dist/client.js'))
  const fallback = d.querySelector('audio.mobile-audio')
  assert.ok(fallback.closest('.signature .dot-options'))
  assert.ok(fallback.controls && !fallback.autoplay && fallback.preload === 'none')
  const embedded = fallback.getAttribute('src')
  assert.ok(embedded.startsWith('data:audio/mpeg;base64,'))
  assert.equal(w.portfolioMedia['/media/jazzman.mp3'],undefined)
  w.eval(client)
  assert.equal(d.querySelector('.mobile-audio'),null)
  assert.ok(w.portfolioMedia['/media/jazzman.mp3']===embedded)
  w.eval(router)

  function check(page) {
    assert.equal(d.body.dataset.page, page)
    assert.equal(d.title, titles[page])
    assert.equal(d.querySelectorAll('main').length, 1)
    if (page === 'home') {
      const anchor = w.location.hash.split('/')[1] || 'identity'
      const section = $('#' + (['main', 'contact', 'offers'].includes(anchor) ? 'identity' : anchor))
      assert.equal(section.closest('[hidden]'), null, 'Card must remain visible after a project')
      assert.equal($('.mini').closest('[hidden]'), null, 'Player must still be reachable')
      const email = $('.card-top a.mail')
      assert.equal(email.closest('[hidden]'), null)
      assert.equal(email.href, 'mailto:' + contacts.email)
      assert.equal(email.textContent.trim(), contacts.email)
      assert.equal(d.querySelectorAll('a[href^="mailto:"]').length, 1)
    } else {
      assert.equal($('.contact-link').href, 'mailto:' + contacts.email)
    }
    for (const el of d.querySelectorAll('img, video[src], a[download]')) {
      assert.ok((el.src || el.href).startsWith('data:'), 'Assets must be embedded on ' + page)
    }
  }
  async function visit(destination, bookmark = false) {
    const changed = new Promise(resolve => w.addEventListener('hashchange', resolve, { once: true }))
    if (bookmark) w.location.hash = destination
    else click('a[href="#' + destination + '"]')
    await changed
    assert.equal(w.location.hash, '#' + destination)
    check(destination.split('/')[0])
  }
  async function recordingAndFallback(scope) {
    click(scope + ' [data-play]')
    assert.equal(d.querySelector('iframe'), null)
    assert.equal($(scope + ' [data-play]').getAttribute('aria-busy'), 'true')
    const track=audioStarts.at(-1)
    assert.ok(track.getAttribute('src')===w.portfolioMedia['/media/jazzman.mp3'])
    assert.equal(d.querySelector('script[data-soundcloud]'),null)
    track.dispatchEvent(new w.Event('error'))
    assert.equal(d.querySelector('script[data-soundcloud]'),null)
    click(scope + ' [data-stream-retry]')
    $('script[data-soundcloud]').dispatchEvent(new w.Event('error'))
    await Promise.resolve()
    const frame = $(scope + ' iframe')
    const src = new URL(frame.src)
    assert.equal(src.origin, 'https://w.soundcloud.com')
    assert.equal(src.searchParams.get('download'), 'false')
    assert.equal(src.searchParams.get('auto_play'), 'false')
    assert.equal($(scope + ' [data-player-error]').hidden, false)
    assert.ok($(scope + ' [data-player-error] a[href="https://soundcloud.com/leelaamajwolfe/jazzman"]'))
    assert.equal(d.querySelectorAll('script[data-soundcloud], audio').length, 0)
    return frame
  }

  check('home')
  assert.equal(audioStarts.length,0)
  assert.equal(d.querySelector('audio,iframe,script[data-soundcloud]'),null)
  assert.equal(d.querySelectorAll('.platforms a').length,8)
  const song=w.portfolioMedia['/media/jazzman.mp3']
  assert.ok(song.startsWith('data:audio/mpeg;base64,'))
  assert.ok(Buffer.from(song.split(',')[1],'base64').equals(readFileSync(new URL('../static/media/jazzman.mp3',import.meta.url))))
  const csp=$('meta[http-equiv="Content-Security-Policy"]').content
  assert.ok(csp.includes('frame-src https://w.soundcloud.com;'))
  assert.ok(csp.includes('https://w.soundcloud.com/player/api.js'))
  await visit('home/work')
  await visit('home/about')
  await visit('home/main')
  const first = await recordingAndFallback('.player')
  await visit('ora')
  for (const id of ['ask', 'inspect', 'approve']) click('#' + id)
  assert.match($('#turn').textContent, /compare two arrangements/i)
  click('#film')
  assert.ok($('video').src.startsWith('data:video/mp4;base64,'))
  await visit('home/work')
  assert.equal(d.activeElement.id, 'work')
  await visit('snackcheck')
  click('[data-case="missing"]')
  assert.match($('#trace').textContent, /insufficient_data/)
  await visit('jazzman')
  assert.equal(d.querySelector('iframe,audio'),null)
  click('[data-split="100"]')
  assert.equal($('#split').value, '100')
  click('[data-record]')
  click('[data-cue="13"]')
  assert.equal(d.querySelector('iframe'),null)
  assert.equal(first.isConnected,false)
  const second = await recordingAndFallback('#song')
  assert.equal(second.src,first.src)
  assert.equal($('#stamp').textContent, '0:13')
  assert.ok($('#cue-art img').src.startsWith('data:image/'))
  click('[data-close]')
  await visit('home/work')
  await visit('isla')
  click('[data-pose="tug"]')
  assert.ok($('#isla-img').src === w.portfolioMedia['/media/tug-22.webp'])
  await visit('engineering')
  assert.ok($('#projects'))
  await visit('build')
  await visit('home')
  assert.equal(audioStarts.length,2)
  assert.equal(d.querySelector('iframe,audio'),null)
  click('[data-record]')
  assert.ok($('#song').open)
  click('[data-close]')

  await visit('home/work')
  await visit('ora')
  for (const hash of ['home/contact', 'home/offers']) {
    await visit(hash, true)
    assert.equal(d.activeElement, $('a.mail'))
  }
})
