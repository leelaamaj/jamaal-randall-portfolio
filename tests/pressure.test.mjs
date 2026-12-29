import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync,readFileSync } from 'node:fs'
import { Writable } from 'node:stream'
import { serve } from '../serve.mjs'

// Use the real handler and streaming files, with an asynchronous consumer for backpressure.
async function get(url, range) {
  const chunks = [], headers = {}
  const res = new Writable({
    highWaterMark: 16384,
    write(chunk, _, done) { chunks.push(chunk); setImmediate(done) }
  })
  res.setHeader = (key, value) => { headers[key] = value }
  res.writeHead = (status, values) => { res.statusCode = status; Object.assign(headers, values); return res }
  await serve({ method: 'GET', url, headers: { range } }, res)
  return { status: res.statusCode, headers, bytes: Buffer.concat(chunks) }
}

test('Concurrent playback seeks and page loads return the exact requested bytes', async () => {
  const read = path => readFileSync(new URL('../dist' + path, import.meta.url))
  const pages = ['/', '/engineering/', '/jazzman/', '/ora/', '/isla/', '/snackcheck/', '/build/']
  const audio = '/media/jazzman.mp3', video = '/media/ORA_Whiteboard_Demo.mp4'
  const other = existsSync('dist'+audio) ? audio : '/Jamaal_Randall_AI_Creative_Technologist.pdf'
  const media = { [other]: read(other), [video]: read(video) }

  for (let round = 0; round < 16; round++) {
    const visits = pages.map(async path => {
      const response = await get(path + '?visit=' + round)
      assert.equal(response.status, 200)
      assert.deepEqual(response.bytes, read(path + 'index.html'))
    })
    const seeks = Array.from({ length: 24 }, async (_, i) => {
      const path = i % 3 === 0 ? video : other
      const original = media[path], n = original.length
      const offset = ((round * 24 + i) * 15485863) % n
      const [range, start, end] = [
        ['0-1', 0, 1],
        ['-2048', n - 2048, n - 1],
        [n - 8192 + '-', n - 8192, n - 1],
        [n - 100 + '-' + (n + 300), n - 100, n - 1]
      ][i] ?? [offset + '-' + (offset + 131071), offset, Math.min(n - 1, offset + 131071)]
      const { status, headers, bytes } = await get(path, 'bytes=' + range)
      assert.equal(status, 206)
      assert.equal(headers['Content-Type'], path === audio ? 'audio/mpeg' : path === video ? 'video/mp4' : 'application/pdf')
      assert.equal(headers['Content-Range'], 'bytes ' + start + '-' + end + '/' + n)
      assert.equal(headers['Content-Length'], end - start + 1)
      assert.deepEqual(bytes, original.subarray(start, end + 1))
    })
    const [pastEnd] = await Promise.all([get(other, 'bytes=' + media[other].length + '-'), ...visits, ...seeks])
    assert.equal(pastEnd.status, 416)
    assert.equal(pastEnd.headers['Content-Range'], 'bytes */' + media[other].length)
    assert.equal(pastEnd.bytes.length, 0)
  }
})
