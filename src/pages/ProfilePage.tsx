import { useMemo, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { ConfirmModal } from '../components/ConfirmModal'
import { ArrowLeftIcon } from '../components/Icons'
import { PostCard } from '../components/PostCard'
import { useApp } from '../context/AppContext'
import { computeWeaknessScore } from '../logic/feed'
import { exportAccountPack } from '../logic/importer'

interface ProfilePageProps {
  accountId: string
}

type ProfileTab = 'all' | 'weak'

export function ProfilePage({ accountId }: ProfilePageProps) {
  const {
    accountsMap,
    posts,
    studyStatesMap,
    followedIds,
    toggleFollow,
    deleteAccount,
    navigate,
    showToast,
  } = useApp()

  const account = accountsMap.get(accountId)
  const [tab, setTab] = useState<ProfileTab>('all')
  const [selectedTag, setSelectedTag] = useState<string>('')
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [weakSortSnapshot, setWeakSortSnapshot] = useState<Map<string, number>>(
    () => new Map(),
  )

  const accountPosts = useMemo(
    () =>
      posts
        .filter((p) => p.accountId === accountId)
        .sort((a, b) => a.order - b.order),
    [posts, accountId],
  )

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const post of accountPosts) {
      for (const tag of post.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag)
  }, [accountPosts])

  const handleSelectTab = (nextTab: ProfileTab) => {
    if (nextTab === 'weak') {
      // Snapshot current weakness scores so clicking Good/Bad doesn't jump cards mid-scroll
      const snap = new Map<string, number>()
      for (const post of accountPosts) {
        snap.set(post.id, computeWeaknessScore(studyStatesMap.get(post.id)))
      }
      setWeakSortSnapshot(snap)
    }
    setTab(nextTab)
  }

  const displayedPosts = useMemo(() => {
    const filtered = selectedTag
      ? accountPosts.filter((p) => p.tags.includes(selectedTag))
      : accountPosts

    if (tab === 'weak') {
      return [...filtered].sort((a, b) => {
        const scoreA = weakSortSnapshot.get(a.id) ?? 0
        const scoreB = weakSortSnapshot.get(b.id) ?? 0
        if (scoreB !== scoreA) return scoreB - scoreA
        return a.order - b.order
      })
    }
    return filtered
  }, [accountPosts, selectedTag, tab, weakSortSnapshot])

  if (!account) {
    return (
      <div>
        <header className="sticky-header">
          <div className="header-bar">
            <div className="header-left">
              <button
                type="button"
                className="icon-btn"
                aria-label="戻る"
                onClick={() => navigate({ page: 'explore', query: '', tag: '' })}
              >
                <ArrowLeftIcon />
              </button>
              <h1 className="header-title">アカウント</h1>
            </div>
          </div>
        </header>
        <div className="empty-state">
          <h2 className="empty-state-title">アカウントが見つかりません</h2>
          <p className="empty-state-desc">
            削除されたか、存在しないアカウントIDです。
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate({ page: 'home' })}
          >
            ホームに戻る
          </button>
        </div>
      </div>
    )
  }

  const isFollowing = followedIds.has(account.id)

  const handleExportAccountJson = () => {
    const json = exportAccountPack(account, accountPosts)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${account.id}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`${account.name} のJSONを書き出しました`)
  }

  return (
    <div>
      <header className="sticky-header">
        <div className="header-bar">
          <div className="header-left">
            <button
              type="button"
              className="icon-btn"
              aria-label="戻る"
              onClick={() => {
                if (window.history.length > 1) {
                  window.history.back()
                } else {
                  navigate({ page: 'home' })
                }
              }}
            >
              <ArrowLeftIcon />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="header-title">{account.name}</h1>
              <div className="header-subtitle">{accountPosts.length}件の問題</div>
            </div>
          </div>
        </div>
      </header>

      <div className="profile-banner" />

      <section className="profile-header-body" aria-label="アカウントプロフィール">
        <div className="profile-top-row">
          <Avatar avatar={account.avatar} name={account.name} size="lg" />
          <div className="profile-actions">
            <button
              type="button"
              id="profile-export-btn"
              className="btn btn-outline btn-sm"
              onClick={handleExportAccountJson}
            >
              JSON書出
            </button>
            <button
              type="button"
              id="profile-delete-btn"
              className="btn btn-danger-outline btn-sm"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              削除
            </button>
            <button
              type="button"
              id="profile-follow-btn"
              className={`btn btn-sm ${isFollowing ? 'btn-following' : 'btn-dark'}`}
              onClick={() => void toggleFollow(account.id)}
            >
              {isFollowing ? (
                <>
                  <span className="label-following">フォロー中</span>
                  <span className="label-unfollow">フォロー解除</span>
                </>
              ) : (
                'フォロー'
              )}
            </button>
          </div>
        </div>

        <h2 className="profile-name">{account.name}</h2>
        <div className="profile-handle">{account.handle}</div>
        {account.bio && <p className="profile-bio">{account.bio}</p>}
        <div className="profile-stats">
          <span>
            <strong>{accountPosts.length}</strong> 問
          </span>
          <span>
            <strong>{availableTags.length}</strong> タグ
          </span>
        </div>
      </section>

      {availableTags.length > 0 && (
        <div className="tag-filter-row" role="group" aria-label="タグ絞り込み">
          <button
            type="button"
            className={`tag-pill${selectedTag === '' ? ' active' : ''}`}
            onClick={() => setSelectedTag('')}
          >
            すべて
          </button>
          {availableTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`tag-pill${selectedTag === tag ? ' active' : ''}`}
              onClick={() =>
                setSelectedTag((prev) => (prev === tag ? '' : tag))
              }
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      <div
        className="tab-bar"
        style={{ borderBottom: '1px solid var(--border)' }}
        role="tablist"
        aria-label="アカウント問題の並び替え"
      >
        <button
          type="button"
          role="tab"
          id="profile-tab-all"
          aria-selected={tab === 'all'}
          className={`tab-item${tab === 'all' ? ' active' : ''}`}
          onClick={() => handleSelectTab('all')}
        >
          <span className="tab-item-label">全問</span>
        </button>
        <button
          type="button"
          role="tab"
          id="profile-tab-weak"
          aria-selected={tab === 'weak'}
          className={`tab-item${tab === 'weak' ? ' active' : ''}`}
          onClick={() => handleSelectTab('weak')}
        >
          <span className="tab-item-label">苦手順</span>
        </button>
      </div>

      <section aria-label="アカウントの問題一覧">
        {displayedPosts.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-desc">
              該当する問題がありません。
            </p>
          </div>
        ) : (
          displayedPosts.map((post) => (
            <PostCard key={post.id} post={post} account={account} />
          ))
        )}
      </section>

      <ConfirmModal
        open={confirmDeleteOpen}
        title={`「${account.name}」を削除しますか？`}
        description={`このアカウントと配下の ${accountPosts.length} 問、および紐づく学習履歴がすべて削除されます。`}
        confirmLabel="アカウントを削除"
        danger
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false)
          void deleteAccount(account.id).then(() => navigate({ page: 'home' }))
        }}
      />
    </div>
  )
}
