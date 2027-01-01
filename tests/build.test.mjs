import {test} from 'node:test'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {Writable} from 'node:stream'
import assert from 'node:assert/strict'
import {serve} from '../serve.mjs'
import {projects,titles,contacts} from '../src/projects.ts'
import {route} from '../src/pages.mjs'

const paths=Object.keys(titles).map(route)
const read=f=>readFileSync('dist'+f,'utf8')
const content=p=>read(p+'index.html')

async function request(url,method='GET',headers={}){
 const data=[]
 const response=new Writable({write(chunk,_,next){data.push(chunk);next()}})
 const recorded={}
 response.setHeader=(key,value)=>{recorded[key]=value}
 response.writeHead=(code,info)=>{response.statusCode=code;Object.assign(recorded,info);return response}
 await serve({url,method,headers},response)
 return {status:response.statusCode,headers:recorded,body:Buffer.concat(data)}
}
test('Handler resolves all seven route variants and a missing page without a network listener',async()=>{
 for(const path of paths){
  const result=await request(path)
  assert.equal(result.status,200)
  assert.equal(result.body.toString(),content(path))
  if(path==='/')continue
  const response=await request(path.slice(0,-1)+'?review=1')
  assert.equal(response.status,301)
  assert.equal(response.headers.Location,path+'?review=1')
 }
 assert.equal((await request('/never-seen/')).status,404)
 assert.equal((await request('/','POST')).status,405)
})
test('Four prior download paths resolve to the same PDF',async()=>{
 const old=['resume-2026','engineering-resume-master','engineering-resume','engineering-resume-frontend']
 assert.deepEqual(readdirSync('dist').filter(x=>x.endsWith('.pdf')), [contacts.resume.slice(1)])
 const pdf=await request(contacts.resume)
 assert.equal(pdf.body.subarray(0,5).toString(),'%PDF-')
 // PDF string literals can encode punctuation as octal escapes.
 const links=Array.from(pdf.body.toString('latin1').matchAll(/\/URI\s*\(([^)]*)\)/g),
  match=>match[1].replace(/\\([0-7]{1,3})/g,(_,code)=>String.fromCharCode(parseInt(code,8))))
 assert.ok(links.includes('mailto:'+contacts.email))
 assert.ok(!links.some(link=>link.startsWith('tel:')),'public résumé should only list email for direct contact')
 for(const name of old){
  const {status,headers}=await request('/assets/jamaal-randall-'+name+'.pdf')
  assert.equal(status,301)
  assert.equal(headers.Location,contacts.resume)
 }
})
test('Only the approved JAZZMAN MP3 ships and seeking serves the exact requested bytes',async()=>{
 const path='/media/jazzman.mp3'
 const original=readFileSync('static'+path)
 assert.deepEqual(readdirSync('dist',{recursive:true}).filter(f=>/[.](mp3|wav|flac|ogg|opus|aac|wave|aiff?|m4a)$/i.test(f)),['media/jazzman.mp3'])
 const head=await request(path,'HEAD')
 assert.equal(head.status,200)
 assert.equal(head.headers['Content-Type'],'audio/mpeg')
 assert.equal(head.headers['Accept-Ranges'],'bytes')
 assert.equal(head.headers['Content-Length'],original.length)
 assert.equal(head.body.length,0)
 const full=await request(path)
 assert.equal(full.status,200)
 assert.ok(full.body.equals(original))
 const n=original.length
 for(const [range,start,end] of [['0-1',0,1],['1048576-1052671',1048576,1052671],['-2048',n-2048,n-1]]){
  const result=await request(path,'GET',{range:'bytes='+range})
  assert.equal(result.status,206)
  assert.equal(result.headers['Content-Type'],'audio/mpeg')
  assert.equal(result.headers['Content-Range'],'bytes '+start+'-'+end+'/'+n)
  assert.equal(result.headers['Content-Length'],end-start+1)
  assert.deepEqual(result.body,original.subarray(start,end+1))
 }
 const past=await request(path,'GET',{range:'bytes='+n+'-'})
 assert.equal(past.status,416)
 assert.equal(past.headers['Content-Range'],'bytes */'+n)
})
test('Mobile has a native Play fallback without autoplay, preload or streaming embeds',()=>{
 for(const path of paths){
  const html=content(path)
  const controls=html.match(/<audio\b[^>]*>/g)||[]
  assert.equal(controls.length,path==='/'?1:0)
  if(path==='/'){
   assert.match(controls[0],/class="mobile-audio" controls playsinline preload="none"/)
   assert.match(controls[0],/src="\/media\/jazzman\.mp3"/)
   assert.doesNotMatch(controls[0],/autoplay/i)
   assert.ok(html.split('<details class="dot-options">')[1].split('</details>')[0].includes(controls[0]))
  }
  assert.doesNotMatch(html.replace(/<audio\b[^>]*>/g,''),/<audio[ >]|data:audio|[.](?:mp3|wav|m4a)\b|<iframe[ >]/i)
 }
 for(const path of ['/','/jazzman/']){
  const html=content(path)
  assert.match(html,/data-play/)
  assert.match(html,/data-record/)
  assert.doesNotMatch(html,/src="https:\/\/w[.]soundcloud[.]com/)
  const links=html.match(/<div class="platforms".+?<\/details>/s)[0]
  assert.equal((links.match(/<a href=/g)||[]).length,8)
  for(const id of ['2qTCBDQrQHYWhCAJcjznpC','1813529686','3DGrTT_gNW4','leelaamajwolfe/jazzman','3360849811','435105927','B0F87WZDGT','159337796'])assert.ok(links.includes(id),id)
  assert.doesNotMatch(links,/download|[.]mp3/)
 }
})
test('Movie has no eager source and supports seeking',async()=>{
 assert.ok(!content('/').includes('ORA_Whiteboard_Demo.mp4'))
 const video=content('/ora/').match(/<video [^>]+>/)[0]
 assert.ok(video.includes('preload="none"'))
 assert.doesNotMatch(video,/\ssrc=|autoplay/)
 const r=await request('/media/ORA_Whiteboard_Demo.mp4','GET',{range:'bytes=0-31'})
 assert.equal(r.status,206)
 assert.equal(r.body.length,32)
 assert.equal(r.body.toString('ascii',4,8),'ftyp')
})
test('Keep the short introduction on the front and campaign details in About',()=>{
 const html=content('/')
 const [front,details]=html.split('data-face id="about"')
 assert.match(front,/<p class="intro">I build AI tools,[^<]+creative teams\.<\/p>/)
 assert.doesNotMatch(front,/TwoPointFive|Heirs of Afrika/)
 assert.match(details,/Aminé’s TwoPointFive/)
 assert.match(details,/Heirs of Afrika for audience research, campaign planning and reporting/)
 assert.match(html,/property="og:image:alt" content="Jamaal Randall, AI Creative Technologist/)
})
test('Unique page titles, canonical links, structured data and social previews',()=>{
 const assets=new Set(),names=new Set()
 for(const path of paths){
  const html=content(path)
  assert.equal(html.match(/<h1\b/g).length,1)
  const name=html.match(/<title>(.+?)<\/title>/)[1]
  const og=html.match(/property="og:image" content="https:\/\/jamaalrandall.com([^"]+)"/)[1]
  names.add(name);assets.add(og);assert.ok(existsSync('dist'+og))
  const canonical='https://jamaalrandall.com'+path
  assert.ok(html.includes('rel="canonical" href="'+canonical+'"'))
  assert.ok(read('/sitemap.xml').includes('<loc>'+canonical+'</loc>'))
  const json=JSON.parse(html.match(/type="application\/ld\+json">(.+?)<\/script>/)[1])
  assert.equal(json.url,canonical);assert.equal(json.name,name)
  assert.ok(html.includes(contacts.resume))
  // The binary spectrum contains arbitrary letter sequences unrelated to page copy.
  const copy=html.replace(/(<script type="application\/json" id="spectrum">[^<]*?"data":")[A-Za-z0-9+/=]+"/,'$1"')
  assert.doesNotMatch(copy,/75M|infrastructure savings|AI Growth Specialist|LAUSD|Atom Factory|—/)
 }
 assert.equal(names.size,7);assert.equal(assets.size,7)
})
test('All internal destinations exist, including legacy section fragments',()=>{
 for(const [path,ids] of [['/',['identity','work','about','experience']],['/engineering/',['projects','snackcheck','voice-command-api','trackflow','open-floor']]]){
  for(const id of ids)assert.ok(content(path).includes('id="'+id+'"'),id)
 }
 for(const path of paths){
  const html=content(path)
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(ids.length,new Set(ids).size)
  for(const [,dest] of html.matchAll(/(?:href|src|data-image)="([^"]+)"/g)){
   if(/^(?:https:|mailto:)/.test(dest))continue
   const [local,id]=dest.split('#')
   const target=local||path
   assert.ok(existsSync('dist'+target),dest)
   if(id)assert.ok(content(target).includes('id="'+id+'"'),dest)
  }
  for(const [,img] of html.matchAll(/(<img [^>]+>)/g)){
   for(const attr of ['width','height','alt'])assert.ok(img.includes(' '+attr+'='),img)
  }
 }
 for(const p of projects){
  assert.ok(content('/').includes('href="/'+p.id+'/"'))
  assert.ok(content('/engineering/').includes('href="/'+p.id+'/"'))
 }
})
test('Project navigation and the engineering contact link go straight to email',()=>{
 const href='href="mailto:'+contacts.email+'"'
 for(const path of paths.filter(path=>path!=='/')){
  const html=content(path)
  const link=html.match(/<a\b[^>]*class="contact-link"[^>]*>/)?.[0]
  assert.ok(link?.includes(href),path)
  assert.doesNotMatch(html,/href="\/#(?:contact|offers)"|<form\b/)
  if(path==='/engineering/')assert.ok(html.match(/<a\b[^>]*class="next"[^>]*>/)?.[0].includes(href))
 }
})
test('Sample times, values and fixture counts stay grounded',()=>{
 const {columns,rows,duration_seconds}=JSON.parse(read('/media/jazzman-features.json'))
 assert.equal(duration_seconds,192.472);assert.equal(rows.length,193)
 rows.forEach((r,i)=>{assert.equal(r[columns.indexOf('t_seconds')],i);assert.ok(r.every(Number.isFinite))})
 assert.deepEqual(rows[70],[70,-10.57,1973.7,2.08])
 const {examples}=JSON.parse(readFileSync('src/snackcheck.json','utf8'))
 assert.equal(examples.length,4)
 for(const ex of examples){
  if(ex.sugar===null){assert.equal(ex.error,'insufficient_data');continue}
  assert.equal([ex.sugar>22.5,ex.salt>1.5,ex.fat>17.5].filter(Boolean).length,ex.flags)
 }
})
test('Static file budgets include full portrait and all unique project thumbnails',()=>{
 const {current}=JSON.parse(read('/measurements.json'))
 const home=current['/']
 assert.ok(home.rawBytes<800*1024)
 assert.ok(home.details.find(x=>x.file==='/media/jamaal-760.webp'))
 assert.ok(home.details.filter(x=>x.file.endsWith('.webp')).length===5)
 for(const r of Object.values(current))assert.ok(r.jsGzip<60*1024)
})
test('Both sleeves use the original single artwork and the AI film has a separate label',()=>{
 const name='/media/jazzman-single.webp'
 assert.ok(existsSync('dist'+name))
 assert.ok(!existsSync('dist/media/02-cover.webp'))
 for (const target of ['/','/jazzman/']){
  const html=content(target)
  const tag=html.match(/<img [^>]*class="sleeve"[^>]*>/)?.[0]||''
  assert.ok(tag.includes('src="'+name+'"'))
  assert.ok(tag.includes('width="1000" height="1000"'))
  assert.match(tag,/silhouette in a dim hallway/)
  assert.ok(!html.includes('02-cover.webp'))
 }
 const study=content('/jazzman/')
 assert.ok(study.includes('https://music.apple.com/us/album/jazzman-single/1813529685'))
 assert.ok(study.indexOf('AI-assisted video treatment</div>')>study.indexOf('Inside the record'))
})
