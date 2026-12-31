export type MoveSound = 'move' | 'capture' | 'check' | 'end'

let context: AudioContext | null = null
let noise: AudioBuffer | null = null

/** A short wooden knock: a burst of filtered noise over a quickly falling tone. */
function knock(audio: AudioContext, at: number, pitch: number, volume: number): void {
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate * 0.05, audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 4
  }
  const click = audio.createBufferSource()
  click.buffer = noise
  const filter = new BiquadFilterNode(audio, { type: 'bandpass', frequency: pitch * 6, Q: 1.2 })
  click.connect(filter).connect(new GainNode(audio, { gain: volume })).connect(audio.destination)
  click.start(at)
  tone(audio, at, pitch, volume * 0.7, 0.07)
}

function tone(audio: AudioContext, at: number, pitch: number, volume: number, length: number): void {
  const oscillator = new OscillatorNode(audio, { frequency: pitch })
  const gain = new GainNode(audio, { gain: 0 })
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + length)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(at)
  oscillator.stop(at + length)
}

/** Made from scratch in the browser, so there are no recordings to load or license. */
export function playSound(sound: MoveSound): void {
  try {
    context ??= new AudioContext()
    // Browsers keep audio off until the first click or key press.
    if (context.state === 'suspended') void context.resume().catch(() => undefined)
    const now = context.currentTime
    if (sound === 'capture') {
      knock(context, now, 260, 0.45)
      knock(context, now + 0.045, 170, 0.5)
    } else {
      knock(context, now, 200, 0.45)
    }
    if (sound === 'check') tone(context, now + 0.03, 660, 0.12, 0.18)
    if (sound === 'end') {
      tone(context, now + 0.05, 440, 0.12, 0.35)
      tone(context, now + 0.17, 330, 0.12, 0.5)
    }
  } catch {
    // No audio device or support: the board works without sound.
  }
}

export function soundOf(san: string): MoveSound {
  if (san.includes('#')) return 'end'
  if (san.includes('+')) return 'check'
  return san.includes('x') ? 'capture' : 'move'
}
