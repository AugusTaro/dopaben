import { describe, expect, it } from 'vitest'
import {
  exportAccountPack,
  extractJsonText,
  parseBackupJson,
  parseImportPacks,
} from './importer'
import type { Account, Post } from '../types/models'

const VALID_PACK_JSON = JSON.stringify({
  schemaVersion: '1.0',
  account: {
    id: 'sc_2024_autumn_am2',
    name: 'SC 令和6年秋 午前Ⅱ',
    handle: 'sc_r06_autumn_am2',
    bio: 'テスト用アカウント',
    avatar: '🛡️',
  },
  posts: [
    {
      id: 'sc_2024_autumn_am2_q01',
      text: '【問1】TCPとUDPの違いはどれか。',
      images: [],
      answer: '正解：ウ',
      explanation: 'TCPは再送制御と順序制御を行う。',
      explanationImages: [],
      tags: ['#ネットワーク', 'プロトコル', 'ネットワーク'],
      sourceUrl: 'https://example.com/q01',
    },
  ],
})

describe('extractJsonText', () => {
  it('strips ```json code fences and surrounding AI prose', () => {
    const aiOutput = `はい、以下に整形したJSONを出力します！\n\n\`\`\`json\n${VALID_PACK_JSON}\n\`\`\`\n\nアプリに貼り付けてお使いください。`
    const extracted = extractJsonText(aiOutput)
    expect(() => JSON.parse(extracted)).not.toThrow()
    expect(JSON.parse(extracted).account.id).toBe('sc_2024_autumn_am2')
  })

  it('extracts JSON from plain prose without code fences', () => {
    const prose = `結果はこちらです：\n${VALID_PACK_JSON}\n以上です。`
    const extracted = extractJsonText(prose)
    expect(JSON.parse(extracted).account.id).toBe('sc_2024_autumn_am2')
  })
})

describe('parseImportPacks', () => {
  it('accepts a single object and normalizes handle and tags', () => {
    const res = parseImportPacks(VALID_PACK_JSON)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data).toHaveLength(1)
      expect(res.data[0].account.handle).toBe('@sc_r06_autumn_am2')
      expect(res.data[0].posts[0].tags).toEqual(['ネットワーク', 'プロトコル'])
    }
  })

  it('accepts an array of multiple account packs', () => {
    const pack1 = JSON.parse(VALID_PACK_JSON)
    const pack2 = {
      schemaVersion: '1.0',
      account: {
        id: 'sc_2024_spring_am2',
        name: 'SC 令和6年春 午前Ⅱ',
        handle: '@sc_r06_spring_am2',
      },
      posts: [
        {
          id: 'sc_2024_spring_am2_q01',
          text: '【問1】TLSに関する記述。',
          answer: '正解：ア',
        },
      ],
    }
    const res = parseImportPacks(JSON.stringify([pack1, pack2]))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data).toHaveLength(2)
      expect(res.data[1].account.avatar).toBe('📘')
      expect(res.data[1].posts[0].tags).toEqual([])
    }
  })

  it('returns clear Japanese error messages for invalid input', () => {
    const emptyRes = parseImportPacks('   ')
    expect(emptyRes.ok).toBe(false)

    const badJson = parseImportPacks('{ broken json ')
    expect(badJson.ok).toBe(false)
    if (!badJson.ok) expect(badJson.error).toContain('JSONの解析に失敗')

    const missingPosts = parseImportPacks(
      JSON.stringify({
        account: { id: 'a', name: 'A', handle: '@a' },
        posts: [],
      }),
    )
    expect(missingPosts.ok).toBe(false)
    if (!missingPosts.ok) expect(missingPosts.error).toContain('1件以上の問題')

    const dupIds = parseImportPacks(
      JSON.stringify({
        account: { id: 'a', name: 'A', handle: '@a' },
        posts: [
          { id: 'q1', text: 't1', answer: 'a1' },
          { id: 'q1', text: 't2', answer: 'a2' },
        ],
      }),
    )
    expect(dupIds.ok).toBe(false)
    if (!dupIds.ok) expect(dupIds.error).toContain('重複')
  })

  it('guides user if backup JSON is pasted into problem importer', () => {
    const res = parseImportPacks(
      JSON.stringify({
        backupSchemaVersion: '1.0',
        accounts: [],
        posts: [],
      }),
    )
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toContain('フルバックアップ')
  })
})

describe('exportAccountPack & parseBackupJson', () => {
  it('round-trips single account export cleanly', () => {
    const account: Account = {
      id: 'acc_1',
      name: 'テスト',
      handle: '@test',
      bio: '説明',
      avatar: '⚡',
      createdAt: 100,
      updatedAt: 200,
    }
    const posts: Post[] = [
      {
        id: 'p2',
        accountId: 'acc_1',
        text: '問2',
        images: [],
        answer: '正解：イ',
        explanation: '解説2',
        explanationImages: [],
        tags: ['暗号'],
        sourceUrl: '',
        order: 1,
        createdAt: 101,
        updatedAt: 101,
      },
      {
        id: 'p1',
        accountId: 'acc_1',
        text: '問1',
        images: [],
        answer: '正解：ア',
        explanation: '解説1',
        explanationImages: [],
        tags: ['基礎'],
        sourceUrl: '',
        order: 0,
        createdAt: 100,
        updatedAt: 100,
      },
    ]

    const exported = exportAccountPack(account, posts)
    const parsed = parseImportPacks(exported)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.data[0].posts.map((p) => p.id)).toEqual(['p1', 'p2'])
    }
  })

  it('validates and parses backup JSON payloads', () => {
    const valid = parseBackupJson(
      JSON.stringify({
        backupSchemaVersion: '1.0',
        app: 'dopaben',
        exportedAt: '2026-01-01T00:00:00.000Z',
        accounts: [{ id: 'a1', name: 'A1', handle: '@a1' }],
        posts: [{ id: 'p1', accountId: 'a1', text: 'Q1', answer: 'A1' }],
        studyStates: [{ postId: 'p1', goodCount: 2, badCount: 1, bookmarked: true }],
        follows: [{ accountId: 'a1', followedAt: 123 }],
        settings: [{ key: 'theme', value: 'dim' }],
      }),
    )
    expect(valid.ok).toBe(true)
    if (valid.ok) {
      expect(valid.data.studyStates[0].bookmarked).toBe(true)
      expect(valid.data.settings[0]).toEqual({ key: 'theme', value: 'dim' })
    }

    const invalid = parseBackupJson(VALID_PACK_JSON)
    expect(invalid.ok).toBe(false)
  })
})
