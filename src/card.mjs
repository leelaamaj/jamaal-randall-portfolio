import {emailHref} from './contact.mjs'
import {contacts as c, projects} from './projects.ts'

const icon = (path, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="${path}"/></svg>`
const pin = icon('M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1116 0ZM15 10a3 3 0 11-6 0 3 3 0 016 0Z')
const next = icon('M2 12h19m-8-8 8 8-8 8')
const back = icon('M22 12H3m8-8-8 8 8 8')
const up = icon('M5 19 19 5H6m13 0v13')
const mark = `<svg viewBox="0 0 114 106" class="jr" fill="currentColor" aria-hidden="true">
  <path d="M32 2h34l-.6 1.7c-10 .2-11.3 2.5-13 8.4L37 65C33.7 76.2 25.9 82 14.6 82 5.8 82 1 78 1 72.3a6 6 0 0 1 6-6.2c4 0 5.6 3.3 4.4 6.5C10 76 8 76.2 8 77.8c0 1.5 3 2.5 6.8 2.5 5.7 0 9.3-5 12-14.5l15.5-54C44 5.7 42 4 31.6 3.7Z"/>
  <path fill-rule="evenodd" d="M47 22h28c17.2 0 26.3 6.8 26.3 18 0 13.8-12 22.7-28.8 25.2L98 98c3.3 4.1 7.4 4.4 14.5 4.4l-.5 1.7H90.4L62 65.6h-7.4l-8 28.7c-1.9 6.6.4 8 10.3 8l-.5 1.8H21l.5-1.8c10 0 12.5-1.2 14.5-8l17.7-62.4c1.4-5.3-.1-7.5-7.2-8.2Zm19 2-11 39.6h9.4c16.2 0 26.3-10.2 26.3-26.3 0-8.6-5.4-13.3-16.5-13.3Z"/>
</svg>`

function miniPlayer({playButton, wave, sleeve, platforms, feedback}) {
  return `<div class="player mini" role="group" aria-label="JAZZMAN audio player">
    <div class="player-row">
      <button class="artwork" data-record type="button" title="See the song" aria-label="See the JAZZMAN visualizer" aria-haspopup="dialog">${sleeve}</button>
      <details class="services">
        <summary title="Choose a music service" aria-label="JAZZMAN by Lee Wolfé, listening options">JAZZMAN<span>Lee Wolfé</span></summary>
        <div class="service-options"><a href="/jazzman/">Inside the record ${up}</a>${platforms}</div>
      </details>
      ${playButton}
      <div class="wave">
        <svg viewBox="0 0 260 36" preserveAspectRatio="none" aria-hidden="true"><path d="${wave}"/></svg>
        <svg class="elapsed" viewBox="0 0 260 36" preserveAspectRatio="none" aria-hidden="true"><path d="${wave}"/></svg>
        <input id="progress" type="range" min="0" max="192" step="1" value="0" aria-label="Seek in JAZZMAN" aria-valuetext="0:00 of 3:12">
      </div>
      <span class="clock"><span id="elapsed">0:00</span><span class="duration">3:12</span></span>
    </div>
    <div class="stream">${feedback}</div>
  </div>`
}

const portrait = `<a class="portrait-ring" href="#about" aria-label="About Jamaal Randall">
  <svg class="grooves" aria-hidden="true" viewBox="0 0 640 640" fill="none" stroke="currentColor" width="640" height="640">
    <defs>
      <radialGradient id="portrait-ink" gradientUnits="userSpaceOnUse" cx="320" cy="320" r="320">
        <stop offset=".61" stop-color="currentColor"/>
        <stop offset=".76" class="ink-mid"/>
        <stop offset=".94" class="ink-tip"/>
      </radialGradient>
      <radialGradient id="portrait-glow">
        <stop offset=".55" stop-color="currentColor"/>
        <stop offset="1" class="ink-tip" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="320" cy="320" r="187.2" stroke-width="1.5" opacity=".4"/>
    <circle data-orbit cx="320" cy="320" r="187.2" pathLength="100" stroke-dasharray="7 2 1 90" stroke-linecap="round" stroke-width="3.5"/>
    <circle data-bloom cx="320" cy="320" r="318" fill="url(#portrait-glow)" stroke="none" opacity="0"/>
    <path data-bars stroke="url(#portrait-ink) currentColor" stroke-width="4.4" stroke-linecap="round"/>
    <path data-peaks stroke-width="4.6" stroke-linecap="round" opacity="0"/>
  </svg>
  <img src="/media/jamaal-760.webp" alt="Jamaal Randall smiling" width="760" height="760" srcset="/media/jamaal-400.webp 400w, /media/jamaal-760.webp 760w" sizes="(max-width: 700px) 36vw, 290px" fetchpriority="high">
  <span>About me ${up}</span>
</a>`

function work() {
  const order = ['ora', 'jazzman', 'isla', 'snackcheck']
  const links = order.map(id => {
    const p = projects.find(project => project.id === id)
    return `<a href="/${id}/">
      <img src="/media/${p.image}.webp" alt="" width="96" height="72" loading="lazy">
      <span>${p.name}</span><small>${p.label}</small>${up}
    </a>`
  }).join('')
  return `<section data-face id="work" tabindex="-1" aria-labelledby="work-title">
    <div class="face-intro">
      <h2 id="work-title">Selected work<span>.</span></h2>
      <p>I make music as Lee Wolfé and build tools for artists and creative teams.</p>
      <div class="more-links"><a href="#about">About me ${next}</a><a href="/engineering/">Engineering ${next}</a></div>
    </div>
    <div class="selection">${links}</div>
  </section>`
}

function about() {
  return `<section data-face id="about" tabindex="-1" aria-labelledby="about-title">
    <div class="face-intro">
      <h2 id="about-title">About me<span>.</span></h2>
      <p>I record music as Lee Wolfé. At Venice Music, I helped plan the rollout for Aminé’s TwoPointFive. Now I build AI workflows at Heirs of Afrika for audience research, campaign planning and reporting.</p>
      <div class="more-links"><a href="#work">View work ${next}</a><a href="/engineering/">Engineering ${next}</a></div>
    </div>
    <div id="experience" class="history">
      <p><b>Heirs of Afrika</b>AI &amp; Growth Strategy Consultant · Present</p>
      <p><b>Venice Music</b>Senior Marketing Strategist · Through 2025</p>
      <p><b>4Geeks Academy</b>AI Engineering · Expected 2027</p>
      <p><b>Cal Poly Pomona</b>B.A. Music Industry Studies · 2017</p>
    </div>
  </section>`
}

export function card(parts) {
  return `<canvas class="sound-field" aria-hidden="true"></canvas>
  <div class="card-hitbox"><div class="paper">
    <canvas class="sound-print" aria-hidden="true"></canvas>
    <header class="card-top">
      <span class="brand-ink">${mark}</span>
      <a class="go-home" aria-label="Back to card" href="/#main">${back}<span>Back<span class="back-detail"> to card</span></span></a>
      <a class="mail" href="${emailHref}" title="${c.email}">${c.email} ${up}</a>
    </header>
    <div class="faces">
      <section data-face id="identity" aria-labelledby="name">
        <div class="who">
          <div class="signature">
            <h1 id="name">Jamaal Randall<span>.</span></h1>
            <details class="dot-options">
              <summary aria-label="Music and listening options"><span class="play-icon" aria-hidden="true"></span></summary>
              <div class="service-options">
                <audio class="mobile-audio" controls playsinline preload="none" aria-label="Play JAZZMAN by Lee Wolfé" src="/media/jazzman.mp3"></audio>
                ${parts.platforms}
              </div>
            </details>
          </div>
          <p class="job">AI Creative Technologist</p>
          <p class="city">${pin}Los Angeles, CA</p>
          <p class="intro">I build AI tools, interactive experiences and automated workflows for creative teams.</p>
          <div class="card-actions">
            <a href="#work" class="view-work">View work ${next}</a>
            <a class="about-link" href="#about">About me ${up}</a>
          </div>
        </div>
        ${portrait}
      </section>
      ${work()}
      ${about()}
    </div>
    <div class="card-base">
      ${miniPlayer(parts)}
      <div class="profiles">
        <a href="${c.resume}" target="_blank" rel="noopener">Résumé ${up}</a>
        <a href="${c.linkedin}" target="_blank" rel="noopener">LinkedIn ${up}</a>
        <a href="${c.github}" target="_blank" rel="noopener">GitHub ${up}</a>
      </div>
    </div>
  </div></div>
  <button type="button" class="quick-pause" hidden>Pause JAZZMAN</button>
  ${parts.song}`
}
