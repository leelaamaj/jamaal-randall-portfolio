// Bundle a portable review document. Never include this file in the publish directory.
import './build.mjs'
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {extname} from 'node:path'
import {titles,contacts} from './src/projects.ts'
import {route,spectrum} from './src/pages.mjs'

const read=f=>readFileSync('dist'+f,'utf8')
const url=f=>{
 const type={'.pdf':'application/pdf','.vcf':'text/vcard','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.mp4':'video/mp4','.mp3':'audio/mpeg'}[extname(f)]
 if(!type)throw Error(f)
 return 'data:'+type+';base64,'+readFileSync('dist'+f).toString('base64')
}
const data=Object.fromEntries(readdirSync('dist/media').filter(f=>/^(0[135]-|angle-|reel-|tug-|ORA_)/.test(f)).map(f=>['/media/'+f,url('/media/'+f)]))
data['/media/jazzman.mp3']=url('/media/jazzman.mp3')
const routes=Object.keys(titles)
function body(id){
 const file=read(route(id)+'index.html')
 return file.split(/<body[^>]*>/)[1].split('</body>')[0]
  .replace(/ srcset="[^"]+" sizes="[^"]+"/g,'')
  .replace(/ src="(\/media\/[^"]+)"/g,(_,f)=>' src="'+url(f)+'"')
  .replace(/href="([^"]+)"/g,(m,dest)=>{
   if(dest===contacts.resume)return 'download="'+contacts.resume.slice(1)+'" href="'+url(contacts.resume)+'"'
   if(dest==='/Jamaal-Randall.vcf')return 'href="'+url(dest)+'"'
   if(!dest.startsWith('/') && !dest.startsWith('#')) return m
   const [path,section]=dest.split('#')
   const target=path?routes.find(key=>route(key)===path):id
   if(!target)throw Error(dest)
   return 'href="#'+target+(section?'/'+section:'')+'"'
  })
  .replace('action="/"','action="#home/contact"')
}
const css=read('/style.css').replaceAll('/grain.svg',url('/grain.svg')).replace('/fonts/Display.ttf',url('/fonts/Display.ttf')).replace('/media/ora-poster.webp',url('/media/ora-poster.webp'))
const script=read('/client.js')
const review=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://w.soundcloud.com/player/api.js; frame-src https://w.soundcloud.com; img-src data:; font-src data:; media-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'">
${spectrum}
<script type="text/plain" id="font-license">DM Serif Display license
${read('/fonts/OFL.txt')}
</script>
<title>${titles.home}</title><link rel="icon" href="${url('/favicon.svg')}"><style>${css}</style>
</head><body data-page="home"><div id="site">${body('home')}</div>
${routes.filter(k=>k!=='home').map(id=>'<template id="page-'+id+'">'+body(id)+'</template>').join('\n')}
<script>window.portfolioReview=true;window.portfolioMedia=${JSON.stringify(data)};</script>
<script>${script}</script>
<script>
(()=>{
 const site=document.getElementById('site')
 const home=document.createElement('template')
 const titles=${JSON.stringify(titles)}
 const positions=new Map()
 home.innerHTML=site.innerHTML
 let current='home'
 // Restore positions on Back and Forward. Direct navigation starts at the requested anchor.
 let manual=false
 if('scrollRestoration' in history) history.scrollRestoration='manual'
 function visit(){
   const [page,anchor]=location.hash.slice(1).split('/')
   const key=Object.hasOwn(titles,page)?page:'home'
   const old=current
   const changed=key!==old
   const direct=manual
   manual=false
   const replace=()=>{
    if(changed){
     const template=key==='home'?home:document.getElementById('page-'+key)
     site.replaceChildren(template.content.cloneNode(true))
     document.body.dataset.page=current=key
     document.title=titles[key]
     window.setupPortfolio()
    }
    const el=anchor && document.getElementById(anchor)
    if(el && key==='home'){
     // The card already owns focus and its internal section changes. Keep the header visible.
     window.scrollTo(0,0)
    }else if(el){
     el.scrollIntoView()
     el.setAttribute('tabindex','-1')
     el.focus({preventScroll:true})
    }else{
     window.scrollTo(0,direct?0:positions.get(location.hash||'#home')||0)
     document.getElementById('main').focus({preventScroll:true})
    }
   }
   if(changed && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && [key,old].every(k=>k==='home'||k==='jazzman')){
    document.startViewTransition(replace)
   }else replace()
 }
 document.addEventListener('click',e=>{
   const a=e.target.closest('a[href^="#"]')
   if(!a||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
   positions.set(location.hash||'#home',scrollY)
   manual=true
   if(a.hash===location.hash){e.preventDefault();visit()}
 })
 window.addEventListener('hashchange',visit)
 if(location.hash)visit()
})()
</script></body></html>`
mkdirSync('.review',{recursive:true})
writeFileSync('.review/Portfolio_2027.html',review)
console.log('Offline review document',Buffer.byteLength(review),'bytes')
