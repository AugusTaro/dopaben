import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BrandIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RefreshIcon,
  SparkleIcon,
} from '../components/Icons'
import { PostCard } from '../components/PostCard'
import { useApp } from '../context/AppContext'
import { generateWave } from '../logic/feed'
import {
  filterPostsForTab,
  getAccountIdFromTab,
  makeAccountTab,
  resolveValidTimelineTab,
} from '../logic/timeline'
import type { FeedItem, Post, SortMode, TimelineTab } from '../types/models'

const SHUFFLE_WAVE_SIZE = 15
const ORDERED_WAVE_SIZE = 25

export function HomePage() {
  const {
    accounts,
    posts,
    accountsMap,
    studyStatesMap,
    followedIds,
    followedAccounts,
    sortMode,
    setSortMode,
    timelineTab,
    setTimelineTab,
    dataVersion,
    navigate,
    setQuickImportOpen,
    showToast,
  } = useApp()

  const [menuOpen, setMenuOpen] = useState(false)
  const [shuffleNonce, setShuffleNonce] = useState(0)
  const [feedItems, setFeedItems] = useState<FeedItem[]>([])
  const [orderedReachedEnd, setOrderedReachedEnd] = useState(false)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const menuRef = useRef<HTMLDivElement | null>(null)
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const tabScrollRef = useRef<HTMLDivElement | null>(null)
  const waveSeqRef = useRef(0)
  const orderedOffsetRef = useRef(0)

  const effectiveTab = useMemo(
    () => resolveValidTimelineTab(timelineTab, followedIds, accountsMap),
    [timelineTab, followedIds, accountsMap],
  )

  const activeAccountId = getAccountIdFromTab(effectiveTab)
  const activeAccount = activeAccountId
    ? accountsMap.get(activeAccountId)
    : undefined

  // Keep latest studyStates in a ref so tapping Good/Bad never causes the active timeline to jump
  const studyStatesRef = useRef(studyStatesMap)
  useEffect(() => {
    studyStatesRef.current = studyStatesMap
  }, [studyStatesMap])

  const accountOrderMap = useMemo(() => {
    const map = new Map<string, number>()
    accounts.forEach((acc, idx) => map.set(acc.id, idx))
    return map
  }, [accounts])

  const accountOrderMapRef = useRef(accountOrderMap)
  useEffect(() => {
    accountOrderMapRef.current = accountOrderMap
  }, [accountOrderMap])

  const followedKey = useMemo(
    () => Array.from(followedIds).sort().join(','),
    [followedIds],
  )

  const candidatePosts = useMemo(
    () => filterPostsForTab(posts, effectiveTab, followedIds),
    [posts, effectiveTab, followedIds],
  )

  const candidatePostsRef = useRef<Post[]>(candidatePosts)
  useEffect(() => {
    candidatePostsRef.current = candidatePosts
  }, [candidatePosts])

  const postsById = useMemo(() => {
    const map = new Map<string, Post>()
    for (const post of posts) {
      map.set(post.id, post)
    }
    return map
  }, [posts])

  // Rebuild Wave 1 only when tab, sort mode, dataset import/delete, follows (on following tab), or manual reshuffle changes
  const rebuildDependencyKey =
    effectiveTab === 'following'
      ? `${effectiveTab}|${sortMode}|${dataVersion}|${followedKey}|${shuffleNonce}`
      : `${effectiveTab}|${sortMode}|${dataVersion}|${shuffleNonce}`

  useEffect(() => {
    const pool = candidatePostsRef.current
    if (pool.length === 0) {
      setFeedItems([])
      orderedOffsetRef.current = 0
      setOrderedReachedEnd(false)
      return
    }
    waveSeqRef.current += 1
    const waveId = waveSeqRef.current
    const waveSize =
      sortMode === 'ordered' ? ORDERED_WAVE_SIZE : SHUFFLE_WAVE_SIZE
    const wave = generateWave(pool, studyStatesRef.current, {
      mode: sortMode,
      waveSize,
      offset: 0,
      accountOrderMap: accountOrderMapRef.current,
    })
    orderedOffsetRef.current = wave.length
    setOrderedReachedEnd(
      sortMode === 'ordered' && wave.length >= pool.length,
    )
    setFeedItems(
      wave.map((post, idx) => ({
        key: `${post.id}__w${waveId}_${idx}`,
        post,
      })),
    )
  }, [rebuildDependencyKey, sortMode])

  const appendNextWave = useCallback(() => {
    const pool = candidatePostsRef.current
    if (pool.length === 0) return

    if (sortMode === 'ordered') {
      const startOffset = orderedOffsetRef.current
      if (startOffset >= pool.length) {
        setOrderedReachedEnd(true)
        return
      }
      const nextWave = generateWave(pool, studyStatesRef.current, {
        mode: 'ordered',
        waveSize: ORDERED_WAVE_SIZE,
        offset: startOffset,
        accountOrderMap: accountOrderMapRef.current,
      })
      if (nextWave.length === 0) {
        setOrderedReachedEnd(true)
        return
      }
      orderedOffsetRef.current = startOffset + nextWave.length
      if (orderedOffsetRef.current >= pool.length) {
        setOrderedReachedEnd(true)
      }
      waveSeqRef.current += 1
      const waveId = waveSeqRef.current
      setFeedItems((prev) => [
        ...prev,
        ...nextWave.map((post, idx) => ({
          key: `${post.id}__w${waveId}_${idx}`,
          post,
        })),
      ])
      return
    }

    setFeedItems((prev) => {
      const recentIds = prev.slice(-3).map((item) => item.post.id)
      waveSeqRef.current += 1
      const waveId = waveSeqRef.current
      const nextWave = generateWave(pool, studyStatesRef.current, {
        mode: sortMode,
        waveSize: SHUFFLE_WAVE_SIZE,
        recentPostIds: recentIds,
      })
      const nextItems = nextWave.map((post, idx) => ({
        key: `${post.id}__w${waveId}_${idx}`,
        post,
      }))
      return [...prev, ...nextItems]
    })
  }, [sortMode])

  useEffect(() => {
    const node = sentinelRef.current
    if (!node || candidatePosts.length === 0) return
    if (sortMode === 'ordered' && orderedReachedEnd) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          appendNextWave()
        }
      },
      { rootMargin: '360px 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [appendNextWave, candidatePosts.length, sortMode, orderedReachedEnd])

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [menuOpen])

  // Track horizontal overflow state of the timeline tab bar
  const updateTabScrollIndicators = useCallback(() => {
    const el = tabScrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    updateTabScrollIndicators()
    const el = tabScrollRef.current
    if (!el) return
    const onScroll = () => updateTabScrollIndicators()
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [updateTabScrollIndicators, followedAccounts.length])

  // Smoothly scroll the newly selected tab into view
  useEffect(() => {
    const el = tabScrollRef.current
    if (!el) return
    const activeBtn = el.querySelector<HTMLElement>('[aria-selected="true"]')
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      })
    }
  }, [effectiveTab])

  const scrollTabsBy = (delta: number) => {
    tabScrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' })
  }

  const handleSelectTab = (tab: TimelineTab) => {
    void setTimelineTab(tab)
    window.scrollTo({ top: 0 })
  }

  const handleSelectSort = async (mode: SortMode) => {
    setMenuOpen(false)
    await setSortMode(mode)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    const label =
      mode === 'weakness'
        ? '「苦手優先」モードに切り替えました'
        : mode === 'random'
          ? '「完全ランダム」モードに切り替えました'
          : '「番号順（問1→順）」モードに切り替えました'
    showToast(label)
  }

  const handleReshuffle = () => {
    setMenuOpen(false)
    setShuffleNonce((n) => n + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    showToast(
      sortMode === 'ordered'
        ? '先頭（問1）から表示し直しました'
        : 'タイムラインをリシャッフルしました',
    )
  }

  // Filter out any deleted posts in place without reordering remaining items
  const visibleFeedItems = useMemo(() => {
    const result: FeedItem[] = []
    for (const item of feedItems) {
      const latestPost = postsById.get(item.post.id)
      if (latestPost) {
        result.push({ key: item.key, post: latestPost })
      }
    }
    return result
  }, [feedItems, postsById])

  const sortModeBadge =
    sortMode === 'ordered'
      ? '番号順'
      : sortMode === 'random'
        ? 'ランダム'
        : '苦手優先'

  return (
    <div>
      <header className="sticky-header">
        <div className="header-bar">
          <div className="header-left">
            <span className="header-mobile-brand">
              <BrandIcon width={26} height={26} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="header-title-row">
                <h1 className="header-title">ホーム</h1>
                <span className="header-mode-pill">{sortModeBadge}</span>
              </div>
              {activeAccount && (
                <button
                  type="button"
                  className="header-subtitle-link"
                  onClick={() =>
                    navigate({ page: 'profile', accountId: activeAccount.id })
                  }
                >
                  {activeAccount.name} · 全{candidatePosts.length}問
                </button>
              )}
            </div>
          </div>

          <div className="popover-anchor" ref={menuRef}>
            <button
              type="button"
              id="sort-menu-btn"
              className="icon-btn accent"
              aria-label="出題ロジックの切り替えとリシャッフル"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <SparkleIcon />
            </button>

            {menuOpen && (
              <div className="popover-menu" role="menu">
                <div className="popover-header">タイムラインの出題順</div>
                <button
                  type="button"
                  id="sort-mode-weakness"
                  className="popover-item"
                  role="menuitemradio"
                  aria-checked={sortMode === 'weakness'}
                  onClick={() => void handleSelectSort('weakness')}
                >
                  <div>
                    <div>苦手優先</div>
                    <span className="popover-item-desc">
                      苦手スコア上位を中心に新規・得意もバランス出題
                    </span>
                  </div>
                  {sortMode === 'weakness' && (
                    <CheckIcon
                      style={{ color: 'var(--accent)', flexShrink: 0 }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  id="sort-mode-random"
                  className="popover-item"
                  role="menuitemradio"
                  aria-checked={sortMode === 'random'}
                  onClick={() => void handleSelectSort('random')}
                >
                  <div>
                    <div>完全ランダム</div>
                    <span className="popover-item-desc">
                      すべての対象問題を均等にシャッフル
                    </span>
                  </div>
                  {sortMode === 'random' && (
                    <CheckIcon
                      style={{ color: 'var(--accent)', flexShrink: 0 }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  id="sort-mode-ordered"
                  className="popover-item"
                  role="menuitemradio"
                  aria-checked={sortMode === 'ordered'}
                  onClick={() => void handleSelectSort('ordered')}
                >
                  <div>
                    <div>番号順（問1→順）</div>
                    <span className="popover-item-desc">
                      試験の問題番号どおりに順番に出題
                    </span>
                  </div>
                  {sortMode === 'ordered' && (
                    <CheckIcon
                      style={{ color: 'var(--accent)', flexShrink: 0 }}
                    />
                  )}
                </button>
                <div className="popover-divider" />
                <button
                  type="button"
                  id="reshuffle-btn"
                  className="popover-item"
                  role="menuitem"
                  onClick={handleReshuffle}
                >
                  <span>
                    {sortMode === 'ordered'
                      ? '先頭（問1）からやり直す'
                      : '手動リシャッフル'}
                  </span>
                  <RefreshIcon />
                </button>
                <button
                  type="button"
                  className="popover-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    navigate({ page: 'data' })
                  }}
                >
                  <span>SC午前Ⅱ（10回分）を取込・管理</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="tab-bar-wrap">
          {canScrollLeft && (
            <button
              type="button"
              className="tab-scroll-btn left"
              aria-label="タブを左にスクロール"
              onClick={() => scrollTabsBy(-220)}
            >
              <ChevronLeftIcon />
            </button>
          )}

          <div
            ref={tabScrollRef}
            className="tab-bar-scroll"
            role="tablist"
            aria-label="タイムライン切替"
          >
            <button
              type="button"
              role="tab"
              id="tab-recommended"
              aria-selected={effectiveTab === 'recommended'}
              className={`tab-item${effectiveTab === 'recommended' ? ' active' : ''}`}
              onClick={() => handleSelectTab('recommended')}
            >
              <span className="tab-item-label">おすすめ</span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-following"
              aria-selected={effectiveTab === 'following'}
              className={`tab-item${effectiveTab === 'following' ? ' active' : ''}`}
              onClick={() => handleSelectTab('following')}
            >
              <span className="tab-item-label">フォロー中</span>
            </button>

            {followedAccounts.map((acc) => {
              const accTab = makeAccountTab(acc.id)
              const isSelected = effectiveTab === accTab
              const isEmojiAvatar =
                !acc.avatar.startsWith('http://') &&
                !acc.avatar.startsWith('https://') &&
                !acc.avatar.startsWith('data:image/')
              return (
                <button
                  key={acc.id}
                  type="button"
                  role="tab"
                  id={`tab-account-${acc.id}`}
                  aria-selected={isSelected}
                  className={`tab-item tab-item-account${isSelected ? ' active' : ''}`}
                  onClick={() => handleSelectTab(accTab)}
                >
                  <span className="tab-item-label">
                    {isEmojiAvatar && acc.avatar && (
                      <span className="tab-account-avatar" aria-hidden="true">
                        {acc.avatar}
                      </span>
                    )}
                    <span className="tab-account-name">{acc.name}</span>
                  </span>
                </button>
              )
            })}
          </div>

          {canScrollRight && (
            <button
              type="button"
              className="tab-scroll-btn right"
              aria-label="タブを右にスクロール"
              onClick={() => scrollTabsBy(220)}
            >
              <ChevronRightIcon />
            </button>
          )}
        </div>
      </header>

      {visibleFeedItems.length === 0 ? (
        effectiveTab === 'following' && posts.length > 0 ? (
          <div className="empty-state">
            <h2 className="empty-state-title">
              フォロー中のアカウントがありません
            </h2>
            <p className="empty-state-desc">
              学習したい年度や試験区分のアカウントをフォローすると、ここに問題が流れ、上部タブから年度ごとのTLを切り替えられます。
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate({ page: 'explore', query: '', tag: '' })}
            >
              アカウントを探す
            </button>
          </div>
        ) : activeAccount ? (
          <div className="empty-state">
            <h2 className="empty-state-title">
              {activeAccount.name} に問題がありません
            </h2>
            <p className="empty-state-desc">
              このアカウントの問題をインポートするか、別のタイムラインタブに切り替えてください。
            </p>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => handleSelectTab('recommended')}
            >
              おすすめに戻る
            </button>
          </div>
        ) : (
          <div className="empty-state">
            <h2 className="empty-state-title">タイムラインに問題がありません</h2>
            <p className="empty-state-desc">
              JSON形式の問題データをインポートすると、SNS感覚で縦スクロール学習を始められます。
            </p>
            <div className="btn-row" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setQuickImportOpen(true)}
              >
                問題をインポート
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => navigate({ page: 'data' })}
              >
                データ管理を開く
              </button>
            </div>
          </div>
        )
      ) : (
        <>
          <section aria-label="問題タイムライン">
            {visibleFeedItems.map((item) => (
              <PostCard
                key={item.key}
                post={item.post}
                account={accountsMap.get(item.post.accountId)}
              />
            ))}
          </section>

          <div ref={sentinelRef} className="feed-sentinel">
            {sortMode === 'ordered' && orderedReachedEnd ? (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleReshuffle}
              >
                全{candidatePosts.length}問を表示済み（先頭からもう1周する）
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={appendNextWave}
              >
                次の問題ウェーブを読み込む
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
