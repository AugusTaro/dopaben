import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ConfirmModal } from '../components/ConfirmModal'
import { CopyIcon } from '../components/Icons'
import { useApp } from '../context/AppContext'
import {
  buildGenericPrompt,
  buildScPrompt,
  SC_EXAM_DIVISIONS,
  SC_EXAM_SESSIONS,
  SCHEMA_V1_SAMPLE_JSON,
} from '../logic/prompts'
import type { ThemeMode } from '../types/models'

type PromptTab = 'sc' | 'generic' | 'schema'

const THEME_CARDS: Array<{
  id: ThemeMode
  label: string
  sub: string
  className: string
}> = [
  { id: 'light', label: 'ライト', sub: '#FFFFFF', className: 'light-card' },
  { id: 'dim', label: 'ダークブルー', sub: '#15202B', className: 'dim-card' },
  { id: 'black', label: 'ブラック', sub: '#000000', className: 'black-card' },
]

export function DataPage() {
  const {
    accounts,
    posts,
    studyStatesMap,
    followedIds,
    theme,
    setTheme,
    importJsonText,
    importJsonTexts,
    exportFullBackupJson,
    restoreBackupText,
    insertSampleData,
    removeSampleData,
    showToast,
  } = useApp()

  // Import state
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const importFileRef = useRef<HTMLInputElement | null>(null)

  // Prompt generator state
  const [promptTab, setPromptTab] = useState<PromptTab>('sc')
  const [scSessionId, setScSessionId] = useState<string>('2024_autumn')
  const [scDivisionId, setScDivisionId] = useState<'am2' | 'am1'>('am2')

  // Backup / restore state
  const [restoreText, setRestoreText] = useState('')
  const [restoreError, setRestoreError] = useState<string | null>(null)
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false)
  const restoreFileRef = useRef<HTMLInputElement | null>(null)

  const promptOutput = useMemo(() => {
    if (promptTab === 'sc') return buildScPrompt(scSessionId, scDivisionId)
    if (promptTab === 'generic') return buildGenericPrompt()
    return SCHEMA_V1_SAMPLE_JSON
  }, [promptTab, scSessionId, scDivisionId])

  const bookmarkCount = useMemo(() => {
    let count = 0
    for (const st of studyStatesMap.values()) {
      if (st.bookmarked) count += 1
    }
    return count
  }, [studyStatesMap])

  const handlePasteImport = async () => {
    setImportError(null)
    try {
      const clip = await navigator.clipboard.readText()
      if (!clip.trim()) {
        setImportError('クリップボードにテキストがありません。')
        return
      }
      setImportText(clip)
      showToast('クリップボードから貼り付けました')
    } catch {
      setImportError(
        'クリップボードへのアクセスが拒否されました。テキスト欄に手動で貼り付けてください。',
      )
    }
  }

  const handleRunImport = async () => {
    setImporting(true)
    setImportError(null)
    setImportSuccess(null)
    try {
      const res = await importJsonText(importText)
      if (!res.ok) {
        setImportError(res.error)
      } else {
        setImportText('')
        setImportSuccess(
          `${res.summary.accountCount}アカウント・${res.summary.postCount}問をインポートしました（新規 ${res.summary.newPostCount}問 / 更新 ${res.summary.updatedPostCount}問・学習履歴は保持）。`,
        )
      }
    } finally {
      setImporting(false)
    }
  }

  const handleImportFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setImporting(true)
    setImportError(null)
    setImportSuccess(null)
    try {
      const texts = await Promise.all(Array.from(files).map((f) => f.text()))
      const res = await importJsonTexts(texts)
      if (!res.ok) {
        setImportError(res.error)
      } else {
        setImportSuccess(
          `${files.length}ファイルから ${res.summary.accountCount}アカウント・${res.summary.postCount}問をインポートしました。`,
        )
      }
    } catch {
      setImportError('ファイルの読み込みに失敗しました。')
    } finally {
      e.target.value = ''
      setImporting(false)
    }
  }

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptOutput)
      showToast(
        promptTab === 'schema'
          ? 'JSONスキーマ例をコピーしました'
          : 'AI整形プロンプトをコピーしました',
      )
    } catch {
      showToast('コピーに失敗しました')
    }
  }

  const buildBackupFilename = () => {
    const stamp = new Date().toISOString().slice(0, 10)
    return `dopaben-backup-${stamp}.json`
  }

  const handleDownloadBackup = async () => {
    const json = await exportFullBackupJson()
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = buildBackupFilename()
    a.click()
    URL.revokeObjectURL(url)
    showToast('フルバックアップJSONをダウンロードしました')
  }

  const handleShareBackup = async () => {
    const json = await exportFullBackupJson()
    const filename = buildBackupFilename()
    if (typeof navigator.share === 'function') {
      try {
        const file = new File([json], filename, { type: 'application/json' })
        if (
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: 'ドパ勉 フルバックアップ',
            files: [file],
          })
          showToast('バックアップを共有しました')
          return
        }
        await navigator.share({
          title: 'ドパ勉 フルバックアップ',
          text: json,
        })
        showToast('バックアップを共有しました')
        return
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    await handleDownloadBackup()
  }

  const handleCopyBackup = async () => {
    const json = await exportFullBackupJson()
    try {
      await navigator.clipboard.writeText(json)
      showToast('フルバックアップJSONをコピーしました')
    } catch {
      showToast('コピーに失敗しました')
    }
  }

  const handleRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setRestoreError(null)
    try {
      const content = await file.text()
      setRestoreText(content)
      showToast('バックアップファイルを読み込みました。復元方式を選んでください')
    } catch {
      setRestoreError('バックアップファイルの読み込みに失敗しました。')
    } finally {
      e.target.value = ''
    }
  }

  const handleRunRestore = async (mode: 'merge' | 'overwrite') => {
    setRestoreError(null)
    const res = await restoreBackupText(restoreText, mode)
    if (!res.ok) {
      setRestoreError(res.error)
    } else {
      setRestoreText('')
    }
  }

  return (
    <div>
      <header className="sticky-header">
        <div className="header-bar">
          <h1 className="header-title">データ管理</h1>
        </div>
      </header>

      {/* 1. Problem JSON Import */}
      <section className="data-section" aria-labelledby="sec-import-title">
        <h2 id="sec-import-title" className="data-section-title">
          問題データのインポート
        </h2>
        <p className="data-section-desc">
          JSON スキーマ v1.0（単体オブジェクト <code>{'{...}'}</code>{' '}
          または配列 <code>{'[{...}]'}</code>）を取り込みます。AI回答の{' '}
          <code>```json</code> や前後の説明文は自動除去され、同一IDの再取り込みでも学習履歴は壊れません。
        </p>

        <textarea
          id="data-import-textarea"
          className="json-textarea"
          placeholder='AIで整形したJSONを貼り付け（```json ... ``` 付きでもそのままOK）'
          value={importText}
          onChange={(e) => {
            setImportText(e.target.value)
            if (importError) setImportError(null)
          }}
        />

        {importError && <div className="alert-box error">{importError}</div>}
        {importSuccess && (
          <div className="alert-box success">{importSuccess}</div>
        )}

        <div className="btn-row">
          <button
            type="button"
            id="data-paste-clipboard-btn"
            className="btn btn-outline btn-sm"
            onClick={() => void handlePasteImport()}
            disabled={importing}
          >
            クリップボードから貼付
          </button>
          <button
            type="button"
            id="data-pick-files-btn"
            className="btn btn-outline btn-sm"
            onClick={() => importFileRef.current?.click()}
            disabled={importing}
          >
            JSONファイル選択（複数可）
          </button>
          <input
            ref={importFileRef}
            type="file"
            accept=".json,application/json,text/plain"
            multiple
            className="hidden-file-input"
            onChange={handleImportFiles}
          />
          <button
            type="button"
            id="data-import-submit-btn"
            className="btn btn-primary btn-sm"
            disabled={importing || !importText.trim()}
            onClick={() => void handleRunImport()}
          >
            {importing ? '取り込み中...' : 'インポート実行'}
          </button>
        </div>
      </section>

      {/* 2. SC Exam AI Prompt Generator */}
      <section className="data-section" aria-labelledby="sec-prompt-title">
        <h2 id="sec-prompt-title" className="data-section-title">
          SC過去問 AI整形プロンプト生成
        </h2>
        <p className="data-section-desc">
          情報処理安全確保支援士（SC）の過去問などを ChatGPT / Gemini
          でドパ勉用 JSON に整形するためのプロンプトを1タップでコピーできます。
        </p>

        <div className="segmented-pills" role="tablist" aria-label="プロンプト種類">
          <button
            type="button"
            role="tab"
            id="prompt-tab-sc"
            aria-selected={promptTab === 'sc'}
            className={`tag-pill${promptTab === 'sc' ? ' active' : ''}`}
            onClick={() => setPromptTab('sc')}
          >
            SC過去問専用
          </button>
          <button
            type="button"
            role="tab"
            id="prompt-tab-generic"
            aria-selected={promptTab === 'generic'}
            className={`tag-pill${promptTab === 'generic' ? ' active' : ''}`}
            onClick={() => setPromptTab('generic')}
          >
            汎用プロンプト
          </button>
          <button
            type="button"
            role="tab"
            id="prompt-tab-schema"
            aria-selected={promptTab === 'schema'}
            className={`tag-pill${promptTab === 'schema' ? ' active' : ''}`}
            onClick={() => setPromptTab('schema')}
          >
            JSONスキーマ v1.0 例
          </button>
        </div>

        {promptTab === 'sc' && (
          <div className="select-grid-2">
            <div className="form-field">
              <label htmlFor="sc-session-select" className="form-label">
                試験回（令和4年春〜令和8年秋）
              </label>
              <select
                id="sc-session-select"
                className="form-select"
                value={scSessionId}
                onChange={(e) => setScSessionId(e.target.value)}
              >
                {SC_EXAM_SESSIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="sc-division-select" className="form-label">
                区分
              </label>
              <select
                id="sc-division-select"
                className="form-select"
                value={scDivisionId}
                onChange={(e) =>
                  setScDivisionId(e.target.value as 'am2' | 'am1')
                }
              >
                {SC_EXAM_DIVISIONS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}（全{d.questionCount}問）
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <pre className="prompt-preview">{promptOutput}</pre>

        <div className="btn-row">
          <button
            type="button"
            id="copy-prompt-btn"
            className="btn btn-primary btn-sm"
            onClick={() => void handleCopyPrompt()}
          >
            <CopyIcon />
            <span>
              {promptTab === 'schema'
                ? 'スキーマ例をコピー'
                : 'プロンプトを1タップコピー'}
            </span>
          </button>
        </div>
      </section>

      {/* 3. Full Backup & Restore */}
      <section className="data-section" aria-labelledby="sec-backup-title">
        <h2 id="sec-backup-title" className="data-section-title">
          フルバックアップ・復元
        </h2>
        <p className="data-section-desc">
          OS のブラウザキャッシュ削除対策として、問題データ・Good/Bad・ブックマーク・フォロー・設定を丸ごと JSON で書き出し・復元できます。
        </p>

        <div className="backup-summary-strip">
          <span>
            アカウント <strong>{accounts.length}</strong>
          </span>
          <span>
            問題 <strong>{posts.length}</strong>
          </span>
          <span>
            学習履歴 <strong>{studyStatesMap.size}</strong>
          </span>
          <span>
            ブックマーク <strong>{bookmarkCount}</strong>
          </span>
          <span>
            フォロー <strong>{followedIds.size}</strong>
          </span>
        </div>

        <div className="btn-row">
          <button
            type="button"
            id="backup-download-btn"
            className="btn btn-dark btn-sm"
            onClick={() => void handleDownloadBackup()}
          >
            JSONをダウンロード
          </button>
          <button
            type="button"
            id="backup-share-btn"
            className="btn btn-outline btn-sm"
            onClick={() => void handleShareBackup()}
          >
            共有（スマホ保存）
          </button>
          <button
            type="button"
            id="backup-copy-btn"
            className="btn btn-outline btn-sm"
            onClick={() => void handleCopyBackup()}
          >
            JSONをコピー
          </button>
        </div>

        <div className="restore-box">
          <div className="form-label" style={{ marginBottom: 8 }}>
            バックアップから復元
          </div>
          <textarea
            id="restore-backup-textarea"
            className="json-textarea"
            style={{ minHeight: 96 }}
            placeholder="フルバックアップJSONを貼り付けるか、ファイルを選択"
            value={restoreText}
            onChange={(e) => {
              setRestoreText(e.target.value)
              if (restoreError) setRestoreError(null)
            }}
          />
          {restoreError && <div className="alert-box error">{restoreError}</div>}

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => restoreFileRef.current?.click()}
            >
              バックアップファイル選択
            </button>
            <input
              ref={restoreFileRef}
              type="file"
              accept=".json,application/json,text/plain"
              className="hidden-file-input"
              onChange={handleRestoreFile}
            />
            <button
              type="button"
              id="restore-merge-btn"
              className="btn btn-primary btn-sm"
              disabled={!restoreText.trim()}
              onClick={() => void handleRunRestore('merge')}
            >
              マージ復元
            </button>
            <button
              type="button"
              id="restore-overwrite-btn"
              className="btn btn-danger-outline btn-sm"
              disabled={!restoreText.trim()}
              onClick={() => setConfirmOverwriteOpen(true)}
            >
              完全上書き復元
            </button>
          </div>
        </div>
      </section>

      {/* 4. Display Theme */}
      <section className="data-section" aria-labelledby="sec-theme-title">
        <h2 id="sec-theme-title" className="data-section-title">
          表示テーマ
        </h2>
        <p className="data-section-desc">
          旧Twitter定番の3テーマから選択できます（PWAのステータスバー色にも連動）。
        </p>

        <div className="theme-cards-grid" role="radiogroup" aria-label="表示テーマ選択">
          {THEME_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              id={`data-theme-${card.id}`}
              role="radio"
              aria-checked={theme === card.id}
              className={`theme-card-btn ${card.className}${theme === card.id ? ' active' : ''}`}
              onClick={() => void setTheme(card.id)}
            >
              <span>{card.label}</span>
              <span style={{ fontSize: 11, opacity: 0.72 }}>{card.sub}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Initial Sample Data */}
      <section className="data-section" aria-labelledby="sec-sample-title">
        <h2 id="sec-sample-title" className="data-section-title">
          初期サンプルデータ
        </h2>
        <p className="data-section-desc">
          動作確認用の100%オリジナル問題（2アカウント・8問・図解拡大テスト用SVG付き）を削除・再投入できます。
        </p>
        <div className="btn-row">
          <button
            type="button"
            id="remove-sample-btn"
            className="btn btn-danger-outline btn-sm"
            onClick={() => void removeSampleData()}
          >
            サンプルデータを削除
          </button>
          <button
            type="button"
            id="reinsert-sample-btn"
            className="btn btn-outline btn-sm"
            onClick={() => void insertSampleData()}
          >
            サンプルデータを再投入
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmOverwriteOpen}
        title="全データを完全上書き復元しますか？"
        description="現在この端末に保存されているすべてのアカウント・問題・学習履歴・設定が消去され、バックアップの内容に置き換わります。"
        confirmLabel="完全上書きを実行"
        danger
        onCancel={() => setConfirmOverwriteOpen(false)}
        onConfirm={() => {
          setConfirmOverwriteOpen(false)
          void handleRunRestore('overwrite')
        }}
      />
    </div>
  )
}
