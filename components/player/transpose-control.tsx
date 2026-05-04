'use client'

import { Button } from '@/components/ui/button'
import { Minus, Plus } from 'lucide-react'

interface TransposeControlProps {
  transpose: number
  onTransposeChange: (value: number) => void
}

const TRANSPOSE_MIN = -12
const TRANSPOSE_MAX = 12

export function TransposeControl({ transpose, onTransposeChange }: TransposeControlProps) {
  const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const currentNote = notes[(transpose % 12 + 12) % 12]

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Transpose
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Mengubah nada pemutaran (semiton). Tampilan huruf = nada dasar relatif (C = netral pada +0).
      </p>

      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="lg"
          className="h-12 w-12 border-border p-0 hover:bg-muted"
          disabled={transpose <= TRANSPOSE_MIN}
          onClick={() => onTransposeChange(Math.max(TRANSPOSE_MIN, transpose - 1))}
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
          disabled={transpose >= TRANSPOSE_MAX}
          onClick={() => onTransposeChange(Math.min(TRANSPOSE_MAX, transpose + 1))}
        >
          <Plus className="h-5 w-5" />
        </Button>
      </div>
    </div>
  )
}
