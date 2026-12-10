import { useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useApp } from '../context/AppContext'
import type { ThemeMode } from '../types/models'
import { Avatar } from './Avatar'
import {
  BookmarkIcon,
  BrandIcon,
  DatabaseIcon,
  HomeIcon,
  PlusIcon,
  SearchIcon,
} from './Icons'

interface LayoutProps {
  children: ReactNode
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; bg: string }> = [
  { id: 'light', label: 'ライト', bg: '#FFFFFF' },
  { id: 'dim', label: 'ダークブルー', bg: '#15202B' },
  { id: 'black', label: 'ブラック', bg: '#000000' },
]

export function Layout({ children }: LayoutProps) {
  const {
    route,
    navigate,
    accounts,
    posts,
    followedIds,
    toggleFollow,
    theme,
    setTheme,
    setQuickImportOpen,
  } = useApp()

  const [sidebarQuery, setSidebarQuery] = useState('')

  const topTags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const post of posts) {
      for (const tag of post.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
  }, [posts])

  const handleSidebarSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = sidebarQuery.trim()
    navigate({ page: 'explore', query: trimmed, tag: '' })
  }

  return (
    <div className="app-shell">
      {/* Desktop Left Navigation */}
      <aside className="left-sidebar" aria-label="メインナビゲーション">
        <button
          type="button"
          className="brand-button"
          onClick={() => navigate({ page: 'home' })}
        >
          <BrandIcon className="brand-logo" />
          <span className="brand-title">ドパ勉</span>
        </button>

        <nav className="left-nav">
          <button
            type="button"
            id="nav-home"
            className={`left-nav-item${route.page === 'home' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'home' })}
          >
            <HomeIcon filled={route.page === 'home'} />
            <span className="left-nav-label">ホーム</span>
          </button>

          <button
            type="button"
            id="nav-explore"
            className={`left-nav-item${route.page === 'explore' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'explore', query: '', tag: '' })}
          >
            <SearchIcon width={26} height={26} />
            <span className="left-nav-label">検索・アカウント</span>
          </button>

          <button
            type="button"
            id="nav-bookmarks"
            className={`left-nav-item${route.page === 'bookmarks' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'bookmarks' })}
          >
            <BookmarkIcon
              filled={route.page === 'bookmarks'}
              width={26}
              height={26}
            />
            <span className="left-nav-label">ブックマーク</span>
          </button>

          <button
            type="button"
            id="nav-data"
            className={`left-nav-item${route.page === 'data' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'data' })}
          >
            <DatabaseIcon filled={route.page === 'data'} />
            <span className="left-nav-label">データ管理</span>
          </button>
        </nav>

        <button
          type="button"
          id="left-quick-import-btn"
          className="left-import-btn"
          onClick={() => setQuickImportOpen(true)}
        >
          <PlusIcon width={20} height={20} />
          <span className="left-import-label">問題をインポート</span>
        </button>
      </aside>

      {/* Center Timeline Column (600px on desktop, full width on mobile) */}
      <main className="main-column">{children}</main>

      {/* Desktop Right Sidebar */}
      <aside className="right-sidebar" aria-label="サイドバー">
        <form className="sidebar-search-form" onSubmit={handleSidebarSearch}>
          <span className="sidebar-search-icon">
            <SearchIcon width={18} height={18} />
          </span>
          <input
            type="search"
            className="sidebar-search-input"
            placeholder="キーワード・#タグを検索"
            value={sidebarQuery}
            onChange={(e) => setSidebarQuery(e.target.value)}
            aria-label="キーワード・タグを検索"
          />
        </form>

        <section className="sidebar-card" aria-label="表示テーマ">
          <h2 className="sidebar-card-title">表示テーマ</h2>
          <div className="theme-pills-row">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                id={`sidebar-theme-${opt.id}`}
                className={`theme-pill-btn${theme === opt.id ? ' active' : ''}`}
                onClick={() => void setTheme(opt.id)}
              >
                <span
                  className="theme-swatch"
                  style={{ backgroundColor: opt.bg }}
                />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </section>

        {accounts.length > 0 && (
          <section className="sidebar-card" aria-label="アカウント">
            <h2 className="sidebar-card-title">アカウント</h2>
            {accounts.slice(0, 4).map((acc) => {
              const isFollowing = followedIds.has(acc.id)
              return (
                <div key={acc.id} className="sidebar-row">
                  <button
                    type="button"
                    className="sidebar-row-link"
                    onClick={() =>
                      navigate({ page: 'profile', accountId: acc.id })
                    }
                  >
                    <Avatar avatar={acc.avatar} name={acc.name} size="sm" />
                    <div style={{ minWidth: 0 }}>
                      <div className="post-author-name">{acc.name}</div>
                      <div className="post-author-handle">{acc.handle}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${isFollowing ? 'btn-following' : 'btn-dark'}`}
                    onClick={() => void toggleFollow(acc.id)}
                  >
                    {isFollowing ? (
                      <>
                        <span className="label-following">フォロー中</span>
                        <span className="label-unfollow">解除</span>
                      </>
                    ) : (
                      'フォロー'
                    )}
                  </button>
                </div>
              )
            })}
            <button
              type="button"
              className="sidebar-more-btn"
              onClick={() => navigate({ page: 'explore', query: '', tag: '' })}
            >
              すべて表示
            </button>
          </section>
        )}

        {topTags.length > 0 && (
          <section className="sidebar-card" aria-label="よく出るタグ">
            <h2 className="sidebar-card-title">ハッシュタグ</h2>
            {topTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                className="sidebar-row"
                onClick={() => navigate({ page: 'explore', query: '', tag })}
              >
                <span className="trend-tag">#{tag}</span>
                <span className="trend-count">{count}問</span>
              </button>
            ))}
          </section>
        )}
      </aside>

      {/* Mobile Floating Action Button (Quick Import) */}
      {route.page !== 'data' && (
        <button
          type="button"
          id="mobile-quick-import-fab"
          className="mobile-fab"
          aria-label="問題をクイックインポート"
          onClick={() => setQuickImportOpen(true)}
        >
          <PlusIcon width={26} height={26} />
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="モバイルナビゲーション">
        <div className="mobile-nav-list">
          <button
            type="button"
            className={`mobile-nav-item${route.page === 'home' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'home' })}
          >
            <HomeIcon filled={route.page === 'home'} />
            <span>ホーム</span>
          </button>
          <button
            type="button"
            className={`mobile-nav-item${route.page === 'explore' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'explore', query: '', tag: '' })}
          >
            <SearchIcon width={23} height={23} />
            <span>検索</span>
          </button>
          <button
            type="button"
            className={`mobile-nav-item${route.page === 'bookmarks' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'bookmarks' })}
          >
            <BookmarkIcon
              filled={route.page === 'bookmarks'}
              width={23}
              height={23}
            />
            <span>保存</span>
          </button>
          <button
            type="button"
            className={`mobile-nav-item${route.page === 'data' ? ' active' : ''}`}
            onClick={() => navigate({ page: 'data' })}
          >
            <DatabaseIcon filled={route.page === 'data'} />
            <span>データ</span>
          </button>
        </div>
      </nav>
    </div>
  )
}
