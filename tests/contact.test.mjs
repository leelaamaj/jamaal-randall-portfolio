import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {contacts} from '../src/projects.ts'

test('Save contact delivers the same public vCard online and in the standalone review',()=>{
  const name='Jamaal-Randall.vcf'
  const card=readFileSync('dist/'+name)
  const lines=card.toString().split('\r\n')
  assert.deepEqual(lines,[
    'BEGIN:VCARD','VERSION:3.0','N:Randall;Jamaal;;;','FN:Jamaal Randall',
    'TITLE:AI Creative Technologist','ADR:;;;Los Angeles;CA;;',
    'EMAIL;TYPE=INTERNET:'+contacts.email,'URL:https://jamaalrandall.com/',
    'URL:'+contacts.linkedin,'URL:'+contacts.github,'END:VCARD',''
  ])
  assert.ok(lines.every(line=>Buffer.byteLength(line)<=75))
  const hrefs=[
    ['dist/index.html','/'+name],
    ['.review/Portfolio_2027.html','data:text/vcard;base64,'+card.toString('base64')]
  ]
  for(const [file,href] of hrefs){
    const links=readFileSync(file,'utf8').match(/<a\b[^>]*>/g)
    assert.ok(links.some(a=>a.includes('download="'+name+'"') && a.includes('href="'+href+'"')),file)
  }
})
