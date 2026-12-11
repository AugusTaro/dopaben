export type ThemeMode = 'light' | 'dim' | 'black'
export type SortMode = 'weakness' | 'random' | 'ordered'
export type TimelineTab = 'recommended' | 'following' | `account:${string}`

export interface Account {
  id: string
  name: string
  handle: string
  bio: string
  avatar: string
  isSample?: boolean
  createdAt: number
  updatedAt: number
}

export interface Post {
  id: string
  accountId: string
  text: string
  images: string[]
  answer: string
  explanation: string
  explanationImages: string[]
  tags: string[]
  sourceUrl: string
  order: number
  createdAt: number
  updatedAt: number
}

export interface StudyState {
  postId: string
  goodCount: number
  badCount: number
  bookmarked: boolean
  bookmarkedAt: number | null
  updatedAt: number
}

export interface FollowRecord {
  accountId: string
  followedAt: number
}

export interface SettingRecord {
  key: string
  value: string | boolean | number
}

export interface AccountPackV1 {
  schemaVersion: '1.0'
  account: {
    id: string
    name: string
    handle: string
    bio: string
    avatar: string
  }
  posts: Array<{
    id: string
    text: string
    images: string[]
    answer: string
    explanation: string
    explanationImages: string[]
    tags: string[]
    sourceUrl: string
  }>
}

export interface BackupPayloadV1 {
  backupSchemaVersion: '1.0'
  app: 'dopaben'
  exportedAt: string
  accounts: Account[]
  posts: Post[]
  studyStates: StudyState[]
  follows: FollowRecord[]
  settings: SettingRecord[]
}

export interface ImportSummary {
  accountCount: number
  accountIds: string[]
  postCount: number
  newPostCount: number
  updatedPostCount: number
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'explore'; query: string; tag: string }
  | { page: 'bookmarks' }
  | { page: 'data' }
  | { page: 'profile'; accountId: string }

export interface FeedItem {
  key: string
  post: Post
}
