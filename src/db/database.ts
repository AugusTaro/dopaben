import { openDB } from 'idb'
import type { DBSchema, IDBPDatabase } from 'idb'
import {
  DEFAULT_FOLLOWED_SAMPLE_IDS,
  SAMPLE_ACCOUNT_IDS,
  SAMPLE_ACCOUNT_PACKS,
} from '../data/sampleData'
import type {
  Account,
  AccountPackV1,
  BackupPayloadV1,
  FollowRecord,
  ImportSummary,
  Post,
  SettingRecord,
  StudyState,
} from '../types/models'

export const DEFAULT_DB_NAME = 'dopaben-db'
const DB_VERSION = 1

export interface DopabenDBSchema extends DBSchema {
  accounts: {
    key: string
    value: Account
  }
  posts: {
    key: string
    value: Post
    indexes: {
      'by-accountId': string
      'by-createdAt': number
    }
  }
  studyStates: {
    key: string
    value: StudyState
  }
  follows: {
    key: string
    value: FollowRecord
  }
  settings: {
    key: string
    value: SettingRecord
  }
}

export interface FullSnapshot {
  accounts: Account[]
  posts: Post[]
  studyStates: StudyState[]
  follows: FollowRecord[]
  settings: SettingRecord[]
}

export class DopabenDatabase {
  private readonly dbName: string
  private dbPromise: Promise<IDBPDatabase<DopabenDBSchema>> | null = null

  constructor(dbName: string = DEFAULT_DB_NAME) {
    this.dbName = dbName
  }

  private getDb(): Promise<IDBPDatabase<DopabenDBSchema>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<DopabenDBSchema>(this.dbName, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('accounts')) {
            db.createObjectStore('accounts', { keyPath: 'id' })
          }
          if (!db.objectStoreNames.contains('posts')) {
            const postStore = db.createObjectStore('posts', { keyPath: 'id' })
            postStore.createIndex('by-accountId', 'accountId')
            postStore.createIndex('by-createdAt', 'createdAt')
          }
          if (!db.objectStoreNames.contains('studyStates')) {
            db.createObjectStore('studyStates', { keyPath: 'postId' })
          }
          if (!db.objectStoreNames.contains('follows')) {
            db.createObjectStore('follows', { keyPath: 'accountId' })
          }
          if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings', { keyPath: 'key' })
          }
        },
      })
    }
    return this.dbPromise
  }

  async close(): Promise<void> {
    if (this.dbPromise) {
      const db = await this.dbPromise
      db.close()
      this.dbPromise = null
    }
  }

  async getSnapshot(): Promise<FullSnapshot> {
    const db = await this.getDb()
    const tx = db.transaction(
      ['accounts', 'posts', 'studyStates', 'follows', 'settings'],
      'readonly',
    )
    const [accounts, posts, studyStates, follows, settings] = await Promise.all([
      tx.objectStore('accounts').getAll(),
      tx.objectStore('posts').getAll(),
      tx.objectStore('studyStates').getAll(),
      tx.objectStore('follows').getAll(),
      tx.objectStore('settings').getAll(),
    ])
    await tx.done
    return { accounts, posts, studyStates, follows, settings }
  }

  /**
   * Upserts accounts and posts without modifying existing studyStates or follows.
   * When autoFollowNewAccounts is true, only newly added accounts are auto-followed;
   * re-importing an existing account never alters its follow state.
   */
  async importPacks(
    packs: readonly AccountPackV1[],
    options?: { markAsSample?: boolean; autoFollowNewAccounts?: boolean },
  ): Promise<ImportSummary> {
    const db = await this.getDb()
    const tx = db.transaction(['accounts', 'posts', 'follows'], 'readwrite')
    const accountStore = tx.objectStore('accounts')
    const postStore = tx.objectStore('posts')
    const followStore = tx.objectStore('follows')

    const now = Date.now()
    let newPostCount = 0
    let updatedPostCount = 0
    let newAccountSeq = 0
    const seenAccounts = new Set<string>()

    for (const pack of packs) {
      seenAccounts.add(pack.account.id)
      const existingAccount = await accountStore.get(pack.account.id)
      const accountRecord: Account = {
        id: pack.account.id,
        name: pack.account.name,
        handle: pack.account.handle,
        bio: pack.account.bio,
        avatar: pack.account.avatar,
        isSample: options?.markAsSample ?? existingAccount?.isSample ?? false,
        createdAt: existingAccount?.createdAt ?? now,
        updatedAt: now,
      }
      await accountStore.put(accountRecord)

      if (!existingAccount && options?.autoFollowNewAccounts) {
        const existingFollow = await followStore.get(pack.account.id)
        if (!existingFollow) {
          await followStore.put({
            accountId: pack.account.id,
            followedAt: now + newAccountSeq,
          })
          newAccountSeq += 1
        }
      }

      for (let i = 0; i < pack.posts.length; i++) {
        const rawPost = pack.posts[i]
        const existingPost = await postStore.get(rawPost.id)
        if (existingPost) {
          updatedPostCount += 1
        } else {
          newPostCount += 1
        }
        const postRecord: Post = {
          id: rawPost.id,
          accountId: pack.account.id,
          text: rawPost.text,
          images: [...rawPost.images],
          answer: rawPost.answer,
          explanation: rawPost.explanation,
          explanationImages: [...rawPost.explanationImages],
          tags: [...rawPost.tags],
          sourceUrl: rawPost.sourceUrl,
          order: i,
          createdAt: existingPost?.createdAt ?? now + i,
          updatedAt: now,
        }
        await postStore.put(postRecord)
      }
    }

    await tx.done
    return {
      accountCount: seenAccounts.size,
      accountIds: Array.from(seenAccounts),
      postCount: newPostCount + updatedPostCount,
      newPostCount,
      updatedPostCount,
    }
  }

  async ensureInitialSampleData(): Promise<boolean> {
    const db = await this.getDb()
    const initialized = await db.get('settings', 'sampleInitialized')
    if (initialized?.value === true) {
      return false
    }

    const existingAccounts = await db.count('accounts')
    if (existingAccounts === 0) {
      await this.importPacks(SAMPLE_ACCOUNT_PACKS, { markAsSample: true })
      const tx = db.transaction(['follows', 'settings'], 'readwrite')
      const now = Date.now()
      for (const accountId of DEFAULT_FOLLOWED_SAMPLE_IDS) {
        await tx.objectStore('follows').put({ accountId, followedAt: now })
      }
      await tx.objectStore('settings').put({
        key: 'sampleInitialized',
        value: true,
      })
      await tx.done
      return true
    }

    await db.put('settings', { key: 'sampleInitialized', value: true })
    return false
  }

  async insertSampleData(): Promise<ImportSummary> {
    const summary = await this.importPacks(SAMPLE_ACCOUNT_PACKS, {
      markAsSample: true,
    })
    const db = await this.getDb()
    const tx = db.transaction(['follows', 'settings'], 'readwrite')
    const now = Date.now()
    for (const accountId of DEFAULT_FOLLOWED_SAMPLE_IDS) {
      const existing = await tx.objectStore('follows').get(accountId)
      if (!existing) {
        await tx.objectStore('follows').put({ accountId, followedAt: now })
      }
    }
    await tx.objectStore('settings').put({
      key: 'sampleInitialized',
      value: true,
    })
    await tx.done
    return summary
  }

  async removeSampleData(): Promise<number> {
    const db = await this.getDb()
    const allAccounts = await db.getAll('accounts')
    const sampleIdSet = new Set<string>(SAMPLE_ACCOUNT_IDS)
    const targetIds = allAccounts
      .filter((a) => a.isSample || sampleIdSet.has(a.id))
      .map((a) => a.id)

    for (const accountId of targetIds) {
      await this.deleteAccount(accountId)
    }
    return targetIds.length
  }

  async incrementReaction(
    postId: string,
    kind: 'good' | 'bad',
  ): Promise<StudyState> {
    const db = await this.getDb()
    const tx = db.transaction('studyStates', 'readwrite')
    const store = tx.objectStore('studyStates')
    const existing = await store.get(postId)
    const now = Date.now()
    const next: StudyState = {
      postId,
      goodCount: (existing?.goodCount ?? 0) + (kind === 'good' ? 1 : 0),
      badCount: (existing?.badCount ?? 0) + (kind === 'bad' ? 1 : 0),
      bookmarked: existing?.bookmarked ?? false,
      bookmarkedAt: existing?.bookmarkedAt ?? null,
      updatedAt: now,
    }
    await store.put(next)
    await tx.done
    return next
  }

  async resetPostCounts(postId: string): Promise<StudyState> {
    const db = await this.getDb()
    const tx = db.transaction('studyStates', 'readwrite')
    const store = tx.objectStore('studyStates')
    const existing = await store.get(postId)
    const next: StudyState = {
      postId,
      goodCount: 0,
      badCount: 0,
      bookmarked: existing?.bookmarked ?? false,
      bookmarkedAt: existing?.bookmarkedAt ?? null,
      updatedAt: Date.now(),
    }
    await store.put(next)
    await tx.done
    return next
  }

  async toggleBookmark(postId: string): Promise<StudyState> {
    const db = await this.getDb()
    const tx = db.transaction('studyStates', 'readwrite')
    const store = tx.objectStore('studyStates')
    const existing = await store.get(postId)
    const now = Date.now()
    const nextBookmarked = !(existing?.bookmarked ?? false)
    const next: StudyState = {
      postId,
      goodCount: existing?.goodCount ?? 0,
      badCount: existing?.badCount ?? 0,
      bookmarked: nextBookmarked,
      bookmarkedAt: nextBookmarked ? now : null,
      updatedAt: now,
    }
    await store.put(next)
    await tx.done
    return next
  }

  async toggleFollow(accountId: string): Promise<boolean> {
    const db = await this.getDb()
    const tx = db.transaction('follows', 'readwrite')
    const store = tx.objectStore('follows')
    const existing = await store.get(accountId)
    let isFollowing: boolean
    if (existing) {
      await store.delete(accountId)
      isFollowing = false
    } else {
      await store.put({ accountId, followedAt: Date.now() })
      isFollowing = true
    }
    await tx.done
    return isFollowing
  }

  async followAccounts(accountIds: readonly string[]): Promise<number> {
    const db = await this.getDb()
    const tx = db.transaction('follows', 'readwrite')
    const store = tx.objectStore('follows')
    const now = Date.now()
    let added = 0
    for (const accountId of accountIds) {
      const existing = await store.get(accountId)
      if (!existing) {
        await store.put({ accountId, followedAt: now + added })
        added += 1
      }
    }
    await tx.done
    return added
  }

  async setSetting(key: string, value: string | boolean | number): Promise<void> {
    const db = await this.getDb()
    await db.put('settings', { key, value })
  }

  async deletePost(postId: string): Promise<void> {
    const db = await this.getDb()
    const tx = db.transaction(['posts', 'studyStates'], 'readwrite')
    await tx.objectStore('posts').delete(postId)
    await tx.objectStore('studyStates').delete(postId)
    await tx.done
  }

  async deleteAccount(accountId: string): Promise<void> {
    const db = await this.getDb()
    const tx = db.transaction(
      ['accounts', 'posts', 'studyStates', 'follows'],
      'readwrite',
    )
    const postIndex = tx.objectStore('posts').index('by-accountId')
    const posts = await postIndex.getAll(accountId)
    for (const post of posts) {
      await tx.objectStore('posts').delete(post.id)
      await tx.objectStore('studyStates').delete(post.id)
    }
    await tx.objectStore('accounts').delete(accountId)
    await tx.objectStore('follows').delete(accountId)
    await tx.done
  }

  async exportFullBackup(): Promise<BackupPayloadV1> {
    const snapshot = await this.getSnapshot()
    return {
      backupSchemaVersion: '1.0',
      app: 'dopaben',
      exportedAt: new Date().toISOString(),
      accounts: snapshot.accounts,
      posts: snapshot.posts,
      studyStates: snapshot.studyStates,
      follows: snapshot.follows,
      settings: snapshot.settings,
    }
  }

  async restoreBackup(
    backup: BackupPayloadV1,
    mode: 'merge' | 'overwrite',
  ): Promise<void> {
    const db = await this.getDb()
    const tx = db.transaction(
      ['accounts', 'posts', 'studyStates', 'follows', 'settings'],
      'readwrite',
    )

    const accountStore = tx.objectStore('accounts')
    const postStore = tx.objectStore('posts')
    const stateStore = tx.objectStore('studyStates')
    const followStore = tx.objectStore('follows')
    const settingStore = tx.objectStore('settings')

    if (mode === 'overwrite') {
      await Promise.all([
        accountStore.clear(),
        postStore.clear(),
        stateStore.clear(),
        followStore.clear(),
        settingStore.clear(),
      ])
    }

    for (const account of backup.accounts) {
      await accountStore.put(account)
    }
    for (const post of backup.posts) {
      await postStore.put(post)
    }

    if (mode === 'overwrite') {
      for (const state of backup.studyStates) {
        await stateStore.put(state)
      }
    } else {
      for (const incoming of backup.studyStates) {
        const existing = await stateStore.get(incoming.postId)
        if (!existing || incoming.updatedAt >= existing.updatedAt) {
          await stateStore.put(incoming)
        }
      }
    }

    for (const follow of backup.follows) {
      await followStore.put(follow)
    }
    for (const setting of backup.settings) {
      await settingStore.put(setting)
    }

    // Ensure sampleInitialized remains true so sample data won't unexpectedly re-seed
    await settingStore.put({ key: 'sampleInitialized', value: true })
    await tx.done
  }
}

export const dbInstance = new DopabenDatabase()
