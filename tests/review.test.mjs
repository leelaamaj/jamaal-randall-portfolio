// Optional smoke test for the already-built, single-file review. Never start a server.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { titles } from '../src/projects.ts'

const require = createRequire(import.meta.url)
let jsdom
try {
  jsdom = require.resolve(process.env.JSDOM_PATH || 'jsdom')
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error
}
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

test('Offline review navigates all pages, runs demos and never sends a message', {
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
  const block = () => { errors.push('Unexpected network or form request') }
  w.fetch = w.XMLHttpRequest.prototype.send = w.HTMLFormElement.prototype.submit = block
  w.navigator.sendBeacon = block
  w.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {}
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  const audioStarts=[]
  w.HTMLMediaElement.prototype.play = async function(){
    if(this.tagName==='AUDIO')audioStarts.push(this.getAttribute('src'))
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
  w.eval(client)
  w.eval(router)

  function check(page) {
    assert.equal(d.body.dataset.page, page)
    assert.equal(d.title, titles[page])
    assert.equal(d.querySelectorAll('main').length, 1)
    for (const el of d.querySelectorAll('img, video[src], a[download]')) {
      assert.ok((el.src || el.href).startsWith('data:'), 'Assets must be embedded on ' + page)
    }
  }
  async function visit(destination) {
    const changed = new Promise(resolve => w.addEventListener('hashchange', resolve, { once: true }))
    click('a[href="#' + destination + '"]')
    await changed
    assert.equal(w.location.hash, '#' + destination)
    check(destination.split('/')[0])
  }

  check('home')
  assert.equal(audioStarts.length,0)
  assert.equal($('#track').getAttribute('src'),null)
  const withRecording=Boolean($('#track').dataset.src)
  if(withRecording){
    click('.player [data-play]')
    assert.equal(audioStarts.length,1)
    assert.ok(audioStarts[0].startsWith('data:audio/mpeg;base64,'))
    assert.deepEqual(Buffer.from(audioStarts[0].split(',')[1],'base64'),readFileSync(new URL('../dist/media/jazzman.mp3',import.meta.url)))
  }else assert.equal(d.querySelector('[data-play]'),null)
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
  assert.equal($('#track').getAttribute('src'),null)
  click('[data-split="100"]')
  assert.equal($('#split').value, '100')
  click('[data-record]')
  click('[data-cue="13"]')
  assert.equal(audioStarts.length,withRecording?1:0)
  if(withRecording){
    click('#song [data-play]')
    assert.equal(audioStarts.length,2)
    assert.equal(audioStarts[0],audioStarts[1])
  }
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
  assert.equal(audioStarts.length,withRecording?2:0)
  assert.equal($('#track').getAttribute('src'),null)
  click('[data-record]')
  assert.ok($('#song').open)
  click('[data-close]')

  const form = $('#inquiry')
  const { name, email, interest, message } = form.elements
  name.value = 'Review Visitor'
  email.value = 'preview@example.test'
  interest.selectedIndex = 1
  message.value = 'This message must stay offline.'
  assert.ok(form.checkValidity())
  const event = new w.Event('submit', { bubbles: true, cancelable: true })
  form.dispatchEvent(event)
  assert.ok(event.defaultPrevented)
  assert.match($('#status').textContent, /not sent/i)
  assert.equal(message.value, 'This message must stay offline.')
})
