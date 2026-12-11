import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useApp } from '../context/AppContext'
import { CloseIcon } from './Icons'

export function QuickImportModal() {
  const {
    quickImportOpen,
    setQuickImportOpen,
    importJsonText,
    importJsonTexts,
    navigate,
    showToast,
  } = useApp()

  const [text, setText] = useState('')
  const [autoFollow, setAutoFollow] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!quickImportOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickImportOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [quickImportOpen, setQuickImportOpen])

  if (!quickImportOpen) return null

  const handleClose = () => {
    setError(null)
    setQuickImportOpen(false)
  }

  const handlePasteClipboard = async () => {
    setError(null)
    try {
      const clip = await navigator.clipboard.readText()
      if (!clip.trim()) {
        setError('クリップボードにテキストがありません。')
        return
      }
      setText(clip)
      showToast('クリップボードから貼り付けました')
    } catch {
      setError(
        'クリップボードの読み取りが許可されませんでした。下のテキスト欄に直接貼り付けてください。',
      )
    }
  }

  const handleImportText = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await importJsonText(text, {
        autoFollowNewAccounts: autoFollow,
      })
      if (!res.ok) {
        setError(res.error)
      } else {
        setText('')
        setQuickImportOpen(false)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const contents = await Promise.all(
        Array.from(files).map((file) => file.text()),
      )
      const res = await importJsonTexts(contents, {
        autoFollowNewAccounts: autoFollow,
      })
      if (!res.ok) {
        setError(res.error)
      } else {
        setText('')
        setQuickImportOpen(false)
      }
    } catch {
      setError('ファイルの読み込みに失敗しました。')
    } finally {
      e.target.value = ''
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-import-title"
      onClick={handleClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="quick-import-title" className="modal-title">
            問題をクイックインポート
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="閉じる"
            onClick={handleClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="modal-body">
          <p className="data-section-desc">
            ChatGPT / Gemini などで整形した JSON（<code>```json</code>{' '}
            や説明文付きでもOK）を貼り付けるか、JSONファイルを選択してください。同じIDを再取り込みしても学習履歴は保持されます。
          </p>

          <textarea
            id="quick-import-textarea"
            className="json-textarea"
            placeholder='{"schemaVersion":"1.0","account":{...},"posts":[...]}'
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (error) setError(null)
            }}
          />

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={autoFollow}
              onChange={(e) => setAutoFollow(e.target.checked)}
            />
            <span>新規アカウントを自動フォロー（ホームの年度別TLタブに追加）</span>
          </label>

          {error && <div className="alert-box error">{error}</div>}

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handlePasteClipboard}
              disabled={busy}
            >
              クリップボードから貼付
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              JSONファイル選択（複数可）
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              multiple
              className="hidden-file-input"
              onChange={handleFileChange}
            />
          </div>

          <div
            className="btn-row"
            style={{ justifyContent: 'space-between', marginTop: 16 }}
          >
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                handleClose()
                navigate({ page: 'data' })
              }}
            >
              SCプロンプト生成を見る
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !text.trim()}
              onClick={handleImportText}
            >
              {busy ? '取り込み中...' : 'インポート実行'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
