import { useApp } from '../context/AppContext'

export function Toast() {
  const { toastMessage } = useApp()
  if (!toastMessage) return null

  return (
    <div className="toast-banner" role="status" aria-live="polite">
      {toastMessage}
    </div>
  )
}
