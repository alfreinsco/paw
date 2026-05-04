'use client'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface SectionButtonProps {
  label: string
  isActive: boolean
  isQueued: boolean
  onClick: () => void
}

export function SectionButton({ label, isActive, isQueued, onClick }: SectionButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'relative flex-1 py-3 px-2 rounded-lg font-semibold text-sm transition-all duration-200 flex items-center justify-center',
        isQueued && 'ring-2 ring-amber-500 ring-offset-2 ring-offset-background',
        isActive
          ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/40'
          : 'bg-secondary text-secondary-foreground hover:bg-muted',
      )}
    >
      {/* Progress ring for active state */}
      {isActive && (
        <div className="absolute inset-0 animate-spin rounded-lg border-2 border-transparent border-r-primary border-t-primary" />
      )}
      <span className="relative z-10">{label}</span>
    </button>
  )
}
