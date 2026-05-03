import { useAppStore } from '@/stores/appStore'
import { Button } from '@/components/ui/button'
import { Download, RefreshCw } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export function UpdateBanner() {
  const { updateAvailable, updateDownloaded, updateVersion } = useAppStore()

  return (
    <AnimatePresence>
      {updateDownloaded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-2 bg-primary/20 border-b border-primary/30 text-sm">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-primary" />
              <span className="text-foreground font-medium">
                Actualización {updateVersion} lista para instalar
              </span>
            </div>
            <Button
              size="sm"
              onClick={() => window.api.updater.installUpdate()}
              className="h-7 text-xs gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Reiniciar e instalar
            </Button>
          </div>
        </motion.div>
      )}
      {updateAvailable && !updateDownloaded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden"
        >
          <div className="flex items-center gap-2 px-4 py-1.5 bg-muted border-b border-border text-xs text-muted-foreground">
            <Download className="w-3.5 h-3.5" />
            <span>Descargando actualización {updateVersion}...</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
