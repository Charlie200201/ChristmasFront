/**
 * A tiny Web Audio interpretation of "Jingle Bells".
 * No audio file is required: the melody is synthesized in the browser.
 */
const NOTE = {
  G3: 196.0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
}

// [pitch, length in beats]. The two phrases repeat to form the familiar chorus.
const PHRASE_A = [
  ['E4', 1], ['E4', 1], ['E4', 1],
  ['E4', 1], ['E4', 1], ['E4', 1],
  ['E4', 1], ['G4', 1], ['C4', 1], ['D4', 1], ['E4', 2.5],
  ['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1],
  ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 1],
  ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1],
  ['D4', 1.5], ['G4', 1.5],
]

const PHRASE_B = [
  ['E4', 1], ['E4', 1], ['E4', 1],
  ['E4', 1], ['E4', 1], ['E4', 1],
  ['E4', 1], ['G4', 1], ['C4', 1], ['D4', 1], ['E4', 2.5],
  ['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1],
  ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 1],
  ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1],
  ['C4', 3.5],
]

const MELODY = [...PHRASE_A, ['G3', 1], ...PHRASE_B]

export class JingleBellsAudio {
  constructor() {
    this.ctx = null
    this.master = null
    this.timer = null
    this.nextNoteTime = 0
    this.noteIndex = 0
    this.isPlaying = false
    this.activeOscillators = new Set()
  }

  async start() {
    if (this.isPlaying) return

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) throw new Error('Web Audio API is not supported in this browser.')
      this.ctx = new AudioCtx()
    }

    await this.ctx.resume()
    this.master = this.ctx.createGain()
    this.master.gain.setValueAtTime(0.0001, this.ctx.currentTime)
    this.master.gain.exponentialRampToValueAtTime(0.26, this.ctx.currentTime + 0.18)
    this.master.connect(this.ctx.destination)

    this.isPlaying = true
    this.noteIndex = 0
    this.nextNoteTime = this.ctx.currentTime + 0.1
    this.timer = window.setInterval(() => this._schedule(), 70)
    this._schedule()
  }

  stop() {
    if (!this.isPlaying) return
    this.isPlaying = false
    window.clearInterval(this.timer)
    this.timer = null

    if (this.ctx && this.master) {
      const closingMaster = this.master
      const now = this.ctx.currentTime
      closingMaster.gain.cancelScheduledValues(now)
      closingMaster.gain.setValueAtTime(Math.max(closingMaster.gain.value, 0.0001), now)
      closingMaster.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
      this.master = null
      window.setTimeout(() => {
        // Only disconnect the old master; a fast re-start may already have a new one.
        try { closingMaster.disconnect() } catch { /* already disconnected */ }
      }, 280)
    }
  }

  _schedule() {
    if (!this.isPlaying || !this.ctx || !this.master) return
    const beat = 0.315
    const lookAhead = 0.45

    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      const [pitch, beats] = MELODY[this.noteIndex]
      const duration = beats * beat
      this._playBell(NOTE[pitch], this.nextNoteTime, duration)

      // A soft little bass pulse anchors the first beat of each bar.
      if (this.noteIndex % 8 === 0) {
        this._playBass(this.nextNoteTime, beat * 1.8)
      }

      this.nextNoteTime += duration
      this.noteIndex = (this.noteIndex + 1) % MELODY.length
    }
  }

  _playBell(frequency, time, duration) {
    const ctx = this.ctx
    const fundamental = ctx.createOscillator()
    const shimmer = ctx.createOscillator()
    const overtone = ctx.createOscillator()
    const fundamentalGain = ctx.createGain()
    const shimmerGain = ctx.createGain()
    const overtoneGain = ctx.createGain()
    const noteGain = ctx.createGain()

    fundamental.type = 'sine'
    fundamental.frequency.setValueAtTime(frequency, time)

    shimmer.type = 'sine'
    shimmer.frequency.setValueAtTime(frequency * 2.003, time)
    shimmer.detune.setValueAtTime(4, time)

    overtone.type = 'triangle'
    overtone.frequency.setValueAtTime(frequency * 3.01, time)

    fundamentalGain.gain.setValueAtTime(0.82, time)
    shimmerGain.gain.setValueAtTime(0.22, time)
    overtoneGain.gain.setValueAtTime(0.045, time)

    noteGain.gain.setValueAtTime(0.0001, time)
    noteGain.gain.exponentialRampToValueAtTime(0.62, time + 0.012)
    noteGain.gain.exponentialRampToValueAtTime(0.16, time + Math.min(0.22, duration * 0.5))
    noteGain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.28, duration * 1.35))

    fundamental.connect(fundamentalGain).connect(noteGain)
    shimmer.connect(shimmerGain).connect(noteGain)
    overtone.connect(overtoneGain).connect(noteGain)
    noteGain.connect(this.master)

    const stopAt = time + Math.max(0.32, duration * 1.4)
    ;[fundamental, shimmer, overtone].forEach((osc) => {
      osc.start(time)
      osc.stop(stopAt)
      this.activeOscillators.add(osc)
      osc.onended = () => this.activeOscillators.delete(osc)
    })
  }

  _playBass(time, duration) {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(98, time)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(0.13, time + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    osc.connect(gain).connect(this.master)
    osc.start(time)
    osc.stop(time + duration + 0.05)
    this.activeOscillators.add(osc)
    osc.onended = () => this.activeOscillators.delete(osc)
  }
}
