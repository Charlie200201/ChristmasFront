<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ChristmasTree from './components/ChristmasTree.vue'
import { JingleBellsAudio } from './audio/jingleBells.js'
import vocalTrackUrl from "../Jingle Bells (Album Version) - Children's Christmas Favorites.mp3"

const speed = ref(38)
const controlsMinimized = ref(false)
const cardSpin = ref(true)
const cardSpinSpeed = ref(36)
const musicOn = ref(false)
const musicBusy = ref(false)
const musicVersion = ref('vocal')
const musicError = ref('')
const autoplayBlocked = ref(false)
const audio = new JingleBellsAudio()
const vocalAudio = new Audio(vocalTrackUrl)
vocalAudio.loop = true
vocalAudio.preload = 'metadata'
vocalAudio.volume = 0.5

const hoverWords = ref([])
const HOVER_TEXTS = ['那个那个', '噻', '喔', '额']
const HOVER_TONES = ['gold', 'mint', 'ivory']
let hoverWordId = 0
let lastHoverWordAt = 0
let hoverWordTimer = null
let pointerInside = false
let pointerX = 0
let pointerY = 0
let autoplayResumeHandler = null

const speedStyle = computed(() => ({
  '--progress': `${speed.value}%`,
}))

const cardSpeedStyle = computed(() => ({
  '--progress': `${cardSpinSpeed.value}%`,
}))

const musicVersionLabel = computed(() =>
  musicVersion.value === 'vocal' ? '人声版' : '乐器版',
)

const musicStateText = computed(() => {
  if (musicError.value) return musicError.value
  if (musicBusy.value) return '正在切换 · 请稍候'
  if (autoplayBlocked.value && !musicOn.value) return `${musicVersionLabel.value} · 点击页面播放`
  return `${musicVersionLabel.value} · ${musicOn.value ? '播放中' : '点击开启'}`
})

function disarmAutoplayResume() {
  if (!autoplayResumeHandler) return
  document.removeEventListener('pointerdown', autoplayResumeHandler, true)
  document.removeEventListener('keydown', autoplayResumeHandler, true)
  autoplayResumeHandler = null
}

function armAutoplayResume() {
  if (autoplayResumeHandler) return
  autoplayResumeHandler = (event) => {
    // Let the music controls decide what a click on them should do.
    if (event.target?.closest?.('.music-controls')) return
    attemptDefaultPlayback()
  }
  document.addEventListener('pointerdown', autoplayResumeHandler, true)
  document.addEventListener('keydown', autoplayResumeHandler, true)
}

async function startSelectedMusic() {
  musicError.value = ''
  autoplayBlocked.value = false
  if (musicVersion.value === 'instrumental') {
    await audio.start()
  } else {
    vocalAudio.currentTime = 0
    await vocalAudio.play()
  }
  disarmAutoplayResume()
}

function stopSelectedMusic(reset = true) {
  audio.stop()
  vocalAudio.pause()
  if (reset) vocalAudio.currentTime = 0
}

async function attemptDefaultPlayback() {
  if (musicOn.value || musicBusy.value) return
  musicBusy.value = true
  try {
    await startSelectedMusic()
    musicOn.value = true
  } catch (error) {
    stopSelectedMusic()
    if (error?.name === 'NotAllowedError') {
      // Browsers block audible autoplay until the first user interaction.
      autoplayBlocked.value = true
      armAutoplayResume()
    } else {
      console.error('Unable to autoplay Jingle Bells:', error)
      musicError.value = '音乐加载失败 · 请重试'
    }
  } finally {
    musicBusy.value = false
  }
}

async function toggleMusic() {
  if (musicBusy.value) return
  musicBusy.value = true
  try {
    if (musicOn.value) {
      stopSelectedMusic()
      musicOn.value = false
      autoplayBlocked.value = false
    } else {
      await startSelectedMusic()
      musicOn.value = true
    }
  } catch (error) {
    console.error('Unable to start Jingle Bells:', error)
    stopSelectedMusic()
    musicOn.value = false
    if (error?.name === 'NotAllowedError') {
      autoplayBlocked.value = true
      armAutoplayResume()
    } else {
      musicError.value = '音乐加载失败 · 请重试'
    }
  } finally {
    musicBusy.value = false
  }
}

async function setMusicVersion(version) {
  if (musicBusy.value || version === musicVersion.value) return
  musicBusy.value = true
  musicError.value = ''
  const resumePlayback = musicOn.value
  try {
    if (resumePlayback) stopSelectedMusic()
    musicVersion.value = version
    if (resumePlayback) {
      await startSelectedMusic()
      musicOn.value = true
    }
  } catch (error) {
    console.error('Unable to switch Jingle Bells version:', error)
    stopSelectedMusic()
    musicOn.value = false
    if (error?.name === 'NotAllowedError') {
      autoplayBlocked.value = true
      armAutoplayResume()
    } else {
      musicError.value = '音乐加载失败 · 请重试'
    }
  } finally {
    musicBusy.value = false
  }
}

function spawnHoverWord() {
  if (!pointerInside) return
  lastHoverWordAt = performance.now()
  const text = HOVER_TEXTS[Math.floor(Math.random() * HOVER_TEXTS.length)]
  const tone = HOVER_TONES[Math.floor(Math.random() * HOVER_TONES.length)]
  const x = Math.max(10, Math.min(pointerX, window.innerWidth - 90))
  const y = Math.max(24, Math.min(pointerY, window.innerHeight - 24))
  const id = ++hoverWordId
  hoverWords.value.push({
    id,
    text,
    tone,
    x,
    y,
    drift: (Math.random() - 0.5) * 84,
    rotate: (Math.random() - 0.5) * 18,
  })
  window.setTimeout(() => {
    hoverWords.value = hoverWords.value.filter((word) => word.id !== id)
  }, 1550)
}

function handlePointerMove(event) {
  if (event.pointerType && event.pointerType !== 'mouse') return
  pointerInside = true
  pointerX = event.clientX
  pointerY = event.clientY
  if (performance.now() - lastHoverWordAt > 190) spawnHoverWord()
}

function handlePointerLeave() {
  pointerInside = false
}

onMounted(() => {
  attemptDefaultPlayback()
  hoverWordTimer = window.setInterval(() => {
    if (pointerInside && performance.now() - lastHoverWordAt > 620) {
      spawnHoverWord()
    }
  }, 180)
})

onBeforeUnmount(() => {
  disarmAutoplayResume()
  window.clearInterval(hoverWordTimer)
  audio.stop()
  vocalAudio.pause()
})
</script>

<template>
  <div
    class="christmas-app"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <div class="background-aurora aurora-one"></div>
    <div class="background-aurora aurora-two"></div>
    <div class="background-aurora aurora-three"></div>
    <div class="grain-overlay"></div>

    <ChristmasTree :speed="speed" :card-spin="cardSpin" :card-spin-speed="cardSpinSpeed" />
    <div class="scene-vignette"></div>

    <header class="topbar">
      <a class="brand" href="#" aria-label="Noël home">
        <span class="brand-star" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M12 2.6l2.3 6.15 6.57.24-5.13 4.1 1.75 6.34L12 15.8l-5.49 3.63 1.75-6.34-5.13-4.1 6.57-.24L12 2.6z" fill="currentColor"/>
          </svg>
        </span>
        <span class="brand-word">NOËL</span>
      </a>

      <div class="edition">
        <span class="edition-line"></span>
        <span>25 · DECEMBER · 2026</span>
        <span class="edition-line"></span>
      </div>

      <div class="music-controls">
        <button
          class="music-toggle"
          :class="{ 'is-playing': musicOn }"
          type="button"
          :disabled="musicBusy"
          :aria-pressed="musicOn"
          :aria-label="musicOn ? `关闭 Jingle Bells ${musicVersionLabel}` : `开启 Jingle Bells ${musicVersionLabel}`"
          @click="toggleMusic"
        >
          <span class="music-icon" aria-hidden="true">
            <template v-if="musicOn">
              <i></i><i></i><i></i><i></i>
            </template>
            <svg v-else viewBox="0 0 24 24" fill="none">
              <path d="M9 18.3a2.8 2.8 0 1 0 0-5.6h-.4V6.2l10-2.1v9.7a2.8 2.8 0 1 0 1.5 2.5V2.8L8.6 5v13.3z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
            </svg>
          </span>
          <span class="music-copy">
            <span class="music-title">Jingle Bells</span>
            <span class="music-state" aria-live="polite">{{ musicStateText }}</span>
          </span>
          <span class="music-status">{{ musicOn ? 'ON' : 'OFF' }}</span>
        </button>

        <div class="music-version" role="group" aria-label="Jingle Bells 版本切换">
          <button
            class="music-version-option"
            :class="{ active: musicVersion === 'instrumental' }"
            type="button"
            :aria-pressed="musicVersion === 'instrumental'"
            :disabled="musicBusy"
            @click="setMusicVersion('instrumental')"
          >
            <span class="version-dot" aria-hidden="true"></span>
            乐器版
          </button>
          <button
            class="music-version-option"
            :class="{ active: musicVersion === 'vocal' }"
            type="button"
            :aria-pressed="musicVersion === 'vocal'"
            :disabled="musicBusy"
            @click="setMusicVersion('vocal')"
          >
            <span class="version-dot" aria-hidden="true"></span>
            人声版
          </button>
        </div>
      </div>
    </header>

    <main class="hero">
      <p class="eyebrow"><span></span> A LITTLE CHRISTMAS WISH</p>
      <h1>
        <span class="title-light">Merry</span>
        <em>Christmas</em>
      </h1>
      <p class="hero-lede">
        大家 积极参加（微笑）<br class="desktop-break" />
        大势所趋！<br class="desktop-break" />
        我符合（抱拳）
      </p>
      <div class="hero-signature">
        <span class="signature-star">✦</span>
        <span>WISHING YOU A BRIGHT &amp; BEAUTIFUL NEW YEAR</span>
      </div>
    </main>

    <div class="side-note" aria-hidden="true">
      <span>SPIN THE MOMENT</span>
      <i></i>
      <span>MERRY &amp; BRIGHT</span>
    </div>

    <section
      class="control-dock"
      :class="{ 'is-minimized': controlsMinimized }"
      aria-label="圣诞树控制"
    >
      <template v-if="!controlsMinimized">
        <button
          class="dock-minimize"
          type="button"
          title="最小化控制面板"
          aria-label="最小化控制面板"
          @click="controlsMinimized = true"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>

        <div class="speed-control">
        <div class="control-heading">
          <span class="control-label">
            <span class="control-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M20.5 12a8.5 8.5 0 1 1-2.2-5.68M20.5 4.3v5.2h-5.2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>
            树体转速
          </span>
          <output class="speed-value" aria-live="polite">{{ String(speed).padStart(2, '0') }}<span>%</span></output>
        </div>
        <input
          v-model.number="speed"
          class="speed-range"
          type="range"
          min="0"
          max="100"
          step="1"
          :style="speedStyle"
          aria-label="调整圣诞树旋转速度"
        />
        <div class="range-labels">
          <span>静止</span>
          <span>轻缓</span>
          <span>轻快</span>
        </div>
      </div>

      <span class="dock-divider" aria-hidden="true"></span>

      <div class="card-control">
        <div class="control-heading">
          <button
            class="card-spin-toggle"
            :class="{ active: cardSpin }"
            type="button"
            :aria-pressed="cardSpin"
            @click="cardSpin = !cardSpin"
          >
            <span class="card-orbit-icon" aria-hidden="true">
              <span></span>
            </span>
            <span class="control-label card-label">
              卡片自转
              <small>{{ cardSpin && cardSpinSpeed > 0 ? 'ROTATING' : 'PAUSED' }}</small>
            </span>
            <span class="switch" aria-hidden="true"><i></i></span>
          </button>
          <output class="speed-value" aria-live="polite">{{ String(cardSpinSpeed).padStart(2, '0') }}<span>%</span></output>
        </div>
        <input
          v-model.number="cardSpinSpeed"
          class="speed-range card-speed-range"
          type="range"
          min="0"
          max="100"
          step="1"
          :style="cardSpeedStyle"
          :disabled="!cardSpin"
          aria-label="调整卡片自转速度"
        />
        <div class="range-labels">
          <span>停转</span>
          <span>轻旋</span>
          <span>飞快</span>
        </div>
      </div>
      </template>

      <button
        v-else
        class="dock-restore"
        type="button"
        aria-label="展开圣诞树控制面板"
        @click="controlsMinimized = false"
      >
        <span class="dock-restore-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            <circle cx="9" cy="7" r="2" fill="currentColor" />
            <circle cx="15" cy="12" r="2" fill="currentColor" />
            <circle cx="8" cy="17" r="2" fill="currentColor" />
          </svg>
        </span>
        <span class="dock-restore-label">圣诞树控制</span>
        <span class="dock-restore-state">{{ speed }}% · {{ cardSpinSpeed }}%</span>
        <svg class="dock-restore-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M7 14l5-5 5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </section>

    <p v-if="!controlsMinimized" class="hint">拖动滑块 · 让祝福旋转起来</p>

    <div class="hover-word-layer" aria-hidden="true">
      <span
        v-for="word in hoverWords"
        :key="word.id"
        class="hover-word"
        :class="`tone-${word.tone}`"
        :style="{
          '--x': `${word.x}px`,
          '--y': `${word.y}px`,
          '--drift': `${word.drift}px`,
          '--rotate': `${word.rotate}deg`,
        }"
      >{{ word.text }}</span>
    </div>
  </div>
</template>
