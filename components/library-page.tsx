'use client'

import { Music, Search, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface Song {
  id: string
  title: string
  artist: string
  key: string
  duration: string
}

const mockSongs: Song[] = [
  { id: '1', title: 'What A Beautiful Name', artist: 'Hillsong Worship', key: 'C', duration: '4:05' },
  { id: '2', title: 'Goodness of God', artist: 'Bethel Music', key: 'G', duration: '6:18' },
  { id: '3', title: 'Living Hope', artist: 'Phil Wickham', key: 'B', duration: '4:48' },
  { id: '4', title: 'Reckless Love', artist: 'Cory Asbury', key: 'D', duration: '7:20' },
  { id: '5', title: 'What A Day That Will Be', artist: 'Jim Croce', key: 'F', duration: '3:45' },
  { id: '6', title: 'Blessed Assurance', artist: 'Fanny J. Crosby', key: 'A', duration: '2:58' },
]

export function LibraryPage({ onSelectSong }: { onSelectSong: (song: Song) => void }) {
  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="mx-auto mt-2 max-w-md space-y-4 p-4">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">Song Library</h1>
          <Button size="icon" variant="outline" className="rounded-lg border-border hover:bg-muted">
            <Plus className="h-5 w-5" />
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
          <Input
            placeholder="Search songs..."
            className="border-border bg-card pl-10 text-foreground placeholder:text-muted-foreground"
          />
        </div>

        {/* Song List */}
        <div className="space-y-2">
          {mockSongs.map((song) => (
            <button
              key={song.id}
              type="button"
              onClick={() => onSelectSong(song)}
              className="group flex w-full items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-border hover:bg-muted/80"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/15 transition-colors group-hover:bg-primary/25">
                <Music className="h-6 w-6 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-foreground">{song.title}</p>
                <p className="truncate text-sm text-muted-foreground">{song.artist}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-xs text-primary">{song.key}</p>
                <p className="text-xs text-muted-foreground">{song.duration}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
