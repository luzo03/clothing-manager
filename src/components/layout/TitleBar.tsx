import { Minus, Square, X } from 'lucide-react'

export function TitleBar() {
  return (
    <div className="titlebar-drag flex items-center justify-between h-9 px-4 bg-background border-b border-border/50 select-none shrink-0">
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 rounded bg-primary/20 flex items-center justify-center">
          <span className="text-primary text-xs font-bold">C</span>
        </div>
        <span className="text-xs font-medium text-muted-foreground">Clothing Manager</span>
      </div>
      <div className="titlebar-no-drag flex items-center">
        <button
          onClick={() => window.api.window.minimize()}
          className="w-9 h-9 flex items-center justify-center hover:bg-white/5 transition-colors text-muted-foreground hover:text-foreground"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.api.window.maximize()}
          className="w-9 h-9 flex items-center justify-center hover:bg-white/5 transition-colors text-muted-foreground hover:text-foreground"
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          onClick={() => window.api.window.close()}
          className="w-9 h-9 flex items-center justify-center hover:bg-red-500/80 hover:text-white transition-colors text-muted-foreground"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
