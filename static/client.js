(() => {
 'use strict'
 const $ = sel=>document.querySelector(sel)
 const all = sel=>[...document.querySelectorAll(sel)]
 const bind = (sel,ev,fn)=>all(sel).forEach(el=>el.addEventListener(ev,fn))
 const json = sel=>JSON.parse($(sel).textContent)
 const asset = name=>window.portfolioMedia?.[name] || name
 const pressed = (el,condition)=>el.setAttribute('aria-pressed',String(condition))
 let detach = ()=>{}
 function navigation(){
  const menu=$('#menu'),extra=$('#nav-extra'),phone=matchMedia('(max-width: 760px)')
  const open = show=>{
   extra.hidden=phone.matches && !show
   menu.setAttribute('aria-expanded',String(show))
  }
  function outside(e){ if(!menu.contains(e.target)) open(false) }
  function escape(e){ if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){open(false);menu.focus()} }
  function resize(){open(false)}
  open(false)
  phone.addEventListener('change',resize)
  document.addEventListener('click',outside)
  document.addEventListener('keydown',escape)
  menu.onclick=()=>{
   open(extra.hidden)
   if(!extra.hidden && phone.matches)extra.querySelector('a').focus()
  }
  extra.addEventListener('focusout',ev=>{
   if(ev.relatedTarget && ev.relatedTarget!==menu && !extra.contains(ev.relatedTarget))open(false)
  })
  detach=()=>{
   phone.removeEventListener('change',resize)
   document.removeEventListener('click',outside)
   document.removeEventListener('keydown',escape)
  }
 }
 function song(){
  const modal=$('#song'), time=$('#time'), hand=$('#needle'),track=$('#track')
  const progress=$('#progress'),wave=$('.wave'),elapsed=$('#elapsed'),stamp=$('#stamp')
  const buttons=all('[data-play]'),errors=all('[data-player-error]'),quick=$('.quick-pause')
  const {duration_seconds,columns,rows}=json('#measurements')
  const readings=new Map(rows.map(row=>[row[columns.indexOf('t_seconds')],row]))
  const cues=all('[data-cue]')
  let restore,lastCue,lastSecond=-1,position=0,pendingSeek=null,finished=false
  let active=false,offscreen=false,disposed=false,request=0

  function updateControls(playing){
   active=playing
   const action=playing?'Pause':finished?'Replay':'Play'
   for(const button of buttons){
    button.querySelector('[data-action]').textContent=action
    button.setAttribute('aria-label',action+' JAZZMAN by Lee Wolfé')
    button.classList.toggle('playing',playing)
   }
   quick.hidden=!offscreen||!playing||modal.open
  }
  function notice(message=''){
   for(const error of errors){
    error.hidden=!message
    error.textContent=message
   }
  }
  function draw(seconds,force=false){
   position=Math.min(duration_seconds,Math.max(0,seconds))
   const s=Math.floor(position)
   wave.style.setProperty('--position',(position/duration_seconds*100)+'%')
   if(modal.open)hand.style.transform='rotate('+360*position/duration_seconds+'deg)'
   if(lastSecond===s&&!force)return
   lastSecond=s
   const t=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
   elapsed.textContent=stamp.textContent=t
   for(const control of [progress,time]){
    control.value=String(s)
    control.setAttribute('aria-valuetext',t+' of 3:12')
   }
   if(!modal.open)return
   const row=readings.get(s), get=key=>row[columns.indexOf(key)]
   const rms=get('energy_rms_dbfs'),bright=get('spectral_brightness_hz'),onset=get('onset_activity')
   $('#level').textContent=rms.toFixed(2)
   $('#bright').textContent=bright.toFixed(1)
   $('#onset').textContent=onset.toFixed(2)
   hand.style.setProperty('--intensity',Math.max(.2,Math.min(1,(rms+45)/40)))
   hand.style.setProperty('--bloom',Math.min(28,3+onset*4)+'px')
   hand.style.setProperty('--hue',Math.min(56,14+bright/70))
   const cue=cues.filter(el=>+el.dataset.cue<=s).at(-1)
   if(cue!==lastCue){
    lastCue=cue
    cues.forEach(el=>pressed(el,el===cue))
    const image=new Image()
    image.src=asset(cue.dataset.image);image.alt=cue.dataset.alt
    $('#cue-art').replaceChildren(image)
   }
  }
  function applySeek(){
   if(disposed||pendingSeek===null||track.readyState<1)return
   track.currentTime=pendingSeek
   pendingSeek=null
  }
  function seek(s){
   finished=false
   pendingSeek=s
   applySeek()
   draw(s,true)
   updateControls(active)
  }
  function pause(){
   request++
   if(!track.paused)track.pause()
   updateControls(false)
  }
  function failed(){
   pause()
   notice('Playback couldn’t start. Try again or ')
   for(const error of errors){
    const link=document.createElement('a')
    link.href=track.dataset.fallback
    link.textContent='listen on Apple Music'
    error.append(link,'.')
   }
  }
  // This is the only entry point for audio. Exploring the art never starts a track.
  async function toggle(){
   if(active||!track.paused){pause();return}
   if(finished)seek(0)
   const attempt=++request
   notice()
   updateControls(true)
   try{
    if(!track.hasAttribute('src')||track.error){
     pendingSeek=position||null
     track.src=asset(track.dataset.src)
    }
    await track.play()
   }catch{
    if(!disposed&&attempt===request)failed()
   }
  }
  track.onloadedmetadata=applySeek
  track.ontimeupdate=()=>{
   if(!disposed&&pendingSeek===null&&!finished)draw(track.currentTime)
  }
  track.onplay=()=>{if(!disposed&&!track.paused)updateControls(true)}
  track.onpause=()=>{if(!disposed&&track.paused)updateControls(false)}
  track.onended=()=>{
   // The media event queue can outlive a seek, a replay, or a page change.
   if(disposed||!track.ended)return
   finished=true
   draw(duration_seconds,true)
   updateControls(false)
  }
  track.onerror=()=>{if(!disposed)failed()}
  buttons.forEach(button=>button.onclick=toggle)
  quick.onclick=()=>{
   pause()
   buttons[0].focus({preventScroll:true})
  }
  const observer=buttons.length && 'IntersectionObserver' in window?new IntersectionObserver(([entry])=>{
   offscreen=!entry.isIntersecting
   quick.hidden=!offscreen||!active||modal.open
  }):null
  observer?.observe(buttons[0])
  bind('[data-record]','click',ev=>{
   restore=ev.currentTarget
   modal.showModal()
   quick.hidden=true
   draw(position,true)
   modal.scrollTop=0
  })
  bind('[data-close]','click',()=>modal.close())
  modal.addEventListener('close',()=>{
   if(disposed||modal.open)return
   pause()
   restore?.focus({preventScroll:true})
  })
  modal.onclick=e=>{if(e.target===modal){
   const box=modal.getBoundingClientRect()
   if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) modal.close()
  }}
  for(const control of [progress,time])control.oninput=()=>seek(+control.value)
  cues.forEach(el=>{el.onclick=()=>seek(+el.dataset.cue)})
  draw(0)
  window.addEventListener('pagehide',pause)
  const releaseNavigation=detach
  detach=()=>{
   disposed=true
   pause()
   observer?.disconnect()
   window.removeEventListener('pagehide',pause)
   if(track.hasAttribute('src')){track.removeAttribute('src');track.load()}
   releaseNavigation()
  }
 }
 function comparison(){
  const slider=$('#split'),picture=$('#comparison'),buttons=all('[data-split]')
  function reveal(value){
   slider.value=value
   picture.style.setProperty('--split',slider.value+'%')
   picture.dataset.edge=String(slider.value==='100'||slider.value==='0')
   slider.setAttribute('aria-valuetext',slider.value+'% revealed')
   buttons.forEach(el=>pressed(el,el.dataset.split===slider.value))
  }
  buttons.forEach(el=>el.onclick=()=>reveal(el.dataset.split))
  slider.oninput=()=>reveal(slider.value)
  function point(e){
   const box=picture.getBoundingClientRect()
   reveal(Math.round(100*(e.clientX-box.left)/box.width))
  }
  picture.onpointerdown=e=>{picture.setPointerCapture(e.pointerId);point(e)}
  picture.onpointermove=e=>{if(picture.hasPointerCapture(e.pointerId)) point(e)}
  reveal(slider.value)
 }
 function replay(){
  const {question,nova,echo}=json('#conversation')
  const start=$('#turn').innerHTML,ask=$('#choices').innerHTML
  const button=(id,label,style='solid')=>'<button id="'+id+'" class="'+style+'">'+label+'</button>'
  const screens={
   ask:['Nova suggests',nova,button('inspect','Inspect handoff'),'reset'],
   inspect:['What Echo would see','“'+question+'”<br><b>Nova</b> / '+nova,button('approve','Share with Echo')+button('deny','Keep private','outline'),'ask'],
   approve:['Echo suggests',echo,button('again','Start again'),'inspect'],
   deny:['Kept private','Nothing was shared with Echo. Nova’s suggestion stays with you.',button('again','Start again'),'inspect']
  }
  function go(state){
   const screen=screens[state]
   $('#approved-path').hidden=state!=='approve'
   $('#approved-path').open=false
   $('#turn').innerHTML=screen?'<h2>'+screen[0]+'</h2><p>'+screen[1]+'</p>':start
   $('#choices').innerHTML=screen?screen[2]+button('back','← Back','plain'):ask
   if(screen) $('#back').dataset.to=screen[3]
   $('#choices button').focus({preventScroll:true})
  }
  $('#choices').onclick=e=>{
   const b=e.target.closest('button')
   if(b)go(b.dataset.to||b.id)
  }
  $('#reset').onclick=()=>go('reset')
  $('#approved-path').hidden=true
  const film=$('#film'),video=$('video')
  function fallback(){
   film.hidden=false;video.hidden=true
   $('#film span').textContent='Try video again'
   $('#video-description').textContent='This viewer could not play the recording. Try the LinkedIn version below or read the transcript above.'
  }
  video.onerror=fallback
  film.onclick=async()=>{
   video.hidden=false;film.hidden=true
   video.src=asset(video.dataset.src)
   video.focus()
   try{await video.play()}catch{fallback()}
  }
 }
 function cat(){
  const angle=$('#angle'),el=$('#isla-img'),view=$('#catview')
  const angles=[0,30,60,90,120,150,180,210,222]
  function pose(key){
   const turn=key==='turn',tug=key==='tug', n=angles[+angle.value]
   view.classList.toggle('motion',!turn)
   $('#background').hidden=!turn
   $('#degrees').textContent=n+'°'
   angle.setAttribute('aria-valuetext',n+' degrees')
   el.src=asset('/media/'+(turn?'angle-'+n:tug?'tug-22':'reel-60')+'.webp')
   el.alt=turn?'Isla’s native model at '+n+' degrees':tug?'Isla facing forward as she tugs':'Isla springing after the pointer'
   all('[data-pose]').forEach(b=>pressed(b,b.dataset.pose===key))
  }
  bind('[data-pose]','click',e=>pose(e.currentTarget.dataset.pose))
  bind('[data-dark]','click',e=>{
   view.classList.toggle('dark',e.currentTarget.dataset.dark==='true')
   all('[data-dark]').forEach(b=>pressed(b,b===e.currentTarget))
  })
  angle.oninput=()=>pose('turn')
  pose('turn')
 }
 function trace(){
  const samples=json('#fixtures'), fields=['sugar','salt','fat'],limits=[22.5,1.5,17.5]
  const explain={
   oats:'All three values are below the thresholds. The A grade keeps the first band.',
   cola:'No thresholds are crossed, but grade E sets the stricter band.',
   nutella:'Sugar and fat exceed the thresholds. Grade E agrees with the stricter band.'
  }
  function run(id){
   const f=samples.find(item=>item.id===id)
   const valid=fields.every(k=>Number.isFinite(f[k])) && /^[ABCDE]$/.test(f.nutriScore)
   const count=fields.filter((k,i)=>f[k]>limits[i]).length
   const grade=['AB','C','DE'].findIndex(g=>g.includes(f.nutriScore))
   const label=['healthy','moderate','unhealthy'][Math.max(Math.min(2,count),grade)]
   const step=(name,text)=>'<div><h3>'+name+'</h3><p>'+text+'</p></div>'
   const info=fields.map(k=>k+' '+(f[k]===null?'missing':f[k]+' g')).join(' · ')
   $('#trace').innerHTML='<span class="small">'+(f.barcode||'Synthetic input')+'</span><h2>'+f.product+'</h2>'+
    step('01 / Open Food Facts',info+' per 100 g. Nutri-Score '+f.nutriScore+'.')+
    step('02 / JavaScript rules',valid?count+' of 3 limits exceeded. Result “'+label+'”.':'Stop · insufficient_data. A required value is missing.')+
    step('03 / Groq via n8n',valid?'Illustrative explanation · '+explain[id]:'Skipped. There is no rating to explain.')
   all('[data-case]').forEach(b=>pressed(b,b.dataset.case===id))
  }
  bind('[data-case]','click',e=>run(e.currentTarget.dataset.case))
  run(samples[0].id)
 }
 function inquiry(){
  const form=$('#inquiry'),status=$('#status'),btn=form.querySelector('button')
  const production=location.protocol==='https:' && ['jamaalrandall.com','www.jamaalrandall.com'].includes(location.hostname) && !window.portfolioReview
  if(!production)status.textContent='Preview only. Sending is disabled.'
  const msg=form.elements.namedItem('message')
  msg.oninput=()=>msg.setCustomValidity('')
  form.onsubmit=async e=>{
   e.preventDefault()
   if(btn.disabled)return
   if(!msg.value.trim())msg.setCustomValidity('Please enter a message.')
   if(!form.reportValidity())return
   if(!production){status.textContent='Preview only. Your message was not sent.';return}
   btn.disabled=true
   status.textContent='Sending…'
   try{
    const response=await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(form)).toString()})
    if(!response.ok)throw Error()
    form.reset()
    status.textContent='Thank you. Your message was sent.'
   }catch{status.textContent='I couldn’t receive that message. Try again or use the email link.'}
   finally{btn.disabled=false}
  }
 }
 function init(){
  detach()
  document.documentElement.classList.add('js')
  navigation()
  if($('#song'))song()
  if($('#split'))comparison()
  if($('#replay'))replay()
  if($('#angle'))cat()
  if($('#trace'))trace()
  if($('#inquiry'))inquiry()
 }
 window.setupPortfolio=init
 init()
})()
