import {readFileSync,statSync} from 'node:fs'
import {projects, contacts as c, titles} from './projects.ts'
const read = f => JSON.parse(readFileSync(f,'utf8'))
const data = read('static/media/jazzman-features.json')
const cases = read('src/snackcheck.json').examples
const root = 'https://jamaalrandall.com'
const arrow = '<svg class="arrow" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20 20 4M5 4h15v15"/></svg>'
const mark = '<span class="mono" aria-hidden="true">JR</span>'
const vinyl = '<span class="vinyl" aria-hidden="true"></span>'
const resume = `<a class="resume" href="${c.resume}" target="_blank" rel="noopener">Résumé ${arrow}</a>`
const link = (url,text,cls="line")=>`<a class="${cls}" href="${url}">${text} ${arrow}</a>`
const social = `${link(c.linkedin,'LinkedIn')} ${link(c.github,'GitHub')}`
export const route = id=>id==='home'?'/':'/'+id+'/'
export function header(id){
 return `<a href="#main" class="skip">Skip to content</a><header class="head wrap">
 <a class="brand" href="/" aria-label="Jamaal Randall, home">${mark}<span>Jamaal Randall</span></a>
 <nav aria-label="Main"><a href="/#work">Work</a>
 <div id="nav-extra"><a href="/engineering/" ${id==='engineering'?'aria-current="page"':''}>Engineering</a><a href="/#about">About</a><a class="contact-link" href="/#contact">Contact ${arrow}</a></div>
 ${resume}<button id="menu" type="button" aria-controls="nav-extra" aria-expanded="false" aria-label="More links"><span></span><span></span></button>
 </nav></header>`
}
export const footer = `<footer class="wrap"><a href="/" class="brand" aria-label="Home">${mark}<span>Jamaal Randall</span></a><a href="/build/">How I built this site</a><a href="#main" class="top">Back to top ↑</a></footer>`
const img = (file,alt,w,h,attr='loading="lazy"')=>`<img src="/media/${file}" alt="${alt}" width="${w}" height="${h}" ${attr}>`
const disc = img('jazzman-record.svg','',1000,1000,'')
const single = 'https://music.apple.com/us/album/jazzman-single/1813529685'
const services = [
 ['Spotify','https://open.spotify.com/track/2qTCBDQrQHYWhCAJcjznpC'],
 ['Apple Music','https://music.apple.com/us/album/jazzman/1813529685?i=1813529686'],
 ['YouTube','https://youtu.be/3DGrTT_gNW4'],
 ['SoundCloud','https://soundcloud.com/leelaamajwolfe/jazzman'],
 ['Amazon Music','https://music.amazon.com/albums/B0F87X79SQ?trackAsin=B0F87WZDGT'],
 ['TIDAL','https://listen.tidal.com/track/435105927'],
 ['Deezer','https://www.deezer.com/track/3360849811'],
 ['Pandora','https://www.pandora.com/TR:159337796']
]
const serviceLink = ([name,href])=>`<a href="${href}" target="_blank" rel="noopener noreferrer">${name} ${arrow}</a>`
const platforms = `<div class="platforms" role="group" aria-label="Listen to JAZZMAN on your music service">
 ${services.slice(0,3).map(serviceLink).join('')}
 <details><summary>More<span aria-hidden="true"></span></summary><div>${services.slice(3).map(serviceLink).join('')}</div></details></div>`
const sleeve = img(projects.find(p=>p.id==='jazzman').image+'.webp','Original JAZZMAN single cover by Lee Wolfé. A black-and-white silhouette in a dim hallway, with a silver emblem at lower left.',1000,1000,'fetchpriority="high" class="sleeve"')
const recordButton = `<span class="song-action">${vinyl} See the song</span>`
// The seek strip is a downsampled view of the single's real level measurements.
const levelColumn = data.columns.indexOf('energy_rms_dbfs')
const powers = data.rows.map(row=>10**(row[levelColumn]/10))
const groups = Array.from({length:Math.ceil(powers.length/3)},(_,i)=>{
 const bucket=powers.slice(i*3,i*3+3)
 return bucket.reduce((sum,value)=>sum+value,0)/bucket.length
})
const peak = Math.max(...groups)
const wave = groups.map((power,i)=>{
 const height=Math.max(3,Math.round(34*power/peak))
 return 'M'+(i*4+2)+' '+(18-height/2)+'v'+height
}).join('')
const playButton = `<button type="button" data-play aria-label="Play JAZZMAN by Lee Wolfé">
 <span class="play-icon" aria-hidden="true"></span>
 <span class="track-name"><span><span data-action>Play</span> JAZZMAN</span><span class="byline">Lee Wolfé</span></span>
</button>`
const feedback = `<div data-widget></div><p class="player-error" role="status" data-player-error hidden></p>`
const player = `<div class="player" role="group" aria-label="JAZZMAN audio player">
 <div class="player-row">
 ${playButton}
 <div class="wave">
 <svg viewBox="0 0 260 36" preserveAspectRatio="none" aria-hidden="true"><path d="${wave}"/></svg>
 <svg class="elapsed" viewBox="0 0 260 36" preserveAspectRatio="none" aria-hidden="true"><path d="${wave}"/></svg>
 <input id="progress" type="range" min="0" max="192" step="1" value="0" aria-label="Seek in JAZZMAN" aria-valuetext="0:00 of 3:12">
 </div>
 <span class="clock"><span id="elapsed">0:00</span> / 3:12</span>
 <button type="button" class="listen" data-record aria-haspopup="dialog">${recordButton}</button>
 </div>
 ${platforms}
 ${feedback}
 <button type="button" class="quick-pause" hidden>Pause JAZZMAN</button>

</div>`
const cueList = [
 [0,'Club lights','01-lighting-study','A club in amber light. A woman in red looks straight at us.'],
 [13,'The audience','05-eyeless-audience','The men seated behind her have no eyes.'],
 [152,'The reveal','03-reveal-poster','The woman looks through the rain on a car window.']
]
const song = `<dialog id="song" aria-labelledby="song-title">
 <div class="topline"><div><span class="small">JAZZMAN / Lee Wolfé</span><h2 id="song-title">See the song</h2></div>
 <button class="outline" data-close autofocus>Close <span aria-hidden="true">×</span></button></div>
 <div class="instrument">
 <div class="turntable"><div class="platter">${disc}<div id="needle" aria-hidden="true"><i></i></div></div>
 <div class="transport">${playButton}<span id="stamp">0:00</span><span>/ 3:12</span></div>
 <input id="time" type="range" min="0" max="192" value="0" step="1" aria-label="Seek in JAZZMAN" aria-describedby="song-notes">
 ${feedback}
 <dl class="values">${[['level','Level','dBFS'],['bright','Brightness','Hz'],['onset','Onsets','relative']].map(([k,l,u])=>`<div><dt>${l}</dt><dd><strong id="${k}"></strong> ${u}</dd></div>`).join('')}</dl>
 </div>
 <div class="cuebox"><div id="cue-art"></div>
 <div class="cues">${cueList.map(([s,n,f,alt],i)=>`<button data-cue="${s}" data-image="/media/${f}.webp" data-alt="${alt}" aria-pressed="${!i}"><span>${['0:00','0:13','2:32'][i]}</span>${n}</button>`).join('')}</div>
 <p id="song-notes">Press play or explore in silence. The outer ring traces level, the inner ring follows brightness and the small marks track sound onsets. I paired the recording with three scenes from my AI-assisted video treatment.</p></div>
 </div>
 </dialog><script id="measurements" type="application/json">${JSON.stringify(data)}</script>`
function home(){
 return `<section class="hero">
 <div class="intro"><h1>Jamaal<br>Randall<span>.</span></h1>
 <p class="role">AI Creative Technologist</p>
 <p class="bio">I make music as Lee Wolfé. I build tools for the work around a song, from testing a chorus to imagining the world of a music video.</p>
 <div class="actions">${link('/jazzman/','Explore JAZZMAN','solid')}<a class="line" href="/ora/">Try O.R.A.</a></div></div>
 <div class="album"><div class="jacket"><button class="record" data-record aria-label="Pull out the record and see the song">${disc}</button><a href="/jazzman/" aria-label="Explore JAZZMAN">${sleeve}</a></div>
 ${player}</div></section>
 <section class="work" id="work"><div><h2>Selected<br> work</h2><a class="small work-link" href="/jazzman/">01 / JAZZMAN ${arrow}</a></div>
 ${projects.slice(1).map((p,i)=>`<a class="project" href="/${p.id}/"><div>${img(p.image+'.webp','',860,573)}</div><div class="project-name"><h3>${p.name}</h3>${arrow}</div><p>${p.label}</p></a>`).join('')}</section>
 <section class="about" id="about"><div class="portrait">${img('jamaal-760.webp','Jamaal Randall smiling',760,760,'loading="lazy" srcset="/media/jamaal-400.webp 400w, /media/jamaal-760.webp 760w" sizes="(max-width: 680px) 90vw, 34vw"')}</div>
 <div><div class="small">Los Angeles, CA</div><h2>About me</h2>
 <p class="lead">I’m a full-stack developer and recording artist. I’ve been on both sides of a release, making the record and figuring out how to get it heard.</p>
 <p>At Venice Music, I used streaming data to help plan artist campaigns. These days I build AI workflows at Heirs of Afrika and prototype the creative tools I wish I had in the studio.</p>
 <div id="experience" class="roles"><p><b>Heirs of Afrika</b><span>AI &amp; Growth Strategy Consultant · Present</span></p><p><b>Venice Music</b><span>Senior Marketing Strategist · Through 2025</span></p>
 <p><b>4Geeks Academy</b><span>AI Engineering · Expected 2027</span></p><p><b>Cal Poly Pomona</b><span>B.A. Music Industry Studies · 2017</span></p></div>
 ${link('/engineering/','Explore engineering')}</div></section>
 <div id="offers"></div><section id="contact" class="contact"><div><h2>Let’s talk<span>.</span></h2>
 <p class="lead">Have a role in mind or a project worth trying together?</p>
 <a class="line address" href="mailto:${c.email}">${c.email}</a>
 <div class="social">${social}</div></div>
 <form id="inquiry" name="portfolio-inquiry" method="POST" action="/" data-netlify="true" data-netlify-honeypot="bot-field">
 <input type="hidden" name="form-name" value="portfolio-inquiry"><input type="hidden" name="page" value="jamaalrandall.com">
 <label hidden>Leave empty<input name="bot-field" tabindex="-1" autocomplete="off"></label>
 <label>Name<input name="name" required maxlength="100" autocomplete="name" pattern=".*[^ ].*" title="Enter your name"></label>
 <label>Email<input name="email" required type="email" maxlength="254" autocomplete="email"></label>
 <label class="wide">What’s on your mind?<select name="interest" required><option value="">Choose a topic</option><option>Creative technology role</option><option>Music or campaign collaboration</option><option>Engineering project</option><option>Something else</option></select></label>
 <label class="wide">Message<textarea name="message" rows="3" required maxlength="4000"></textarea></label>
 <div class="wide"><button class="solid" type="submit">Send message ${arrow}</button><p id="status" role="status"></p></div></form></section>${song}`
}
const back = `<a href="/#work" class="back">← All work</a>`
const index = p => '0'+(projects.indexOf(p)+1)
function projectPage(p){
 const next=projects[(projects.indexOf(p)+1)%projects.length]
 return `<article class="case ${p.id}"><div class="crumb">${back}<span class="small">${index(p)} / 04</span></div>
 <div class="case-top"><span class="small">${p.label}</span><h1>${p.name}</h1><p class="lead">${p.summary}</p></div>
 ${{jazzman,ora,isla,snackcheck}[p.id]()}
 <section class="how"><div><h2>How I built it</h2><p>${p.tech}</p></div><dl>${p.notes.map((v,i)=>`<div><dt>${['My role','Design decision','Tradeoff','Evidence'][i]}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
 <a class="next" href="/${next.id}/"><span class="small">Next project / ${index(next)}</span><span>${next.name} ${arrow}</span></a></article>`
}
function jazzman(){
 return `<section class="feature"><a class="cover" href="${single}" aria-label="Open JAZZMAN by Lee Wolfé on Apple Music">${sleeve}</a><div>
 <div class="small">Lee Wolfé / May 2, 2025</div><h2>Inside the record</h2>
 <p>I took 193 measurements from my recording and drew them around the grooves. Play the single, then open “See the song” to watch the needle follow the music.</p>
 ${player}
 <noscript>${disc}<p>The outer line shows level and the inner line shows brightness. Dashes mark onsets. My story cues are club lights at 0:00, the audience at 0:13 and the reveal at 2:32.</p></noscript></div></section>
 <section id="study" class="study"><div><div class="small">AI-assisted video treatment</div><h2>The Only Witness</h2>
 <p class="lead">Everyone hears him. Only she can see him.</p>
 <p>For the video, I imagined a singer facing a room full of people with no eyes. The woman in red looks back. Move the divider and watch the two men behind her.</p>
 <div class="switches"><button data-split="0">Before</button><button data-split="50">Split</button><button data-split="100">After</button></div>
 <label class="hint" for="split">Amount of the eyeless reveal</label><input id="split" type="range" min="0" max="100" value="50"></div>
 <div id="comparison">${img('01-lighting-study.webp','Before. Two men look towards the camera behind the woman.',576,1024)}${img('05-eyeless-audience.webp','After. Both men have lost their eyes.',576,1024)}<i></i></div></section>
 <section class="process"><div class="small">20 nodes in Fuser</div><h2>From a single to a scene</h2>
 <div class="story">${img('04-storyboard.webp','Three shots of a candlelit crowd, the woman in red and a rain-streaked car window.',1024,683)}${img('03-reveal-poster.webp','JAZZMAN reveal poster',683,1024)}</div>
 <ol><li><b>01 / Brief</b>I wrote the premise around a room of unreliable witnesses.</li><li><b>02 / Stills</b>I directed the light and selected GPT Image frames for the storyboard and reveal poster.</li><li><b>03 / Sequence</b>I ordered three shots and used Seedance to make a five-second silent vertical teaser.</li><li><b>04 / Release</b>I drafted social copy around two different opening hooks.</li></ol></section>${song}`
}
export const controls = { question:'Should the chorus come before the first verse?', nova:'Test it with three listeners. Ask each one which line they remember after one listen.', echo:'Compare two arrangements with the same three listeners. Swap the opening order and see which version makes the hook stick.' }
function ora(){
 return `<section class="board"><div class="board-label"><span>Prototype replay · Simulated AI responses</span><button id="reset">Reset ↺</button></div>
 <div id="replay"><div class="sticky"><span class="small">Session note / Lee</span><p>${controls.question}</p></div>
 <div class="reply"><div id="turn" aria-live="polite"><h2>Ask Nova</h2><p>Get a second opinion on the opening of the song. You decide how much Echo sees.</p></div><div class="buttons" id="choices"><button class="solid" id="ask">Ask Nova ${arrow}</button></div></div></div></section>
 <script type="application/json" id="conversation">${JSON.stringify(controls)}</script>
 <details class="transcript"><summary>Read the replay transcript</summary>
 <p><b>Lee</b> / ${controls.question}</p><p><b>Nova</b> / ${controls.nova}</p><p><b>Keep private</b> / No text is shared. Echo stays out of the conversation.</p>
 <details id="approved-path"><summary>Read the separate “Share with Echo” path</summary><p><b>Echo</b> / ${controls.echo}</p></details></details>
 <section class="feature video"><div class="film"><video hidden preload="none" playsinline controls aria-label="Silent whiteboard demonstration" aria-describedby="video-description" data-src="/media/ORA_Whiteboard_Demo.mp4"></video>
 <button id="film" aria-label="Play the original whiteboard recording">${img('ora-poster.webp','O.R.A. interface with a yellow note on the canvas and an assistant thread.',1200,930)}<span>▶ &nbsp; Watch demo · 0:47</span></button></div>
 <div><span class="small">Screen recording / 47 sec</span><h2>Inside the prototype</h2><p id="video-description">In this silent recording I place a chorus idea on the canvas. The assistant panel shows the exchange and the choice to pass a response along.</p>${link('https://www.linkedin.com/feed/update/urn:li:activity:7543444746221056000/','View on LinkedIn')}</div></section>`
}
function isla(){
 return `<section class="viewer"><div id="catview">${img('angle-0.webp','Isla in the native model study, front view',1280,720,'id="isla-img"')}</div><div class="cat-controls"><span class="small">Native render study / 3.3.1</span><h2>Meet Isla</h2>
 <p>My gray tabby, drawn in triangles. Inspect the stripes on her back or catch her playing with the pointer.</p>
 <div class="switches"><button data-pose="turn" aria-pressed="true">Turn</button><button data-pose="tug" aria-pressed="false">Tug</button><button data-pose="reel" aria-pressed="false">Chase</button></div>
 <div class="transport"><label for="angle">Viewing angle</label><output id="degrees" for="angle">0°</output></div>
 <input type="range" id="angle" value="0" min="0" max="8" step="1">
 <div class="switches" id="background"><button data-dark="false" aria-pressed="true">Light</button><button data-dark="true" aria-pressed="false">Dark</button></div>
 <p class="hint">A viewer for captured frames. Your cursor stays entirely in your control.</p></div></section>`
}
function snackcheck(){
 return `<section class="lab"><div class="samples"><span class="small">Offline / Recorded test cases</span><h2>Pick a scan</h2>
 <div class="picker">${cases.map((x,i)=>`<button data-case="${x.id}" aria-pressed="${!i}">${i===3?'Missing sugar':x.product}<span>${x.test}</span></button>`).join('')}</div></div>
 <div id="trace" aria-live="polite"><h2>Quick oats</h2><p>Open Food Facts lists 0 g sugar, 0 g salt and 6.25 g fat per 100 g for this fixture. The rules assign “healthy”.</p><p>The missing-sugar fixture stops with insufficient_data. Groq gets no request.</p></div></section>
 <details class="rules"><summary>How the rules choose a label</summary><p>Per 100 g, the script counts sugar over 22.5 g, salt over 1.5 g and fat over 17.5 g. Zero, one and two or more flags map to “healthy”, “moderate” and “unhealthy”. Grades A or B, C, and D or E map to the same three bands. The stricter result wins.</p></details><p class="credit">Recorded data from <a href="https://world.openfoodfacts.org/">Open Food Facts contributors</a> under <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>. Missing sugar is a synthetic test. The labels are coursework outputs. The sample explanations are illustrative. This demo provides no dietary advice.</p>
 <script type="application/json" id="fixtures">${JSON.stringify(cases)}</script>`
}
function engineering(){
 return `<div class="case-top tech-intro"><span class="small">Jamaal Randall / AI Creative Technologist</span><h1>Engineering<span>.</span></h1>
 <p class="lead">I build full-stack tools for creative work. Here’s where the data goes, what the AI gets to decide and how I test the parts that can go wrong.</p>
 <div class="actions">${resume} ${link(c.github,'GitHub')}</div></div>
 <section class="tech" id="projects" aria-label="Project architectures">
 ${projects.map(p=>`<article id="${p.id}"><div><span class="small">${index(p)} / ${p.label}</span><h2>${p.name}</h2><p>${p.tech}</p></div><div><p>${p.architecture}</p><p>${p.proof}</p>${link('/'+p.id+'/','Open '+p.name)}</div></article>`).join('')}</section>
 <section class="more"><h2>Supporting work</h2><div>
 <article id="voice-command-api"><h3>Voice Command API</h3><p>I built the FastAPI backend for a 4Geeks starter app. It transcribes voice commands and routes spoken and typed instructions through the same task logic.</p>${link(c.github+'/voice-command-api#demo','Source and demo')}</article>
 <article id="trackflow"><h3>TrackFlow</h3><p>A bilingual logistics site with a 12-field inquiry form. I wrote 20 Playwright tests for validation, language switching, keyboard use and responsive layouts.</p></article>
 <article id="open-floor"><h3>Open Floor</h3><p>A responsive dashboard for creator sales, commissions and engagement. The data is fictional so visitors can explore performance measures safely.</p>${link(c.github+'/open-floor-tailwind-dashboard','Dashboard source')}</article></div></section>
 <a class="next" href="/#contact"><span class="small">Get in touch</span><span>Let’s talk ${arrow}</span></a>`
}
const number = n=>n.toLocaleString('en-US')
function making(r){
 const before=1653622, after=statSync('static/media/jamaal-760.webp').size
 return `<section class="case-top making"><span class="small">Jamaal Randall / Build notes</span><h1>How I built<br>this site<span>.</span></h1>
 <p class="lead">I wanted the first thing you touch on my portfolio to be a piece of my music. Here’s what it costs to put that record on the page.</p></section>
 <section class="feature"><div class="underhood">${disc}</div><div><h2>193 measurements</h2><p>I sampled my recording once a second. A small SVG holds the finished shape, so the browser can draw it before any JavaScript runs. The needle follows the audio clock or the position you choose.</p><p>The record graphic is ${number(statSync('static/media/jazzman-record.svg').size)} bytes. SoundCloud loads only when you press play. You can explore the record in silence.</p>${link('/jazzman/','Explore JAZZMAN')}</div></section>
 <section class="how"><div><h2>Smaller portrait</h2><p>Same photo, responsive sizes.</p></div><div><p class="lead">${number(before)} → ${number(after)} bytes</p><p>I resized my original 1,024 px PNG and exported WebP at quality 84. The larger 760 px version saves ${(100*(1-after/before)).toFixed(1)}% by file size. A 400 px alternative weighs ${number(statSync('static/media/jamaal-400.webp').size)} bytes.</p></div></section>
 <section class="how"><div><h2>What I measured</h2><p>Static build / ${r.date}</p></div><div>
 <table><caption>Estimated local bytes per page</caption><thead><tr><th scope="col">Page</th><th scope="col">Previous</th><th scope="col">Rebuild</th></tr></thead><tbody>${Object.entries(r.current).map(([path,v])=>`<tr><th scope="row">${path==='/'?'Home':'Engineering'}</th><td>${number(r.previous.pages[path].gzipBytes)}</td><td>${number(v.gzipBytes)}</td></tr>`).join('')}</tbody></table>
 <p>I counted HTML, CSS and JavaScript compressed with gzip level 9, plus the local images and font. This includes the larger portrait and images below the fold. The old homepage also requested three remote images excluded here.</p>
 <p>The engineering page grew because it now carries the same typeface, navigation and interaction code. The shared script weighs ${number(r.current['/'].jsGzip)} bytes gzipped.</p>
 <p>These file totals describe the build. Real load times depend on the network and device.</p><p class="hint">Run <code>npm run build</code> and inspect <code>dist/measurements.json</code>. Compare the original revision ${r.previous.commit.slice(0,8)} with build ${r.revision}.</p></div></section>`
}
const desc={
 home:'Jamaal Randall, AI Creative Technologist, full-stack developer and recording artist in Los Angeles. Explore JAZZMAN, O.R.A., Isla and SnackCheck.',
 engineering:'Explore architecture, code, tests and live walkthroughs by Jamaal Randall, AI Creative Technologist.',
 build:'How I used 193 measurements, a lightweight SVG and responsive images to build this portfolio.',
 ...Object.fromEntries(projects.map(p=>[p.id,p.summary+' '+p.label+' by Jamaal Randall.']))
}
export function page(id,report){
 const project=projects.find(x=>x.id===id), url=root+route(id)
 const content=project?projectPage(project):id==='home'?home():id==='engineering'?engineering():making(report)
 const person={'@type':'Person','@id':root+'/#jamaal',name:'Jamaal Randall',alternateName:'Lee Wolfé',jobTitle:'AI Creative Technologist',url:root+'/',sameAs:[c.linkedin,c.github]}
 const schema={'@context':'https://schema.org','@type':project?'CreativeWork':id==='home'?'ProfilePage':'WebPage',name:titles[id],url,description:desc[id],image:root+'/share/'+id+'.jpg',[id==='home'?'mainEntity':'author']:person}
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titles[id]}</title><meta name="description" content="${desc[id]}"><link rel="canonical" href="${url}">
<meta property="og:title" content="${titles[id]}"><meta property="og:description" content="${desc[id]}"><meta property="og:type" content="website"><meta property="og:url" content="${url}">
<meta property="og:image" content="${schema.image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#faf6ee"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/Display.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
<script src="/client.js" defer></script>
</head><body data-page="${id}">${header(id)}<main class="wrap" id="main" tabindex="-1">${content}</main>${footer}</body></html>`
}
