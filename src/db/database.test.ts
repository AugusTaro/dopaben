import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { DopabenDatabase } from './database'
import type { AccountPackV1 } from '../types/models'

let dbCounter = 0
const createdDbs: DopabenDatabase[] = []

function createTestDb(): DopabenDatabase {
  dbCounter += 1
  const db = new DopabenDatabase(`dopaben-test-db-${Date.now()}-${dbCounter}`)
  createdDbs.push(db)
  return db
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const db = createdDbs.pop()
    if (db) await db.close()
  }
})

const SAMPLE_PACK: AccountPackV1 = {
  schemaVersion: '1.0',
  account: {
    id: 'sc_2024_autumn_am2',
    name: 'SC 令和6年秋 午前Ⅱ',
    handle: '@sc_r06_autumn_am2',
    bio: '令和6年秋 午前Ⅱ',
    avatar: '🛡️',
  },
  posts: [
    {
      id: 'sc_2024_autumn_am2_q01',
      text: '【問1】初期テキスト',
      images: [],
      answer: '正解：ア',
      explanation: '初期解説',
      explanationImages: [],
      tags: ['ネットワーク'],
      sourceUrl: '',
    },
    {
      id: 'sc_2024_autumn_am2_q02',
      text: '【問2】暗号問題',
      images: [],
      answer: '正解：イ',
      explanation: '暗号解説',
      explanationImages: [],
      tags: ['暗号'],
      sourceUrl: '',
    },
  ],
}

describe('DopabenDatabase (IndexedDB integration)', () => {
  it('seeds initial sample data once and does not re-seed after removal', async () => {
    const db = createTestDb()
    const seededFirst = await db.ensureInitialSampleData()
    expect(seededFirst).toBe(true)

    const snap1 = await db.getSnapshot()
    expect(snap1.accounts).toHaveLength(2)
    expect(snap1.posts).toHaveLength(8)
    expect(snap1.follows).toHaveLength(1)

    const removedCount = await db.removeSampleData()
    expect(removedCount).toBe(2)

    const snapAfterRemove = await db.getSnapshot()
    expect(snapAfterRemove.accounts).toHaveLength(0)
    expect(snapAfterRemove.posts).toHaveLength(0)

    const seededSecond = await db.ensureInitialSampleData()
    expect(seededSecond).toBe(false)
    expect((await db.getSnapshot()).accounts).toHaveLength(0)
  })

  it('preserves Good/Bad/Bookmark and Follow state when re-importing same account/post IDs', async () => {
    const db = createTestDb()
    const summary1 = await db.importPacks([SAMPLE_PACK])
    expect(summary1).toEqual({
      accountCount: 1,
      accountIds: ['sc_2024_autumn_am2'],
      postCount: 2,
      newPostCount: 2,
      updatedPostCount: 0,
    })

    await db.incrementReaction('sc_2024_autumn_am2_q01', 'bad')
    await db.incrementReaction('sc_2024_autumn_am2_q01', 'bad')
    await db.incrementReaction('sc_2024_autumn_am2_q01', 'good')
    await db.toggleBookmark('sc_2024_autumn_am2_q01')
    const following = await db.toggleFollow('sc_2024_autumn_am2')
    expect(following).toBe(true)

    // Re-import updated text & explanation for same IDs
    const updatedPack: AccountPackV1 = {
      ...SAMPLE_PACK,
      account: {
        ...SAMPLE_PACK.account,
        bio: '更新後のプロフィール',
      },
      posts: [
        {
          ...SAMPLE_PACK.posts[0],
          text: '【問1】修正版テキスト',
          explanation: '修正版解説',
        },
        SAMPLE_PACK.posts[1],
      ],
    }

    const summary2 = await db.importPacks([updatedPack])
    expect(summary2).toEqual({
      accountCount: 1,
      accountIds: ['sc_2024_autumn_am2'],
      postCount: 2,
      newPostCount: 0,
      updatedPostCount: 2,
    })

    const snap = await db.getSnapshot()
    const updatedPost = snap.posts.find((p) => p.id === 'sc_2024_autumn_am2_q01')
    const state = snap.studyStates.find(
      (s) => s.postId === 'sc_2024_autumn_am2_q01',
    )
    expect(updatedPost?.text).toBe('【問1】修正版テキスト')
    expect(state?.badCount).toBe(2)
    expect(state?.goodCount).toBe(1)
    expect(state?.bookmarked).toBe(true)
    expect(snap.follows.some((f) => f.accountId === 'sc_2024_autumn_am2')).toBe(
      true,
    )
  })

  it('supports count reset, single post delete, and account cascade delete', async () => {
    const db = createTestDb()
    await db.importPacks([SAMPLE_PACK])
    await db.incrementReaction('sc_2024_autumn_am2_q01', 'bad')
    await db.toggleBookmark('sc_2024_autumn_am2_q01')

    const reset = await db.resetPostCounts('sc_2024_autumn_am2_q01')
    expect(reset.goodCount).toBe(0)
    expect(reset.badCount).toBe(0)
    expect(reset.bookmarked).toBe(true)

    await db.deletePost('sc_2024_autumn_am2_q01')
    let snap = await db.getSnapshot()
    expect(snap.posts).toHaveLength(1)
    expect(snap.studyStates).toHaveLength(0)

    await db.toggleFollow('sc_2024_autumn_am2')
    await db.deleteAccount('sc_2024_autumn_am2')
    snap = await db.getSnapshot()
    expect(snap.accounts).toHaveLength(0)
    expect(snap.posts).toHaveLength(0)
    expect(snap.follows).toHaveLength(0)
  })

  it('exports full backup and restores in both merge and overwrite modes', async () => {
    const dbA = createTestDb()
    await dbA.importPacks([SAMPLE_PACK])
    await dbA.incrementReaction('sc_2024_autumn_am2_q01', 'bad')
    await dbA.toggleBookmark('sc_2024_autumn_am2_q01')
    await dbA.toggleFollow('sc_2024_autumn_am2')
    await dbA.setSetting('theme', 'dim')

    const backup = await dbA.exportFullBackup()

    // Merge into dbB which already has a different account
    const dbB = createTestDb()
    await dbB.importPacks([
      {
        schemaVersion: '1.0',
        account: {
          id: 'local_acc',
          name: 'ローカル',
          handle: '@local',
          bio: '',
          avatar: '📌',
        },
        posts: [
          {
            id: 'local_q1',
            text: 'ローカル問1',
            images: [],
            answer: '正解：ア',
            explanation: '',
            explanationImages: [],
            tags: [],
            sourceUrl: '',
          },
        ],
      },
    ])

    await dbB.restoreBackup(backup, 'merge')
    const mergedSnap = await dbB.getSnapshot()
    expect(mergedSnap.accounts.map((a) => a.id).sort()).toEqual([
      'local_acc',
      'sc_2024_autumn_am2',
    ])
    expect(
      mergedSnap.studyStates.find((s) => s.postId === 'sc_2024_autumn_am2_q01')
        ?.badCount,
    ).toBe(1)
    expect(
      mergedSnap.settings.find((s) => s.key === 'theme')?.value,
    ).toBe('dim')

    // Overwrite should remove local_acc completely
    await dbB.restoreBackup(backup, 'overwrite')
    const overwrittenSnap = await dbB.getSnapshot()
    expect(overwrittenSnap.accounts.map((a) => a.id)).toEqual([
      'sc_2024_autumn_am2',
    ])
    expect(overwrittenSnap.posts).toHaveLength(2)
  })

  it('auto-follows newly imported accounts when enabled without overriding unfollow on re-import', async () => {
    const db = createTestDb()
    await db.importPacks([SAMPLE_PACK], { autoFollowNewAccounts: true })
    let snap = await db.getSnapshot()
    expect(snap.follows.map((f) => f.accountId)).toEqual([
      'sc_2024_autumn_am2',
    ])

    // User explicitly unfollows the account
    const nowFollowing = await db.toggleFollow('sc_2024_autumn_am2')
    expect(nowFollowing).toBe(false)

    // Re-importing same account with autoFollowNewAccounts: true must NOT re-follow it
    await db.importPacks([SAMPLE_PACK], { autoFollowNewAccounts: true })
    snap = await db.getSnapshot()
    expect(snap.follows).toHaveLength(0)
  })
})
