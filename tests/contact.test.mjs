import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {test} from 'node:test'
import {contacts} from '../src/projects.ts'

test('The hosted and standalone cards offer one direct email link in the header',()=>{
  assert.equal(contacts.email,'leealday@gmail.com')
  assert.deepEqual(readdirSync('dist',{recursive:true}).filter(name=>/\.vcf$/i.test(name)),[])
  for(const file of ['dist/index.html','.review/Portfolio_2027.html']){
    const html=readFileSync(file,'utf8')
    const home=html.slice(html.indexOf('<body'),html.indexOf('</main>'))
    const header=home.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0]
    const links=home.match(/<a\b[^>]*href="mailto:[^"]*"[^>]*>[\s\S]*?<\/a>/g)||[]
    assert.equal(links.length,1,file)
    assert.ok(header?.includes(links[0]),file)
    assert.ok(links[0].includes('href="mailto:'+contacts.email+'"'),file)
    assert.equal(links[0].replace(/<[^>]+>/g,'').trim(),contacts.email,file)
    assert.ok(!/<form\b|portfolio-inquiry|\.vcf\b|data:text\/vcard|Save contact|href="(?:\/?#|#home\/)(?:contact|offers)"/i.test(html),file)
    assert.ok(!/<section\b[^>]*id="contact"/.test(home),file)
  }
})
