import { useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { CloseIcon } from './Icons'

export function Lightbox() {
  const { lightboxSrc, setLightboxSrc } = useApp()

  useEffect(() => {
    if (!lightboxSrc) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxSrc(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxSrc, setLightboxSrc])

  if (!lightboxSrc) return null

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="画像の拡大表示"
      onClick={() => setLightboxSrc(null)}
    >
      <button
        type="button"
        className="lightbox-close"
        aria-label="閉じる"
        onClick={(e) => {
          e.stopPropagation()
          setLightboxSrc(null)
        }}
      >
        <CloseIcon width={22} height={22} />
      </button>
      <img
        src={lightboxSrc}
        alt="拡大図表"
        className="lightbox-img"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  )
}
