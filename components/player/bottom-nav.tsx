'use client'

import { Music, Radio, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BottomNavProps {
  activeTab: 'library' | 'player' | 'settings'
  onTabChange: (tab: 'library' | 'player' | 'settings') => void
}

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  const navItems = [
    { id: 'library' as const, label: 'Library', icon: Music },
    { id: 'player' as const, label: 'Now Playing', icon: Radio },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ]

  return (
    <nav className="fixed bottom-0 left-0 right-0 mx-auto w-full max-w-md border-t border-border bg-card px-2 py-2">
      <div className="flex justify-around">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onTabChange(id)}
            className={cn(
              'flex flex-col items-center gap-1 rounded-lg px-4 py-2 transition-all duration-200',
              activeTab === id
                ? 'bg-primary/15 text-primary'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="h-5 w-5" />
            <span className="text-xs font-medium">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
