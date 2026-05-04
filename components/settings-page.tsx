'use client'

import { useTheme } from 'next-themes'
import { Moon, Sun, Volume2, Smartphone } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useEffect, useState } from 'react'

export function SettingsPage() {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return null
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="mx-auto mt-2 max-w-md space-y-6 p-4">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        </div>

        {/* Theme Section */}
        <div className="space-y-4">
          <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Appearance
          </div>

          <div className="space-y-4 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {(resolvedTheme ?? 'dark') === 'dark' ? (
                  <Moon className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <Sun className="h-5 w-5 text-amber-500" />
                )}
                <label className="text-sm font-medium text-foreground">Theme</label>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`rounded px-3 py-1 text-sm font-medium transition-all ${
                    theme === 'light'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`rounded px-3 py-1 text-sm font-medium transition-all ${
                    theme === 'dark'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Audio Section */}
        <div className="space-y-4">
          <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Audio
          </div>

          <div className="space-y-4 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Volume2 className="h-5 w-5 text-muted-foreground" />
                <label htmlFor="auto-play" className="text-sm font-medium text-foreground">
                  Auto-Play Next Section
                </label>
              </div>
              <Switch id="auto-play" defaultChecked={false} />
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2">
              <div className="flex items-center gap-3">
                <Volume2 className="h-5 w-5 text-muted-foreground" />
                <label htmlFor="click-track" className="text-sm font-medium text-foreground">
                  Click Track
                </label>
              </div>
              <Switch id="click-track" defaultChecked={true} />
            </div>
          </div>
        </div>

        {/* Device Section */}
        <div className="space-y-4">
          <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Device
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Smartphone className="h-5 w-5 text-muted-foreground" />
                <label htmlFor="screen-lock" className="text-sm font-medium text-foreground">
                  Keep Screen On
                </label>
              </div>
              <Switch id="screen-lock" defaultChecked={true} />
            </div>
          </div>
        </div>

        {/* About Section */}
        <div className="space-y-4">
          <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            About
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">App Version</span>
              <span className="font-mono text-sm text-foreground">1.0.0</span>
            </div>
            <div className="border-t border-border" />
            <button
              type="button"
              className="flex w-full items-center justify-between py-2 transition-colors hover:text-primary"
            >
              <span className="text-sm text-muted-foreground">Privacy Policy</span>
              <span className="text-muted-foreground">→</span>
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-between py-2 transition-colors hover:text-primary"
            >
              <span className="text-sm text-muted-foreground">Terms of Service</span>
              <span className="text-muted-foreground">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
