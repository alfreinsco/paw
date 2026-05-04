'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'
import * as Tone from 'tone'

type TransposeAudioCallbacks = {
  onProgress: (seconds: number) => void
  onEnded: () => void
  onDuration: (seconds: number) => void
}

/**
 * Pemutaran dengan pitch-shift (transpose dalam semiton) via Tone.js PitchShift.
 */
export function useTransposeAudioEngine(callbacks: TransposeAudioCallbacks) {
  const cbRef = useRef(callbacks)
  cbRef.current = callbacks

  const playerRef = useRef<Tone.Player | null>(null)
  const pitchRef = useRef<Tone.PitchShift | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const rafRef = useRef<number | null>(null)
  const anchorRef = useRef<{ t0: number; bufferOffset: number }>({ t0: 0, bufferOffset: 0 })
  const durationRef = useRef(0)
  const playingRef = useRef(false)

  const stopRaf = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const tickProgress = useCallback(() => {
    if (!playingRef.current) return
    const { t0, bufferOffset } = anchorRef.current
    const elapsed = Tone.now() - t0
    const t = Math.min(bufferOffset + Math.max(0, elapsed), durationRef.current)
    cbRef.current.onProgress(t)
    rafRef.current = requestAnimationFrame(tickProgress)
  }, [])

  const disposePlayer = useCallback(() => {
    stopRaf()
    playingRef.current = false
    const p = playerRef.current
    if (p) {
      try {
        p.stop()
      } catch {
        /* */
      }
      p.dispose()
      playerRef.current = null
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }, [stopRaf])

  useEffect(() => {
    const pitch = new Tone.PitchShift({
      pitch: 0,
      windowSize: 0.08,
    }).toDestination()
    pitchRef.current = pitch

    return () => {
      disposePlayer()
      pitch.dispose()
      pitchRef.current = null
    }
  }, [disposePlayer])

  const loadBlob = useCallback(
    async (blob: Blob) => {
      disposePlayer()
      const url = URL.createObjectURL(blob)
      objectUrlRef.current = url

      const pitch = pitchRef.current
      if (!pitch) return

      const player = new Tone.Player({
        autostart: false,
        onload: () => {
          durationRef.current = player.buffer.duration
          cbRef.current.onDuration(player.buffer.duration)
        },
        onerror: (err) => {
          console.error(err)
        },
      }).connect(pitch)

      player.onstop = () => {
        stopRaf()
        if (!playingRef.current) return
        playingRef.current = false
        cbRef.current.onProgress(durationRef.current)
        cbRef.current.onEnded()
      }

      playerRef.current = player
      await player.load(url)
      durationRef.current = player.buffer.duration
      cbRef.current.onDuration(player.buffer.duration)
    },
    [disposePlayer, stopRaf],
  )

  const setTranspose = useCallback((semitones: number) => {
    const pitch = pitchRef.current
    if (pitch) pitch.pitch = semitones
  }, [])

  const setVolumeLinear = useCallback((linear01: number) => {
    const p = playerRef.current
    if (!p) return
    const g = Math.min(1, Math.max(0, linear01))
    if (g <= 0.001) {
      p.mute = true
    } else {
      p.mute = false
      p.volume.value = Tone.gainToDb(g)
    }
  }, [])

  const getCurrentTime = useCallback(() => {
    if (!playingRef.current) return anchorRef.current.bufferOffset
    const { t0, bufferOffset } = anchorRef.current
    return Math.min(bufferOffset + Math.max(0, Tone.now() - t0), durationRef.current)
  }, [])

  const playFrom = useCallback(
    async (bufferOffsetSeconds: number) => {
      const player = playerRef.current
      if (!player || !player.loaded) return
      await Tone.start()

      const off = Math.min(
        Math.max(0, bufferOffsetSeconds),
        Math.max(0, durationRef.current - 0.02),
      )

      try {
        player.stop()
      } catch {
        /* */
      }

      anchorRef.current = { t0: Tone.now(), bufferOffset: off }
      playingRef.current = true
      player.start(undefined, off)
      stopRaf()
      rafRef.current = requestAnimationFrame(tickProgress)
    },
    [tickProgress, stopRaf],
  )

  const pause = useCallback(() => {
    const player = playerRef.current
    if (!player || !player.loaded) return
    const t = getCurrentTime()
    playingRef.current = false
    stopRaf()
    try {
      player.stop()
    } catch {
      /* */
    }
    anchorRef.current = { t0: Tone.now(), bufferOffset: t }
    cbRef.current.onProgress(t)
  }, [getCurrentTime, stopRaf])

  const seek = useCallback(
    async (seconds: number) => {
      const wasPlaying = playingRef.current
      const player = playerRef.current
      if (!player || !player.loaded) return
      const t = Math.min(Math.max(0, seconds), durationRef.current)
      playingRef.current = false
      stopRaf()
      try {
        player.stop()
      } catch {
        /* */
      }
      anchorRef.current = { t0: Tone.now(), bufferOffset: t }
      cbRef.current.onProgress(t)
      if (wasPlaying) {
        await playFrom(t)
      }
    },
    [playFrom, stopRaf],
  )

  return useMemo(
    () => ({
      loadBlob,
      disposePlayer,
      setTranspose,
      setVolumeLinear,
      playFrom,
      pause,
      seek,
      getCurrentTime,
      getDuration: () => durationRef.current,
    }),
    [loadBlob, disposePlayer, setTranspose, setVolumeLinear, playFrom, pause, seek, getCurrentTime],
  )
}
