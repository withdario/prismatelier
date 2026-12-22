// Audio player with a waveform drawn from the file itself.

import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { clock } from '../lib/util'

const BARS = 56
const cache = new Map<string, Promise<{ peaks: number[]; seconds: number }>>()

function read(url: string) {
  let job = cache.get(url)
  if (!job) {
    job = (async () => {
      const data = await (await fetch(url)).arrayBuffer()
      const buffer = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(data)
      const samples = buffer.getChannelData(0)
      const step = Math.floor(samples.length / BARS)
      const loud = Array.from({ length: BARS }, (_, b) => {
        let sum = 0
        for (let i = b * step; i < (b + 1) * step; i += 8) sum += samples[i] ** 2
        return Math.sqrt(sum / (step / 8))
      })
      const top = Math.max(...loud, 0.0001)
      return { peaks: loud.map((v) => Math.max(0.06, v / top)), seconds: buffer.duration }
    })()
    cache.set(url, job)
    job.catch(() => cache.delete(url))
  }
  return job
}

export function AudioPlayer({ url, label }: { url: string; label: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [wave, setWave] = useState<{ peaks: number[]; seconds: number } | null>(null)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    let live = true
    read(url).then((w) => live && setWave(w), () => {})
    return () => {
      live = false
    }
  }, [url])
  // Smooth progress while playing.
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      setAt(audio.current?.currentTime ?? 0)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const seconds = wave?.seconds ?? 0
  const peaks = wave?.peaks ?? Array.from({ length: BARS }, () => 0.06)
  return (
    <div className="audio" onClick={(e) => e.stopPropagation()}>
      <audio
        ref={audio}
        src={url}
        preload="none"
        onPlay={(e) => {
          // Only one sound at a time.
          document.querySelectorAll('audio').forEach((a) => a !== e.currentTarget && a.pause())
          setPlaying(true)
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setAt(0)}
      />
      <button type="button" className="play" aria-label={`${playing ? 'Pause' : 'Play'}: ${label}`} onClick={() => (playing ? audio.current?.pause() : audio.current?.play())}>
        {playing ? <Pause /> : <Play />}
      </button>
      <div className="wave">
        {peaks.map((p, i) => (
          <i key={i} className={i / BARS < at / (seconds || 1) ? 'on' : ''} style={{ height: `${p * 100}%` }} />
        ))}
        <input
          type="range"
          aria-label="Position"
          min={0}
          max={seconds || 1}
          step={0.1}
          value={at}
          onChange={(e) => {
            setAt(Number(e.target.value))
            if (audio.current) audio.current.currentTime = Number(e.target.value)
          }}
        />
      </div>
      <time>{clock(playing || at ? at : seconds)}</time>
    </div>
  )
}
