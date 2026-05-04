'use client'

import { Button } from '@/components/ui/button'
import { Minus, Plus } from 'lucide-react'

interface TransposeControlProps {
  transpose: number
  onTransposeChange: (value: number) => void
}

export function TransposeControl({ transpose, onTransposeChange }: TransposeControlProps) {
  const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const currentNote = notes[(transpose % 12 + 12) % 12]

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Transpose
      </div>
      
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="lg"
          className="h-12 w-12 border-border p-0 hover:bg-muted"
          onClick={() => onTransposeChange(transpose - 1)}
        >
          <Minus className="h-5 w-5" />
        </Button>

        <div className="flex-1 text-center">
          <div className="text-3xl font-bold text-primary">{currentNote}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {transpose > 0 ? '+' : ''}{transpose}
          </div>
        </div>

        <Button
          variant="outline"
          size="lg"
          className="h-12 w-12 border-border p-0 hover:bg-muted"
          onClick={() => onTransposeChange(transpose + 1)}
        >
          <Plus className="h-5 w-5" />
        </Button>
      </div>
    </div>
  )
}
