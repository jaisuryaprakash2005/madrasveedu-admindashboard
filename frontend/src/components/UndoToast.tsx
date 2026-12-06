import { useEffect, useState } from 'react'

interface Props {
  message: string
  onUndo: () => void
  onDismiss: () => void
  duration?: number  // ms, default 5000
}

export default function UndoToast({ message, onUndo, onDismiss, duration = 5000 }: Props) {
  const [progress, setProgress] = useState(100)

  useEffect(() => {
    const start = Date.now()
    const interval = setInterval(() => {
      const elapsed = Date.now() - start
      const pct = Math.max(0, 100 - (elapsed / duration) * 100)
      setProgress(pct)
      if (pct <= 0) clearInterval(interval)
    }, 50)

    const timer = setTimeout(() => {
      onDismiss()
    }, duration)

    return () => {
      clearInterval(interval)
      clearTimeout(timer)
    }
  }, [duration, onDismiss])

  return (
    <div className="undo-toast" role="status" aria-live="polite">
      <span className="undo-toast-msg">{message}</span>
      <button className="undo-toast-btn" onClick={onUndo} type="button">
        ↩ Undo
      </button>
      <button
        className="undo-toast-close"
        onClick={onDismiss}
        type="button"
        aria-label="Dismiss"
      >
        ✕
      </button>
      <div
        className="undo-toast-bar"
        style={{ width: `${progress}%` }}
        role="progressbar"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  )
}
