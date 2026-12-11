import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import type { Account, Post } from '../types/models'
import { Avatar } from './Avatar'
import { ConfirmModal } from './ConfirmModal'
import {
  BookmarkIcon,
  ExternalLinkIcon,
  MoreHorizontalIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from './Icons'

interface PostCardProps {
  post: Post
  account?: Account
}

interface BurstEffect {
  id: number
  kind: 'good' | 'bad'
}

/**
 * Reveal stages:
 * 0 = question only
 * 1 = question + Reply 1 (正解)
 * 2 = question + Reply 1 (正解) + Reply 2 (解説 + 図表 + 出典)
 */
type RevealStage = 0 | 1 | 2

export function PostCard({ post, account }: PostCardProps) {
  const {
    studyStatesMap,
    incrementReaction,
    resetPostCounts,
    toggleBookmark,
    deletePost,
    navigate,
    setLightboxSrc,
    showToast,
  } = useApp()

  const state = studyStatesMap.get(post.id)
  const goodCount = state?.goodCount ?? 0
  const badCount = state?.badCount ?? 0
  const bookmarked = state?.bookmarked ?? false

  const [revealStage, setRevealStage] = useState<RevealStage>(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [bouncing, setBouncing] = useState<'good' | 'bad' | 'bookmark' | null>(
    null,
  )
  const [bursts, setBursts] = useState<BurstEffect[]>([])
  const burstSeqRef = useRef(0)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  const triggerBounce = (kind: 'good' | 'bad' | 'bookmark') => {
    setBouncing(kind)
    window.setTimeout(() => {
      setBouncing((curr) => (curr === kind ? null : curr))
    }, 340)
  }

  const handleReaction = async (kind: 'good' | 'bad') => {
    burstSeqRef.current += 1
    const effectId = burstSeqRef.current
    setBursts((prev) => [...prev.slice(-4), { id: effectId, kind }])
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((item) => item.id !== effectId))
    }, 650)

    triggerBounce(kind)
    await incrementReaction(post.id, kind)
  }

  const handleBookmark = async () => {
    triggerBounce('bookmark')
    await toggleBookmark(post.id)
  }

  const handleCopyText = async () => {
    setMenuOpen(false)
    try {
      await navigator.clipboard.writeText(post.text)
      showToast('問題文をコピーしました')
    } catch {
      showToast('コピーに失敗しました')
    }
  }

  const authorName = account?.name ?? '不明なアカウント'
  const authorHandle = account?.handle ?? `@${post.accountId}`
  const authorAvatar = account?.avatar ?? '📘'

  const openProfile = () => {
    if (account) {
      navigate({ page: 'profile', accountId: account.id })
    }
  }

  const renderMediaGrid = (images: string[], labelPrefix: string) => {
    if (images.length === 0) return null
    const countClass =
      images.length === 1
        ? 'count-1'
        : images.length === 2
          ? 'count-2'
          : 'count-multi'
    return (
      <div className={`post-media-grid ${countClass}`}>
        {images.map((src, idx) => (
          <button
            key={`${labelPrefix}-${idx}`}
            type="button"
            className="post-media-btn"
            aria-label={`${labelPrefix}${idx + 1}を拡大表示`}
            onClick={(e) => {
              e.stopPropagation()
              setLightboxSrc(src)
            }}
          >
            <img
              src={src}
              alt={`${labelPrefix}${idx + 1}`}
              className="post-media-img"
              loading="lazy"
            />
          </button>
        ))}
      </div>
    )
  }

  const hasExplanationReply =
    Boolean(post.explanation) ||
    post.explanationImages.length > 0 ||
    Boolean(post.sourceUrl)

  const handleToggleQuestion = () => {
    setRevealStage((prev) => (prev === 0 ? 1 : 0))
  }

  const handleToggleExplanation = () => {
    if (!hasExplanationReply) return
    setRevealStage((prev) => (prev === 2 ? 1 : 2))
  }

  return (
    <>
      <article className="post-card" data-post-id={post.id}>
        <div className="post-row">
          <div className="post-avatar-col">
            <button
              type="button"
              onClick={openProfile}
              aria-label={`${authorName}のプロフィールを開く`}
            >
              <Avatar avatar={authorAvatar} name={authorName} />
            </button>
            {revealStage >= 1 && (
              <div className="thread-line" aria-hidden="true" />
            )}
          </div>

          <div className="post-content-col">
            <div className="post-header">
              <div className="post-author-line">
                <button
                  type="button"
                  className="post-author-name"
                  onClick={openProfile}
                >
                  {authorName}
                </button>
                <button
                  type="button"
                  className="post-author-handle"
                  onClick={openProfile}
                >
                  {authorHandle}
                </button>
              </div>

              <div className="popover-anchor" ref={menuRef}>
                <button
                  type="button"
                  className="icon-btn accent"
                  aria-label="問題のメニュー"
                  aria-expanded={menuOpen}
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuOpen((prev) => !prev)
                  }}
                >
                  <MoreHorizontalIcon />
                </button>

                {menuOpen && (
                  <div className="popover-menu" role="menu">
                    <button
                      type="button"
                      className="popover-item"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        void resetPostCounts(post.id)
                      }}
                    >
                      <span>カウントをリセット</span>
                    </button>
                    <button
                      type="button"
                      className="popover-item"
                      role="menuitem"
                      onClick={() => void handleCopyText()}
                    >
                      <span>問題文をコピー</span>
                    </button>
                    {post.sourceUrl && (
                      <a
                        href={post.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="popover-item"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                      >
                        <span>出典リンクを開く</span>
                        <ExternalLinkIcon />
                      </a>
                    )}
                    <div className="popover-divider" />
                    <button
                      type="button"
                      className="popover-item danger"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        setConfirmDeleteOpen(true)
                      }}
                    >
                      <span>この問題を削除</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div
              className="post-body-trigger"
              role="button"
              tabIndex={0}
              aria-expanded={revealStage >= 1}
              onClick={handleToggleQuestion}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleToggleQuestion()
                }
              }}
            >
              <p className="post-body-text">{post.text}</p>

              {renderMediaGrid(post.images, '問題図表')}

              {post.tags.length > 0 && (
                <div className="post-tags">
                  {post.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="post-tag-link"
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate({ page: 'explore', query: '', tag })
                      }}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}

              {revealStage === 0 && (
                <div className="reply-hint">タップして正解を表示</div>
              )}
            </div>

            <div className="post-actions" role="group" aria-label="学習アクション">
              <button
                type="button"
                className={`action-btn good${goodCount > 0 ? ' has-count' : ''}${bouncing === 'good' ? ' is-bouncing' : ''}`}
                aria-label={`Good（現在${goodCount}回）`}
                onClick={(e) => {
                  e.stopPropagation()
                  void handleReaction('good')
                }}
              >
                <span className="action-icon-ring">
                  <ThumbsUpIcon />
                </span>
                <span className="action-count">
                  {goodCount > 0 ? goodCount : ''}
                </span>
                {bursts
                  .filter((b) => b.kind === 'good')
                  .map((b) => (
                    <span key={b.id} className="floating-plus good">
                      +1
                    </span>
                  ))}
              </button>

              <button
                type="button"
                className={`action-btn bad${badCount > 0 ? ' has-count' : ''}${bouncing === 'bad' ? ' is-bouncing' : ''}`}
                aria-label={`Bad（現在${badCount}回）`}
                onClick={(e) => {
                  e.stopPropagation()
                  void handleReaction('bad')
                }}
              >
                <span className="action-icon-ring">
                  <ThumbsDownIcon />
                </span>
                <span className="action-count">
                  {badCount > 0 ? badCount : ''}
                </span>
                {bursts
                  .filter((b) => b.kind === 'bad')
                  .map((b) => (
                    <span key={b.id} className="floating-plus bad">
                      +1
                    </span>
                  ))}
              </button>

              <button
                type="button"
                className={`action-btn bookmark${bookmarked ? ' active' : ''}${bouncing === 'bookmark' ? ' is-bouncing' : ''}`}
                aria-label={
                  bookmarked ? 'ブックマークを解除' : 'ブックマークに保存'
                }
                aria-pressed={bookmarked}
                onClick={(e) => {
                  e.stopPropagation()
                  void handleBookmark()
                }}
              >
                <span className="action-icon-ring">
                  <BookmarkIcon filled={bookmarked} />
                </span>
              </button>
            </div>
          </div>
        </div>

        {revealStage >= 1 && (
          <div className="reply-thread" aria-label="正解と解説リプライ">
            {/* Reply 1: 正解（タップでさらに解説を展開） */}
            <div className="reply-item">
              <div className="post-avatar-col">
                <Avatar avatar={authorAvatar} name={authorName} size="sm" />
                {hasExplanationReply && revealStage === 2 && (
                  <div className="thread-line" aria-hidden="true" />
                )}
              </div>
              <div
                className={`reply-body-box${hasExplanationReply ? ' reply-expandable' : ''}`}
                role={hasExplanationReply ? 'button' : undefined}
                tabIndex={hasExplanationReply ? 0 : undefined}
                aria-expanded={hasExplanationReply ? revealStage === 2 : undefined}
                onClick={
                  hasExplanationReply ? handleToggleExplanation : undefined
                }
                onKeyDown={
                  hasExplanationReply
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleToggleExplanation()
                        }
                      }
                    : undefined
                }
              >
                <div className="reply-meta">
                  <span className="post-author-name">{authorName}</span>
                  <span className="reply-badge answer">正解</span>
                </div>
                <p className="reply-answer-text">{post.answer}</p>
                {hasExplanationReply && revealStage === 1 && (
                  <div className="reply-expand-cta">
                    タップして解説を表示
                  </div>
                )}
              </div>
            </div>

            {/* Reply 2: 解説 + 図表 + 出典リンク（2段階目タップで展開） */}
            {hasExplanationReply && revealStage === 2 && (
              <div className="reply-item reply-item-explanation">
                <div className="post-avatar-col">
                  <Avatar avatar={authorAvatar} name={authorName} size="sm" />
                </div>
                <div className="reply-body-box">
                  <div className="reply-meta">
                    <span className="post-author-name">{authorName}</span>
                    <span className="reply-badge explanation">解説</span>
                    <button
                      type="button"
                      className="reply-collapse-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        setRevealStage(1)
                      }}
                    >
                      解説を閉じる
                    </button>
                  </div>
                  {post.explanation && (
                    <p className="reply-explanation-text">{post.explanation}</p>
                  )}
                  {renderMediaGrid(post.explanationImages, '解説図表')}
                  {post.sourceUrl && (
                    <a
                      href={post.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="reply-source-link"
                    >
                      <ExternalLinkIcon />
                      <span>出典を開く</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </article>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="この問題を削除しますか？"
        description="この問題と、紐づく Good / Bad / ブックマーク状態が削除されます。元に戻すことはできません。"
        confirmLabel="削除する"
        danger
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false)
          void deletePost(post.id)
        }}
      />
    </>
  )
}
