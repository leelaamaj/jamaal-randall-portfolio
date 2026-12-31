// Optional after npm run build. Use an installed jsdom or point JSDOM_PATH at it.
// jsdom only runs the built client supplied below. No external resources load.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { setImmediate as settle } from 'node:timers/promises'
import { contacts } from '../src/projects.ts'

const require = createRequire(import.meta.url)
let jsdom
try {
  jsdom = require.resolve(process.env.JSDOM_PATH || 'jsdom')
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error
}
const { JSDOM, VirtualConsole } = jsdom ? require(jsdom) : {}
const check = (name, run) => test(name, { skip: jsdom ? false : 'Optional jsdom unavailable' }, run)
const read = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8')

async function page(t, route = '/', hash = '') {
  const origin = 'https://example.test'
  const errors = []
  const console = new VirtualConsole()
  console.on('jsdomError', error => errors.push(error.message))
  const { window: w } = new JSDOM(read(route.slice(1) + 'index.html'), {
    url: origin + route + hash, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: console
  })
  t.after(() => {
    w.close()
    assert.deepEqual(errors, [], 'No unhandled client errors or unexpected requests')
  })
  const $ = selector => {
    const el = w.document.querySelector(selector)
    assert.ok(el, route + ' is missing ' + selector)
    return el
  }
  const input = (selector, value) => {
    const el = $(selector)
    el.value = String(value)
    el.dispatchEvent(new w.Event('input', { bubbles: true }))
  }
  const click = selector => {
    const el = $(selector)
    assert.ok(!el.disabled && !el.closest('[hidden]'), selector + ' must be actionable')
    el.click()
  }

  w.innerWidth = 390
  w.matchMedia = media => ({
    media, matches: /max-width|width\s*</.test(media), addEventListener() {}, removeEventListener() {}
  })
  w.HTMLElement.prototype.scrollIntoView = () => {}
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new w.Event('close'))
  }
  w.HTMLMediaElement.prototype.play = async () => {}
  w.HTMLMediaElement.prototype.pause = () => {}

  w.fetch = async (path, init = {}) => {
    const url = new URL(path, w.location.href)
    const method = (init.method || 'GET').toUpperCase()
    if (url.origin === origin && method === 'GET' && url.pathname === '/media/jazzman-features.json') {
      return Response.json(JSON.parse(read('media/jazzman-features.json')))
    }
    errors.push(method + ' ' + url.href)
    throw new Error('Unexpected request')
  }
  w.eval(read('client.js'))
  await settle()
  return { w, $, input, click }
}

check('Phone menu toggles extra links on a full project page', async t => {
  const { $, click } = await page(t, '/ora/')
  assert.equal($('#nav-extra').hidden, true)
  click('#menu')
  assert.equal($('#nav-extra').hidden, false)
  assert.equal($('#nav-extra .contact-link').href, 'mailto:' + contacts.email)
  click('#menu')
  assert.equal($('#nav-extra').hidden, true)
})

check('JAZZMAN record reads measured samples and closes', async t => {
  const { $, click, input } = await page(t)
  const { rows } = JSON.parse(read('media/jazzman-features.json'))
  click('[data-record]')
  await settle()
  assert.ok($('#song').open)
  function sample(second) {
    assert.equal($('#time').valueAsNumber, second)
    const row = rows.find(([at]) => at === second)
    for (const [index, id] of ['#level', '#bright', '#onset'].entries()) {
      const label = $(id).textContent.replaceAll(',', '').replace('−', '-')
      const value = Number(label.match(/-?\d+(?:\.\d+)?/)?.[0])
      assert.ok(Math.abs(row[index + 1] - value) <= (id === '#bright' ? 1 : 0.1), id + ': ' + label)
    }
  }
  input('#time', 70)
  sample(70)
  assert.deepEqual(['#stamp','#level','#bright','#onset'].map(id=>$(id).textContent), ['1:10','-10.57','1973.7','2.08'])
  click('[data-cue="13"]')
  sample(13)
  click('#song [data-close]')
  assert.equal($('#song').open, false)
})

check('JAZZMAN comparison slider and both end stops move the reveal', async t => {
  const { $, click, input } = await page(t, '/jazzman/')
  const split = () => $('#comparison').style.getPropertyValue('--split').trim()
  input('#split', 37)
  assert.equal(split(), '37%')
  for (const stop of [100, 0]) {
    click('[data-split="' + stop + '"]')
    assert.equal(split(), stop + '%')
    assert.equal($('#split').valueAsNumber, stop)
  }
})

check('O.R.A. only shows the second suggestion after approval', async t => {
  const { $, click } = await page(t, '/ora/')
  const suggestion = () => {
    const copy = $('#replay').cloneNode(true)
    copy.querySelectorAll('[hidden], [aria-hidden="true"], template, script').forEach(el => el.remove())
    return /compare two arrangements/i.test(copy.textContent.replace(/\s+/g, ' '))
  }
  assert.equal(suggestion(), false)
  click('#ask')
  click('#inspect')
  assert.equal(suggestion(), false)
  click('#deny')
  assert.equal($('#approved-path').hidden,true)
  assert.equal(suggestion(), false)
  click('#reset')
  click('#ask')
  click('#inspect')
  click('#approve')
  assert.equal($('#approved-path').hidden,false)
  assert.equal(suggestion(), true)
  click('#back')
  assert.equal(suggestion(), false)
  click('#reset')
  assert.equal(suggestion(), false)
})

check('Isla switches between a captured angle and a play pose', async t => {
  const { $, input, click } = await page(t, '/isla/')
  input('#angle', 3)
  assert.match($('#isla-img').src, /\/angle-90\.webp$/)
  click('[data-pose="tug"]')
  assert.match($('#isla-img').src, /\/tug-22\.webp$/)
})

check('SnackCheck rejects incomplete data instead of retaining the last rating', async t => {
  const { $, click } = await page(t, '/snackcheck/')
  click('[data-case="cola"]')
  assert.match($('#trace').textContent, /\bunhealthy\b/i)
  click('[data-case="missing"]')
  assert.match($('#trace').textContent, /insufficient_data/i)
  assert.doesNotMatch($('#trace').textContent, /\bunhealthy\b/i)
})

for (const hash of ['#contact', '#offers']) {
  check('Opening ' + hash + ' directly focuses the email on the front of the card', async t => {
    const { $, w } = await page(t, '/', hash)
    const email = $('.card-top a.mail')
    assert.equal($('#identity').closest('[hidden]'), null)
    assert.equal(email.closest('[hidden]'), null)
    assert.equal(email.href, 'mailto:' + contacts.email)
    assert.equal(w.document.activeElement, email)
  })
}
