import {readFileSync as read,writeFileSync as write,rmSync,mkdirSync,cpSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {page,route} from './src/pages.mjs'
import {titles,contacts} from './src/projects.ts'
import {vcard} from './src/contact.mjs'
const root='https://jamaalrandall.com'
const out=(name,text)=>write('dist/'+name,text)
const gz=buf=>gzipSync(buf,{level:9}).length
rmSync('dist',{recursive:true,force:true})
// Publish only the approved JAZZMAN MP3. Keep all other audio out of the site.
cpSync('static','dist',{recursive:true,filter:file=>!/[.](mp3|wav|wave|aac|aiff?|flac|m4a|ogg|opus)$/i.test(file)})
cpSync('static/media/jazzman.mp3','dist/media/jazzman.mp3')
out('Jamaal-Randall.vcf',vcard)
const paths=Object.keys(titles)
for(const id of paths.filter(k=>k!=='build')){
 mkdirSync('dist'+route(id),{recursive:true})
 write('dist'+route(id)+'index.html',page(id))
}
const previous=JSON.parse(read('src/baseline.json','utf8'))
const hash=createHash('sha256')
function measure(path){
 const html=read('dist'+path+'index.html','utf8')
 const images=[...new Set([...html.matchAll(/<img src="([^"]+)"/g)].map(m=>m[1]))]
 const assets=['/fonts/Display.ttf','/grain.svg',...images]
 const text=[path+'index.html','/style.css','/client.js']
 const files=[...text,...assets]
 const details=files.map(f=>{
   const b=read('dist'+f);hash.update(b)
   return {file:f,raw:b.length,compressed:text.includes(f)?gz(b):b.length}
 })
 return {rawBytes:details.reduce((n,v)=>n+v.raw,0),gzipBytes:details.reduce((n,v)=>n+v.compressed,0),jsGzip:gz(read('dist/client.js')),details}
}
const current={'/':measure('/'),'/engineering/':measure('/engineering/')}
const report={date:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date()),revision:hash.digest('hex').slice(0,12),method:'SHA-256 prefix over both ordered file lists. gzip -9 on HTML, CSS, JS. Count font and unique local img src files at original sizes, including below-fold images. Exclude user-initiated audio and video, social, favicon, PDF links, external resources and HTTP headers.',previous,current}
out('measurements.json', JSON.stringify(report,null,2)+'\n')
mkdirSync('dist/build',{recursive:true})
out('build/index.html',page('build',report))
const old=['resume-2026','engineering-resume-master','engineering-resume','engineering-resume-frontend']
out('_redirects',old.map(k=>'/assets/jamaal-randall-'+k+'.pdf '+contacts.resume+' 301!').join('\n')+'\n')
out('robots.txt','User-agent: *\nAllow: /\nSitemap: '+root+'/sitemap.xml\n')
out('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(id=>'<url><loc>'+root+route(id)+'</loc></url>').join('\n')}</urlset>`)
out('404.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page missing | Jamaal Randall</title><link rel="stylesheet" href="/style.css"></head><body><main class="wrap case-top"><p class="small">404 / Jamaal Randall</p><h1>Lost the groove.</h1><a class="solid" href="/">Back to the portfolio</a></main></body></html>')
console.log(paths.length+' pages. Estimated local bytes, including below fold:')
for(const [path,m] of Object.entries(current)) console.log(path,m.rawBytes,'raw /',m.gzipBytes,'compressed /',m.jsGzip,'gzip JS')
