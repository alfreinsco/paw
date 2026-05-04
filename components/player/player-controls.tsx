'use client'

import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Play, Pause, Volume2 } from 'lucide-react'

interface PlayerControlsProps {
  isPlaying: boolean
  onPlayPause: () => void
  progress: number
  duration: number
  onProgressChange: (value: number) => void
  volume: number
  onVolumeChange: (value: number) => void
}

export function PlayerControls({
  isPlaying,
  onPlayPause,
  progress,
  duration,
  onProgressChange,
  volume,
  onVolumeChange,
}: PlayerControlsProps) {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Seek Bar */}
      <div className="flex flex-col gap-2">
        <Slider
          value={[progress]}
          onValueChange={(value) => onProgressChange(value[0])}
          max={duration || 100}
          step={0.1}
          className="w-full"
        />
        <div className="flex justify-between px-1 text-xs text-muted-foreground">
          <span>{formatTime(progress)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Play/Pause and Volume */}
      <div className="flex items-center gap-4">
        <Button
          onClick={onPlayPause}
          size="lg"
          className="h-14 flex-1 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {isPlaying ? (
            <>
              <Pause className="h-5 w-5 mr-2" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-5 w-5 mr-2" />
              Play
            </>
          )}
        </Button>

        <div className="flex items-center gap-2 flex-1">
          <Volume2 className="h-4 w-4 text-muted-foreground" />
          <Slider
            value={[volume]}
            onValueChange={(value) => onVolumeChange(value[0])}
            max={100}
            step={1}
            className="flex-1"
          />
        </div>
      </div>
    </div>
  )
}
