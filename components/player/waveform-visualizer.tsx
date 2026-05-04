'use client'

import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'

interface WaveformVisualizerProps {
  isPlaying: boolean
  progress: number
}

export function WaveformVisualizer({ isPlaying, progress }: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number | undefined>(undefined)
  const barsRef = useRef<number[]>([])
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme !== 'light'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Initialize bars with smooth values
    if (barsRef.current.length === 0) {
      barsRef.current = Array(40)
        .fill(0)
        .map(() => Math.random() * 0.5 + 0.3)
    }

    const clearOverlay = isDark ? 'rgba(9, 9, 11, 0.5)' : 'rgba(250, 250, 252, 0.75)'
    const barMuted = isDark ? 'rgba(113, 113, 122, 0.35)' : 'rgba(100, 116, 139, 0.35)'
    const barActive = isDark ? '#6366f1' : '#4f46e5'

    const draw = () => {
      const width = canvas.width
      const height = canvas.height

      // Clear canvas
      ctx.fillStyle = clearOverlay
      ctx.fillRect(0, 0, width, height)

      const barCount = 40
      const barWidth = width / barCount
      const progressBarWidth = width * progress

      barsRef.current.forEach((bar, i) => {
        const x = i * barWidth
        const targetHeight = isPlaying ? Math.random() * 0.7 + 0.3 : 0.4
        barsRef.current[i] += (targetHeight - bar) * 0.1

        const barHeight = barsRef.current[i] * height

        // Draw background bar
        ctx.fillStyle = barMuted
        ctx.fillRect(x + 2, height - barHeight, barWidth - 4, barHeight)

        // Draw progress indicator
        if (x < progressBarWidth) {
          ctx.fillStyle = barActive
          ctx.fillRect(x + 2, height - barHeight, barWidth - 4, barHeight)
        }
      })

      animationRef.current = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isPlaying, progress, isDark])

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={60}
      className="h-16 w-full rounded-lg border border-border bg-muted/40"
    />
  )
}
