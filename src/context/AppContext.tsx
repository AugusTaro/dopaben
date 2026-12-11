import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { dbInstance } from '../db/database'
import { parseBackupJson, parseImportPacks } from '../logic/importer'
import { navigateTo, parseHash } from '../logic/router'
import {
  getAccountIdFromTab,
  getOrderedFollowedAccounts,
  makeAccountTab,
  parseTimelineTabSetting,
  resolveValidTimelineTab,
} from '../logic/timeline'
import type {
  Account,
  AppRoute,
  FollowRecord,
  ImportSummary,
  Post,
  SortMode,
  StudyState,
  ThemeMode,
  TimelineTab,
} from '../types/models'

const THEME_COLORS: Record<ThemeMode, string> = {
  light: '#FFFFFF',
  dim: '#15202B',
  black: '#000000',
}

function applyThemeToDocument(theme: ThemeMode): void {
  document.documentElement.setAttribute('data-theme', theme)
  try {
    localStorage.setItem('dopaben_theme', theme)
  } catch {
    // ignore storage restriction
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', THEME_COLORS[theme])
  }
  const statusBar = document.querySelector(
    'meta[name="apple-mobile-web-app-status-bar-style"]',
  )
  if (statusBar) {
    statusBar.setAttribute(
      'content',
      theme === 'light' ? 'default' : 'black-translucent',
    )
  }
}

interface AppContextValue {
  ready: boolean
  route: AppRoute
  navigate: (route: AppRoute) => void
  accounts: Account[]
  accountsMap: Map<string, Account>
  posts: Post[]
  studyStatesMap: Map<string, StudyState>
  followedIds: Set<string>
  followedAccounts: Account[]
  theme: ThemeMode
  sortMode: SortMode
  timelineTab: TimelineTab
  dataVersion: number
  toastMessage: string | null
  quickImportOpen: boolean
  lightboxSrc: string | null
  setQuickImportOpen: (open: boolean) => void
  setLightboxSrc: (src: string | null) => void
  showToast: (msg: string) => void
  setTheme: (theme: ThemeMode) => Promise<void>
  setSortMode: (mode: SortMode) => Promise<void>
  setTimelineTab: (tab: TimelineTab) => Promise<void>
  openAccountTimeline: (accountId: string) => Promise<void>
  incrementReaction: (postId: string, kind: 'good' | 'bad') => Promise<void>
  resetPostCounts: (postId: string) => Promise<void>
  toggleBookmark: (postId: string) => Promise<void>
  toggleFollow: (accountId: string) => Promise<void>
  followAccounts: (accountIds: string[]) => Promise<number>
  deletePost: (postId: string) => Promise<void>
  deleteAccount: (accountId: string) => Promise<void>
  importJsonText: (
    raw: string,
    options?: { autoFollowNewAccounts?: boolean },
  ) => Promise<{ ok: true; summary: ImportSummary } | { ok: false; error: string }>
  importJsonTexts: (
    rawList: string[],
    options?: { autoFollowNewAccounts?: boolean },
  ) => Promise<{ ok: true; summary: ImportSummary } | { ok: false; error: string }>
  restoreBackupText: (
    raw: string,
    mode: 'merge' | 'overwrite',
  ) => Promise<{ ok: true } | { ok: false; error: string }>
  exportFullBackupJson: () => Promise<string>
  insertSampleData: () => Promise<void>
  removeSampleData: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHash(window.location.hash),
  )
  const [accounts, setAccounts] = useState<Account[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [studyStatesMap, setStudyStatesMap] = useState<Map<string, StudyState>>(
    () => new Map(),
  )
  const [follows, setFollows] = useState<FollowRecord[]>([])
  const [theme, setThemeState] = useState<ThemeMode>('light')
  const [sortMode, setSortModeState] = useState<SortMode>('weakness')
  const [timelineTab, setTimelineTabState] =
    useState<TimelineTab>('recommended')
  const [dataVersion, setDataVersion] = useState(0)

  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const [quickImportOpen, setQuickImportOpen] = useState(false)
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
    }, 2800)
  }, [])

  const loadSnapshot = useCallback(async (bumpVersion = false) => {
    const snap = await dbInstance.getSnapshot()
    const sortedAccounts = [...snap.accounts].sort(
      (a, b) => a.createdAt - b.createdAt,
    )
    setAccounts(sortedAccounts)
    setPosts([...snap.posts].sort((a, b) => a.order - b.order))

    const nextStates = new Map<string, StudyState>()
    for (const s of snap.studyStates) {
      nextStates.set(s.postId, s)
    }
    setStudyStatesMap(nextStates)

    setFollows([...snap.follows].sort((a, b) => a.followedAt - b.followedAt))

    const nextAccountsMap = new Map(sortedAccounts.map((a) => [a.id, a]))
    const nextFollowedSet = new Set(snap.follows.map((f) => f.accountId))

    const settingsMap = new Map(snap.settings.map((s) => [s.key, s.value]))
    const savedTheme = settingsMap.get('theme')
    const resolvedTheme: ThemeMode =
      savedTheme === 'dim' || savedTheme === 'black' || savedTheme === 'light'
        ? savedTheme
        : 'light'
    setThemeState(resolvedTheme)
    applyThemeToDocument(resolvedTheme)

    const savedSort = settingsMap.get('sortMode')
    setSortModeState(
      savedSort === 'random' || savedSort === 'ordered'
        ? savedSort
        : 'weakness',
    )

    const parsedTab = parseTimelineTabSetting(settingsMap.get('timelineTab'))
    setTimelineTabState(
      resolveValidTimelineTab(parsedTab, nextFollowedSet, nextAccountsMap),
    )

    if (bumpVersion) {
      setDataVersion((v) => v + 1)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      await dbInstance.ensureInitialSampleData()
      if (!active) return
      await loadSnapshot(true)
      if (active) setReady(true)
    })()
    return () => {
      active = false
    }
  }, [loadSnapshot])

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash(window.location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = useCallback((nextRoute: AppRoute) => {
    navigateTo(nextRoute)
    setRoute(nextRoute)
    window.scrollTo({ top: 0 })
  }, [])

  const accountsMap = useMemo(() => {
    const map = new Map<string, Account>()
    for (const acc of accounts) {
      map.set(acc.id, acc)
    }
    return map
  }, [accounts])

  const followedIds = useMemo(
    () => new Set(follows.map((f) => f.accountId)),
    [follows],
  )

  const followedAccounts = useMemo(
    () => getOrderedFollowedAccounts(follows, accountsMap),
    [follows, accountsMap],
  )

  const setTheme = useCallback(async (nextTheme: ThemeMode) => {
    setThemeState(nextTheme)
    applyThemeToDocument(nextTheme)
    await dbInstance.setSetting('theme', nextTheme)
  }, [])

  const setSortMode = useCallback(async (nextMode: SortMode) => {
    setSortModeState(nextMode)
    await dbInstance.setSetting('sortMode', nextMode)
  }, [])

  const setTimelineTab = useCallback(async (nextTab: TimelineTab) => {
    setTimelineTabState(nextTab)
    await dbInstance.setSetting('timelineTab', nextTab)
  }, [])

  const followAccounts = useCallback(
    async (accountIds: string[]): Promise<number> => {
      if (accountIds.length === 0) return 0
      const added = await dbInstance.followAccounts(accountIds)
      if (added > 0) {
        const now = Date.now()
        setFollows((prev) => {
          const existing = new Set(prev.map((f) => f.accountId))
          const next = [...prev]
          let seq = 0
          for (const id of accountIds) {
            if (!existing.has(id)) {
              next.push({ accountId: id, followedAt: now + seq })
              existing.add(id)
              seq += 1
            }
          }
          return next
        })
        showToast(`${added}件のアカウントをフォローしました（TLタブに追加）`)
      }
      return added
    },
    [showToast],
  )

  const openAccountTimeline = useCallback(
    async (accountId: string) => {
      await dbInstance.followAccounts([accountId])
      setFollows((prev) => {
        if (prev.some((f) => f.accountId === accountId)) return prev
        return [...prev, { accountId, followedAt: Date.now() }]
      })
      const nextTab = makeAccountTab(accountId)
      setTimelineTabState(nextTab)
      await dbInstance.setSetting('timelineTab', nextTab)
      navigate({ page: 'home' })
    },
    [navigate],
  )

  const incrementReaction = useCallback(
    async (postId: string, kind: 'good' | 'bad') => {
      const updated = await dbInstance.incrementReaction(postId, kind)
      setStudyStatesMap((prev) => {
        const next = new Map(prev)
        next.set(postId, updated)
        return next
      })
    },
    [],
  )

  const resetPostCounts = useCallback(
    async (postId: string) => {
      const updated = await dbInstance.resetPostCounts(postId)
      setStudyStatesMap((prev) => {
        const next = new Map(prev)
        next.set(postId, updated)
        return next
      })
      showToast('Good / Bad カウントをリセットしました')
    },
    [showToast],
  )

  const toggleBookmark = useCallback(
    async (postId: string) => {
      const updated = await dbInstance.toggleBookmark(postId)
      setStudyStatesMap((prev) => {
        const next = new Map(prev)
        next.set(postId, updated)
        return next
      })
      showToast(
        updated.bookmarked
          ? 'ブックマークに追加しました'
          : 'ブックマークを解除しました',
      )
    },
    [showToast],
  )

  const toggleFollow = useCallback(
    async (accountId: string) => {
      const nowFollowing = await dbInstance.toggleFollow(accountId)
      setFollows((prev) => {
        if (nowFollowing) {
          if (prev.some((f) => f.accountId === accountId)) return prev
          return [...prev, { accountId, followedAt: Date.now() }]
        }
        return prev.filter((f) => f.accountId !== accountId)
      })
      if (!nowFollowing) {
        setTimelineTabState((curr) => {
          if (getAccountIdFromTab(curr) === accountId) {
            void dbInstance.setSetting('timelineTab', 'recommended')
            return 'recommended'
          }
          return curr
        })
      }
      showToast(
        nowFollowing
          ? 'フォローしました（ホームのTLタブに追加）'
          : 'フォローを解除しました',
      )
    },
    [showToast],
  )

  const deletePost = useCallback(
    async (postId: string) => {
      await dbInstance.deletePost(postId)
      setPosts((prev) => prev.filter((p) => p.id !== postId))
      setStudyStatesMap((prev) => {
        const next = new Map(prev)
        next.delete(postId)
        return next
      })
      showToast('問題を削除しました')
    },
    [showToast],
  )

  const deleteAccount = useCallback(
    async (accountId: string) => {
      await dbInstance.deleteAccount(accountId)
      await loadSnapshot(true)
      showToast('アカウントと関連問題を削除しました')
    },
    [loadSnapshot, showToast],
  )

  const importJsonTexts = useCallback(
    async (
      rawList: string[],
      options?: { autoFollowNewAccounts?: boolean },
    ): Promise<
      { ok: true; summary: ImportSummary } | { ok: false; error: string }
    > => {
      const allPacks = []
      for (let i = 0; i < rawList.length; i++) {
        const parsed = parseImportPacks(rawList[i])
        if (!parsed.ok) {
          const prefix =
            rawList.length > 1 ? `${i + 1}件目のファイル: ` : ''
          return { ok: false, error: `${prefix}${parsed.error}` }
        }
        allPacks.push(...parsed.data)
      }

      const summary = await dbInstance.importPacks(allPacks, {
        autoFollowNewAccounts: options?.autoFollowNewAccounts ?? true,
      })
      await loadSnapshot(true)
      showToast(
        `${summary.accountCount}アカウント・${summary.postCount}問を取り込みました`,
      )
      return { ok: true, summary }
    },
    [loadSnapshot, showToast],
  )

  const importJsonText = useCallback(
    async (raw: string, options?: { autoFollowNewAccounts?: boolean }) =>
      importJsonTexts([raw], options),
    [importJsonTexts],
  )

  const restoreBackupText = useCallback(
    async (
      raw: string,
      mode: 'merge' | 'overwrite',
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      const parsed = parseBackupJson(raw)
      if (!parsed.ok) return { ok: false, error: parsed.error }
      await dbInstance.restoreBackup(parsed.data, mode)
      await loadSnapshot(true)
      showToast(
        mode === 'overwrite'
          ? 'バックアップから完全上書き復元しました'
          : 'バックアップをマージ復元しました',
      )
      return { ok: true }
    },
    [loadSnapshot, showToast],
  )

  const exportFullBackupJson = useCallback(async () => {
    const backup = await dbInstance.exportFullBackup()
    return JSON.stringify(backup, null, 2)
  }, [])

  const insertSampleData = useCallback(async () => {
    const summary = await dbInstance.insertSampleData()
    await loadSnapshot(true)
    showToast(
      `サンプルデータ（${summary.accountCount}アカウント・${summary.postCount}問）を再投入しました`,
    )
  }, [loadSnapshot, showToast])

  const removeSampleData = useCallback(async () => {
    const removed = await dbInstance.removeSampleData()
    await loadSnapshot(true)
    showToast(
      removed > 0
        ? `サンプルデータ（${removed}アカウント）を削除しました`
        : '削除対象のサンプルデータはありません',
    )
  }, [loadSnapshot, showToast])

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      route,
      navigate,
      accounts,
      accountsMap,
      posts,
      studyStatesMap,
      followedIds,
      followedAccounts,
      theme,
      sortMode,
      timelineTab,
      dataVersion,
      toastMessage,
      quickImportOpen,
      lightboxSrc,
      setQuickImportOpen,
      setLightboxSrc,
      showToast,
      setTheme,
      setSortMode,
      setTimelineTab,
      openAccountTimeline,
      incrementReaction,
      resetPostCounts,
      toggleBookmark,
      toggleFollow,
      followAccounts,
      deletePost,
      deleteAccount,
      importJsonText,
      importJsonTexts,
      restoreBackupText,
      exportFullBackupJson,
      insertSampleData,
      removeSampleData,
    }),
    [
      ready,
      route,
      navigate,
      accounts,
      accountsMap,
      posts,
      studyStatesMap,
      followedIds,
      followedAccounts,
      theme,
      sortMode,
      timelineTab,
      dataVersion,
      toastMessage,
      quickImportOpen,
      lightboxSrc,
      showToast,
      setTheme,
      setSortMode,
      setTimelineTab,
      openAccountTimeline,
      incrementReaction,
      resetPostCounts,
      toggleBookmark,
      toggleFollow,
      followAccounts,
      deletePost,
      deleteAccount,
      importJsonText,
      importJsonTexts,
      restoreBackupText,
      exportFullBackupJson,
      insertSampleData,
      removeSampleData,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
