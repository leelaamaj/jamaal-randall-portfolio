(() => {
 'use strict'
 const $ = sel=>document.querySelector(sel)
 const all = sel=>[...document.querySelectorAll(sel)]
 const bind = (sel,ev,fn)=>all(sel).forEach(el=>el.addEventListener(ev,fn))
 const json = sel=>JSON.parse($(sel).textContent)
 const asset = name=>window.portfolioMedia?.[name] || name
 const pressed = (el,condition)=>el.setAttribute('aria-pressed',String(condition))
 let detach = ()=>{}
 // Only the tips move. Each frame comes from the song clock, including after a seek.
 function portraitSpectrum(ring,clock){
  const {fps,bands,frames,data}=json('#spectrum')
  const bytes=atob(data),stride=bands+2,levels=new Float32Array(bands+1)
  const bars=ring.querySelector('[data-bars]'),outline=ring.querySelector('.grooves circle')
  const peaks=ring.querySelector('[data-peaks]'),bloom=ring.querySelector('[data-bloom]')
  const stops=ring.querySelectorAll('#portrait-ink stop')
  const face=ring.closest('[data-face]')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const points=Array.from({length:144},(_,i)=>{
   const a=i*Math.PI/72-Math.PI/2
   const x=Math.cos(a),y=Math.sin(a)
   const at=r=>(320+x*r).toFixed(1)+' '+(320+y*r).toFixed(1)
   // Mirror the spectrum, with bass at the sides and treble at the top.
   const side=Math.min(i,144-i)
   const f=side<=36?(36-side)*(bands-1)/36:(side-36)*(bands-4)/36
   const lo=Math.floor(f),hi=Math.min(lo+1,bands-1)
   const detail=(side*7+3)%bands
   const idle=bytes.charCodeAt(Math.floor(side*(frames-1)/72)*stride+bands)
   // Push hardest at the bass bands on either side. The arc between them
   // still rises on every kick, leaving room for the other frequencies.
   const weight=.69+.21*x*x+.10*Math.cos(6*a)
   return {at,lo,hi,mix:f-lo,detail,weight,cap:i%2===0,rest:.09+.25*Math.sqrt(idle/255)}
  })
  let playing=false,raf=0,last=-1,base,span,gain
  function layout(){
   const size=Math.min(78,Math.max(44,Number(ring.dataset.portraitSize)||56))
   gain=Math.min(100,Math.max(0,Number(ring.dataset.bass??80)))/100
   base=3.2*size+16
   span=Math.min(118,302-base)
   outline.setAttribute('r',base-8)
   stops.forEach((stop,i)=>stop.setAttribute('offset',(base+span*i/2)/320))
   for(const p of points)p.start='M'+p.at(base)+'L'
   last=-1
  }
  function paint(live){
   const time=live?Math.max(0,Math.min(frames-1,clock()*fps)):-1
   if(time===last&&live)return
   last=time
   let kick=0,peak=0
   if(live){
    const frame=Math.floor(time),mix=time-frame
    const sample=(j,ago=0)=>{
     const a=(frame-ago)*stride+j,b=Math.min(a+stride,bytes.length-stride+j)
     return (bytes.charCodeAt(a)*(1-mix)+bytes.charCodeAt(b)*mix)/255
    }
    for(let j=0;j<=bands;j++)levels[j]=sample(j)
    kick=gain*sample(bands+1)
    // A short peak hold leaves a dotted contour as the bars fall back.
    // Read past samples directly so pause, seeking and slow displays agree.
    peak=kick
    for(let n=1;n<=4&&n<=frame;n++){
     peak=Math.max(peak,gain*sample(bands+1,n)*(1-.05*n*n))
    }
   }
   let path='',caps=''
   for(const p of points){
    const level=levels[p.lo]*(1-p.mix)+levels[p.hi]*p.mix
    const body=live ? .065+.32*level+.115*levels[p.detail]+.10*levels[bands] : p.rest
    const edge=base+span*body,travel=span*(1-body)*p.weight
    path+=p.start+p.at(edge+travel*kick)
    if(live&&p.cap)caps+='M'+p.at(edge+travel*peak+10)+'h.1'
   }
   bars.setAttribute('d',path)
   peaks.setAttribute('d',caps)
   peaks.setAttribute('opacity',live ? .25+.64*peak : 0)
   bloom.setAttribute('opacity',.12*kick+.05*peak)
  }
  function tick(){
   paint(true)
   raf=window.requestAnimationFrame(tick)
  }
  function refresh(){
   if(raf)window.cancelAnimationFrame(raf)
   raf=0
   if(!playing||reduce.matches||ring.hasAttribute('data-no-motion'))paint(false)
   else if(!face.hidden&&!document.hidden&&window.requestAnimationFrame)tick()
  }
  const changes=new MutationObserver(()=>{layout();refresh()})
  changes.observe(ring,{attributeFilter:['data-portrait-size','data-bass','data-no-motion']})
  changes.observe(face,{attributeFilter:['hidden']})
  reduce.addEventListener('change',refresh)
  document.addEventListener('visibilitychange',refresh)
  layout()
  refresh()
  return {
   play(value){playing=value;refresh()},
   destroy(){
    if(raf)window.cancelAnimationFrame(raf)
    changes.disconnect()
    reduce.removeEventListener('change',refresh)
    document.removeEventListener('visibilitychange',refresh)
   }
  }
 }

 function cardHover(card){
  // Measure the stationary wrapper so the moving edges never chase the pointer.
  const area=card.closest('.card-hitbox')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const controller=new AbortController()
  const options={signal:controller.signal}
  const reset=()=>{
   card.classList.remove('tilting')
   card.style.removeProperty('--tilt-x')
   card.style.removeProperty('--tilt-y')
  }
  const clamp=n=>Math.max(-1,Math.min(1,n))
  const follow=e=>{
   const tilt=Number(card.dataset.tilt??4)
   if(e.pointerType!=='mouse'||motion.matches||!tilt||$('#song')?.open){reset();return}
   if(e.buttons)return
   const {left,top,width,height}=area.getBoundingClientRect()
   if(!width||!height)return
   const x=clamp(2*(e.clientX-left)/width-1)
   const y=clamp(2*(e.clientY-top)/height-1)
   card.style.setProperty('--tilt-x',(y*tilt*.8).toFixed(2)+'deg')
   card.style.setProperty('--tilt-y',(-x*tilt).toFixed(2)+'deg')
   card.classList.add('tilting')
  }
  area.addEventListener('pointerenter',follow,options)
  area.addEventListener('pointermove',follow,options)
  area.addEventListener('pointerleave',reset,options)
  area.addEventListener('pointercancel',reset,options)
  area.addEventListener('click',()=>{if($('#song')?.open)reset()},options)
  window.addEventListener('blur',reset,options)
  document.addEventListener('visibilitychange',reset,options)
  motion.addEventListener('change',reset)
  return ()=>{
   controller.abort()
   motion.removeEventListener('change',reset)
   reset()
  }
 }

 function cardNavigation(){
  const card=$('.paper'),faces=all('.faces > section[data-face]'),options=$('.services')
  const releaseHover=cardHover(card)
  const front=$('#identity'),home=$('.go-home')
  const aliases={experience:'about',offers:'contact'}
  const summary=options.querySelector('summary')
  const show=(focus=true)=>{
   const key=location.hash.replace(/^#(home\/)?/,'')
   const face=faces.find(el=>el.id===(aliases[key]||key))||front
   const trigger=card.dataset.current
   card.dataset.current=face.id
   faces.forEach(el=>el.hidden=el!==face)
   home.hidden=face===front
   options.open=false
   if(focus||face!==front){
    const target=face===front?$(trigger==='about'?'.portrait-ring':'.view-work'):face
    target.focus({preventScroll:true})
    if(window.scrollY>0)window.scrollTo(0,0)
   }
  }
  const outside=e=>{if(!options.contains(e.target))options.open=false}
  const escape=e=>{
   if(e.key!=='Escape'||$('#song')?.open)return
   if(options.open){
    options.open=false
    summary.focus()
   }else if(!home.hidden)home.click()
  }
  show(false)
  window.addEventListener('hashchange',show)
  document.addEventListener('click',outside)
  document.addEventListener('focusin',outside)
  document.addEventListener('keydown',escape)
  detach=()=>{
   releaseHover()
   window.removeEventListener('hashchange',show)
   document.removeEventListener('click',outside)
   document.removeEventListener('focusin',outside)
   document.removeEventListener('keydown',escape)
  }
 }
 function navigation(){
  if($('.paper')){cardNavigation();return}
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
  const ring=$('.portrait-ring'),mini=$('.mini')
  const modal=$('#song'), time=$('#time'), hand=$('#needle')
  const progress=$('#progress'),wave=$('.wave'),elapsed=$('#elapsed'),stamp=$('#stamp')
  const buttons=all('[data-play]'),errors=all('[data-player-error]'),quick=$('.quick-pause')
  const {duration_seconds,columns,rows}=json('#measurements')
  const readings=new Map(rows.map(row=>[row[columns.indexOf('t_seconds')],row]))
  const cues=all('[data-cue]')
  let restore,lastCue,lastSecond=-1,position=0,finished=false
  let active=false,pending=false,offscreen=false,disposed=false,request=0
  let recording=null,stream=typeof window.Audio!=='function',queuedSeek=null
  const spectrum=ring&&portraitSpectrum(ring,()=>recording?.currentTime??position)

  function updateControls(playing){
   active=playing
   ring?.classList.toggle('turning',playing)
   spectrum?.play(playing)
   mini?.classList.toggle('started',playing||position>0)
   const action=pending?'Cancel':playing?'Pause':finished?'Replay':'Play'
   for(const button of buttons){
    button.querySelector('[data-action]').textContent=action
    button.setAttribute('aria-label',action+' JAZZMAN by Lee Wolfé')
    button.classList.toggle('playing',playing)
    if(pending)button.setAttribute('aria-busy','true')
    else button.removeAttribute('aria-busy')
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
   mini?.classList.toggle('started',active||position>0)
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
  // Start the approved recording in the original click. Only the fallback uses SoundCloud.
  function seekRecording(){
   if(!recording||queuedSeek===null||recording.readyState<1)return
   recording.currentTime=queuedSeek
   queuedSeek=null
  }
  function recordingError(){
   release()
   showHelp('The recording couldn’t play. Listen on')
   for(const error of errors){
    const retry=document.createElement('button')
    retry.type='button'
    retry.dataset.streamRetry=''
    retry.textContent='Try SoundCloud here'
    retry.onclick=()=>{stream=true;toggle()}
    error.append(' ',retry)
   }
  }
  function createRecording(){
   const track=recording=new Audio()
   const current=()=>!disposed&&recording===track
   track.preload='none'
   track.setAttribute('playsinline','')
   queuedSeek=position||null
   track.onloadedmetadata=()=>{if(current())seekRecording()}
   track.ontimeupdate=()=>{
    if(current()&&!finished&&queuedSeek===null&&Number.isFinite(track.currentTime))
     draw(track.currentTime)
   }
   track.onplaying=()=>{
    if(!current()||track.paused)return
    endWait()
    updateControls(true)
   }
   track.onpause=()=>{
    if(current()&&!pending&&track.paused)updateControls(false)
   }
   track.onended=()=>{
    if(!current()||!track.ended)return
    endWait()
    finished=true
    draw(duration_seconds,true)
    updateControls(false)
   }
   track.onerror=()=>{if(current())recordingError()}
   track.src=asset('/media/jazzman.mp3')
   return track
  }
  async function startRecording(){
   const attempt=++request
   pending=true
   updateControls(false)
   deadline=setTimeout(()=>{
    if(attempt===request&&pending&&!disposed)recordingError()
   },12000)
   try{
    const track=recording||createRecording()
    await track.play()
   }catch{
    if(!disposed&&attempt===request)recordingError()
   }
  }
  // Attach the SDK before the frame can send READY. The frame can also work on its own.
  let frame,widget,ready=false,deadline,loaderTimer,helpTimer,unbind=()=>{},cancelLoad=()=>{}
  const alternatives=['soundcloud.com','open.spotify.com','music.apple.com']
   .map(host=>$('.platforms a[href^="https://'+host+'/"]')).filter(Boolean)
  const slot=()=>$(modal.open?'#song [data-widget]':'.player [data-widget]')
  function endWait(){
   clearTimeout(deadline)
   clearTimeout(loaderTimer)
   clearTimeout(helpTimer)
   cancelLoad()
   cancelLoad=()=>{}
   pending=false
  }
  function release(){
   request++
   endWait()
   if(recording){
    const track=recording
    recording=null
    queuedSeek=null
    track.pause()
    track.removeAttribute('src')
    track.load()
   }
   unbind()
   unbind=()=>{}
   frame?.remove()
   frame=widget=null
   ready=false
   notice()
   updateControls(false)
  }
  function pause(){
   if(recording&&!pending){
    request++
    recording.pause()
    updateControls(false)
    return
   }
   if(pending||!ready){release();return}
   try{widget.pause()}catch{release()}
   updateControls(false)
  }
  function seek(s){
   finished=false
   draw(s,true)
   if(recording){
    queuedSeek=position
    seekRecording()
   }else if(ready){
    try{widget.seekTo(Math.round(position*1000))}catch{nativeFallback()}
   }
   updateControls(active)
  }
  function showHelp(message){
   notice(message)
   for(const error of errors){
    alternatives.forEach((source,i)=>{
     const link=source.cloneNode(false)
     link.textContent=source.firstChild.textContent.trim()
     link.setAttribute('aria-label','Open JAZZMAN on '+link.textContent)
     error.append(i?' · ':' ',link)
    })
   }
  }
  function blocked(){
   release()
   showHelp('This view couldn’t load the player. Listen on')
  }
  function createFrame(){
   const params=new URLSearchParams({
    url:'https://api.soundcloud.com/tracks/2087883936',
    auto_play:'false',download:'false',buying:'false',sharing:'false',
    show_comments:'false',show_playcount:'false',show_artwork:'false',
    visual:'false',color:'#1925fa'
   })
   const el=document.createElement('iframe')
   el.title='JAZZMAN by Lee Wolfé on SoundCloud'
   el.referrerPolicy='strict-origin-when-cross-origin'
   // Only created in response to Play. This lets the click reach the cross-origin widget.
   el.allow='autoplay'
   el.src='https://w.soundcloud.com/player/?'+params
   el.onerror=()=>{if(!disposed&&el===frame)blocked()}
   frame=el
   slot().replaceChildren(el)
   return el
  }
  function nativeFallback(){
   // Keep the native controls when the JS bridge is unavailable. Discard only stale commands.
   if(frame&&(!slot().contains(frame)||ready&&pending))release()
   else{
    request++
    endWait()
    unbind()
    unbind=()=>{}
    widget=null
    ready=false
    updateControls(false)
   }
   if(!frame)createFrame()
   showHelp('If the player is unavailable, listen on')
  }
  function beginWait(){
   const attempt=request
   pending=true
   updateControls(false)
   deadline=setTimeout(()=>{
    if(attempt===request&&pending&&!disposed)nativeFallback()
   },8000)
  }
  function requestPlay(){
   // Some browsers require a second tap in the widget itself. Reveal it without
   // replacing the frame or resetting its position while waiting for PLAY.
   const attempt=request
   helpTimer=setTimeout(()=>{
    if(attempt===request&&pending&&ready&&!disposed)
     showHelp('Still waiting for playback? Listen on')
   },1500)
   try{widget.play()}catch{nativeFallback()}
  }
  function connect(){
   const attempt=++request
   beginWait()
   const current=()=>!disposed&&attempt===request
   function attach(){
    if(!current())return
    clearTimeout(loaderTimer)
    if(!window.SC?.Widget){nativeFallback();return}
    const api=window.SC.Widget
    const w=widget=api(createFrame())
    const events=[]
    function on(key,fn){
     const event=api.Events[key]
     if(!event)return
     events.push(event)
     w.bind(event,data=>{if(current())fn(data)})
    }
    unbind=()=>{for(const event of events)try{w.unbind(event)}catch{}}
    on('ERROR',blocked)
    on('PLAY',()=>{
     endWait()
     notice()
     if(finished)draw(0,true)
     finished=false
     updateControls(true)
    })
    on('PAUSE',()=>{
     // A stopped initial state or a seek can report PAUSE before PLAY.
     if(pending)return
     updateControls(false)
    })
    on('FINISH',()=>{
     if(pending||finished)return
     finished=true
     draw(duration_seconds,true)
     updateControls(false)
    })
    function sync(event){
     if(!finished&&Number.isFinite(event?.currentPosition))draw(event.currentPosition/1000)
    }
    on('PLAY_PROGRESS',event=>{if(active)sync(event)})
    on('SEEK',sync)
    on('READY',()=>{
     if(ready)return
     ready=true
     if(!pending)return
     try{
      if(position>0)w.seekTo(Math.round(position*1000))
      requestPlay()
     }catch{nativeFallback()}
    })
   }
   function start(){
    if(!current())return
    try{attach()}catch{nativeFallback()}
   }
   if(window.SC?.Widget){start();return}
   let script=$('script[data-soundcloud]')
   if(!script){
    script=document.createElement('script')
    script.dataset.soundcloud=''
    script.src='https://w.soundcloud.com/player/api.js'
    script.async=true
    script.onerror=()=>script.remove()
   }
   const fallback=()=>{
    if(!current())return
    script.remove()
    nativeFallback()
   }
   script.addEventListener('load',start,{once:true})
   script.addEventListener('error',fallback,{once:true})
   cancelLoad=()=>{
    script.removeEventListener('load',start)
    script.removeEventListener('error',fallback)
   }
   loaderTimer=setTimeout(fallback,3000)
   if(!script.isConnected)document.head.append(script)
  }
  function toggle(){
   if(disposed)return
   if(pending||active){pause();return}
   if(finished||position>=duration_seconds)seek(0)
   notice()
   if(!stream){startRecording();return}
   if(ready){
    beginWait()
    requestPlay()
   }else{
    if(frame)release()
    connect()
   }
  }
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
   if(frame&&!ready&&!pending){release();nativeFallback()}
   quick.hidden=true
   draw(position,true)
   modal.scrollTop=0
  })
  bind('[data-close]','click',()=>modal.close())
  modal.addEventListener('close',()=>{
   if(disposed||modal.open)return
   pause()
   if(frame&&modal.contains(frame))release()
   notice()
   restore?.focus({preventScroll:true})
  })
  modal.onclick=e=>{if(e.target===modal){
   const box=modal.getBoundingClientRect()
   if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) modal.close()
  }}
  for(const control of [progress,time])control.oninput=()=>seek(+control.value)
  cues.forEach(el=>{el.onclick=()=>seek(+el.dataset.cue)})
  draw(0)
  window.addEventListener('pagehide',release)
  const releaseNavigation=detach
  detach=()=>{
   disposed=true
   pause()
   observer?.disconnect()
   window.removeEventListener('pagehide',release)
   release()
   spectrum?.destroy()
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
