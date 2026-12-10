import type {
  Account,
  AccountPackV1,
  BackupPayloadV1,
  FollowRecord,
  Post,
  SettingRecord,
  StudyState,
} from '../types/models'

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

/**
 * Extracts raw JSON from text that may include markdown code fences (```json ... ```)
 * or conversational prose produced by ChatGPT / Gemini.
 */
export function extractJsonText(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  // 1. Check fenced code blocks first (```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:json|JSON)?\s*\n?([\s\S]*?)```/g
  const fencedCandidates: string[] = []
  let match: RegExpExecArray | null = fenceRegex.exec(trimmed)
  while (match !== null) {
    const inner = match[1].trim()
    if (inner) fencedCandidates.push(inner)
    match = fenceRegex.exec(trimmed)
  }

  for (const candidate of fencedCandidates) {
    try {
      JSON.parse(candidate)
      return candidate
    } catch {
      // keep looking
    }
  }

  // 2. Try parsing the trimmed input directly
  try {
    JSON.parse(trimmed)
    return trimmed
  } catch {
    // fall through to balanced JSON extraction
  }

  // 3. Scan for the first balanced {...} or [...] block in surrounding prose
  const firstObj = trimmed.indexOf('{')
  const firstArr = trimmed.indexOf('[')
  const starts: number[] = []
  if (firstObj !== -1) starts.push(firstObj)
  if (firstArr !== -1) starts.push(firstArr)
  starts.sort((a, b) => a - b)

  for (const start of starts) {
    const openChar = trimmed[start]
    const closeChar = openChar === '{' ? '}' : ']'
    let depth = 0
    let inString = false
    let escaped = false

    for (let i = start; i < trimmed.length; i++) {
      const ch = trimmed[i]
      if (inString) {
        if (escaped) {
          escaped = false
        } else if (ch === '\\') {
          escaped = true
        } else if (ch === '"') {
          inString = false
        }
        continue
      }

      if (ch === '"') {
        inString = true
      } else if (ch === openChar) {
        depth += 1
      } else if (ch === closeChar) {
        depth -= 1
        if (depth === 0) {
          const slice = trimmed.slice(start, i + 1)
          try {
            JSON.parse(slice)
            return slice
          } catch {
            break
          }
        }
      }
    }
  }

  // Fallback to first fenced candidate or original trimmed string so JSON.parse reports a useful error
  return fencedCandidates[0] ?? trimmed
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function asOptionalString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const result: string[] = []
  for (const item of value) {
    if (typeof item === 'string') {
      const trimmed = item.trim()
      if (trimmed) result.push(trimmed)
    }
  }
  return result
}

function normalizeHandle(handle: string): string {
  const cleaned = handle.trim().replace(/\s+/g, '_')
  return cleaned.startsWith('@') ? cleaned : `@${cleaned}`
}

function normalizeTag(tag: string): string {
  return tag.trim().replace(/^#+/, '')
}

function validateAccountPack(
  rawPack: unknown,
  packIndex: number,
  totalPacks: number,
): ParseResult<AccountPackV1> {
  const prefix = totalPacks > 1 ? `${packIndex + 1}件目のアカウントデータ: ` : ''

  if (!isRecord(rawPack)) {
    return {
      ok: false,
      error: `${prefix}オブジェクト形式（{ "account": ..., "posts": [...] }）である必要があります。`,
    }
  }

  if (
    rawPack.schemaVersion !== undefined &&
    rawPack.schemaVersion !== '1.0'
  ) {
    return {
      ok: false,
      error: `${prefix}未対応の schemaVersion（"${String(rawPack.schemaVersion)}"）です。"1.0" を指定してください。`,
    }
  }

  if (!isRecord(rawPack.account)) {
    return {
      ok: false,
      error: `${prefix}"account" オブジェクトが見つかりません。`,
    }
  }

  const acc = rawPack.account
  const accountId = asNonEmptyString(acc.id)
  if (!accountId) {
    return {
      ok: false,
      error: `${prefix}"account.id" が未入力または空です。`,
    }
  }

  const accountName = asNonEmptyString(acc.name)
  if (!accountName) {
    return {
      ok: false,
      error: `${prefix}"account.name" が未入力または空です。`,
    }
  }

  const rawHandle = asNonEmptyString(acc.handle) ?? `@${accountId}`
  const handle = normalizeHandle(rawHandle)
  const bio = asOptionalString(acc.bio, '')
  const avatar = asOptionalString(acc.avatar, '📘')

  if (!Array.isArray(rawPack.posts) || rawPack.posts.length === 0) {
    return {
      ok: false,
      error: `${prefix}"posts" は1件以上の問題を含む配列である必要があります。`,
    }
  }

  const normalizedPosts: AccountPackV1['posts'] = []
  const seenPostIds = new Set<string>()

  for (let i = 0; i < rawPack.posts.length; i++) {
    const rawPost = rawPack.posts[i]
    const postLabel = `${prefix}${i + 1}問目`
    if (!isRecord(rawPost)) {
      return {
        ok: false,
        error: `${postLabel}がオブジェクトではありません。`,
      }
    }

    const postId = asNonEmptyString(rawPost.id)
    if (!postId) {
      return {
        ok: false,
        error: `${postLabel}の "id" が未入力または空です。`,
      }
    }

    if (seenPostIds.has(postId)) {
      return {
        ok: false,
        error: `${postLabel}の "id"（${postId}）が同一データ内で重複しています。`,
      }
    }
    seenPostIds.add(postId)

    const text = asNonEmptyString(rawPost.text)
    if (!text) {
      return {
        ok: false,
        error: `${postLabel}（${postId}）の "text"（問題文）が空です。`,
      }
    }

    const answer = asNonEmptyString(rawPost.answer)
    if (!answer) {
      return {
        ok: false,
        error: `${postLabel}（${postId}）の "answer"（正解）が空です。`,
      }
    }

    const explanation = asOptionalString(rawPost.explanation, '')
    const images = asStringArray(rawPost.images)
    const explanationImages = asStringArray(rawPost.explanationImages)
    const tags = Array.from(
      new Set(
        asStringArray(rawPost.tags)
          .map(normalizeTag)
          .filter((tag) => tag.length > 0),
      ),
    )
    const sourceUrl = asOptionalString(rawPost.sourceUrl, '')

    normalizedPosts.push({
      id: postId,
      text,
      images,
      answer,
      explanation,
      explanationImages,
      tags,
      sourceUrl,
    })
  }

  return {
    ok: true,
    data: {
      schemaVersion: '1.0',
      account: {
        id: accountId,
        name: accountName,
        handle,
        bio,
        avatar,
      },
      posts: normalizedPosts,
    },
  }
}

export function parseImportPacks(raw: string): ParseResult<AccountPackV1[]> {
  if (!raw.trim()) {
    return {
      ok: false,
      error: 'JSONテキストが空です。問題データJSONを貼り付けるかファイルを選択してください。',
    }
  }

  const extracted = extractJsonText(raw)
  let parsed: unknown
  try {
    parsed = JSON.parse(extracted)
  } catch (err) {
    const detail = err instanceof Error ? err.message : '構文エラー'
    return {
      ok: false,
      error: `JSONの解析に失敗しました。括弧やカンマ、引用符を確認してください。（${detail}）`,
    }
  }

  if (isRecord(parsed) && parsed.backupSchemaVersion !== undefined) {
    return {
      ok: false,
      error:
        'これはフルバックアップ用JSONです。「フルバックアップ・復元」セクションの復元機能から読み込んでください。',
    }
  }

  const list = Array.isArray(parsed) ? parsed : [parsed]
  if (list.length === 0) {
    return {
      ok: false,
      error: '配列が空です。1件以上のアカウントデータを含めてください。',
    }
  }

  const packs: AccountPackV1[] = []
  for (let i = 0; i < list.length; i++) {
    const res = validateAccountPack(list[i], i, list.length)
    if (!res.ok) return res
    packs.push(res.data)
  }

  return { ok: true, data: packs }
}

export function exportAccountPack(account: Account, posts: readonly Post[]): string {
  const sortedPosts = [...posts].sort((a, b) => a.order - b.order)
  const payload: AccountPackV1 = {
    schemaVersion: '1.0',
    account: {
      id: account.id,
      name: account.name,
      handle: account.handle,
      bio: account.bio,
      avatar: account.avatar,
    },
    posts: sortedPosts.map((post) => ({
      id: post.id,
      text: post.text,
      images: [...post.images],
      answer: post.answer,
      explanation: post.explanation,
      explanationImages: [...post.explanationImages],
      tags: [...post.tags],
      sourceUrl: post.sourceUrl,
    })),
  }
  return JSON.stringify(payload, null, 2)
}

export function parseBackupJson(raw: string): ParseResult<BackupPayloadV1> {
  if (!raw.trim()) {
    return {
      ok: false,
      error: 'バックアップJSONが空です。',
    }
  }

  const extracted = extractJsonText(raw)
  let parsed: unknown
  try {
    parsed = JSON.parse(extracted)
  } catch (err) {
    const detail = err instanceof Error ? err.message : '構文エラー'
    return {
      ok: false,
      error: `バックアップJSONの解析に失敗しました。（${detail}）`,
    }
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      error: 'バックアップJSONはオブジェクト形式である必要があります。',
    }
  }

  if (parsed.backupSchemaVersion !== '1.0') {
    return {
      ok: false,
      error:
        'フルバックアップ形式のJSONではありません（backupSchemaVersion: "1.0" が必要です）。通常の教材JSONは「問題インポート」から取り込んでください。',
    }
  }

  if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.posts)) {
    return {
      ok: false,
      error: 'バックアップデータに accounts / posts 配列が含まれていません。',
    }
  }

  const now = Date.now()
  const accounts: Account[] = []
  for (const item of parsed.accounts) {
    if (!isRecord(item)) continue
    const id = asNonEmptyString(item.id)
    const name = asNonEmptyString(item.name)
    if (!id || !name) continue
    accounts.push({
      id,
      name,
      handle: normalizeHandle(asNonEmptyString(item.handle) ?? `@${id}`),
      bio: asOptionalString(item.bio, ''),
      avatar: asOptionalString(item.avatar, '📘'),
      isSample: Boolean(item.isSample),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
    })
  }

  const posts: Post[] = []
  for (let i = 0; i < parsed.posts.length; i++) {
    const item = parsed.posts[i]
    if (!isRecord(item)) continue
    const id = asNonEmptyString(item.id)
    const accountId = asNonEmptyString(item.accountId)
    const text = asNonEmptyString(item.text)
    const answer = asNonEmptyString(item.answer)
    if (!id || !accountId || !text || !answer) continue
    posts.push({
      id,
      accountId,
      text,
      images: asStringArray(item.images),
      answer,
      explanation: asOptionalString(item.explanation, ''),
      explanationImages: asStringArray(item.explanationImages),
      tags: asStringArray(item.tags).map(normalizeTag).filter(Boolean),
      sourceUrl: asOptionalString(item.sourceUrl, ''),
      order: typeof item.order === 'number' ? item.order : i,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
    })
  }

  const studyStates: StudyState[] = []
  if (Array.isArray(parsed.studyStates)) {
    for (const item of parsed.studyStates) {
      if (!isRecord(item)) continue
      const postId = asNonEmptyString(item.postId)
      if (!postId) continue
      studyStates.push({
        postId,
        goodCount:
          typeof item.goodCount === 'number' && item.goodCount >= 0
            ? Math.floor(item.goodCount)
            : 0,
        badCount:
          typeof item.badCount === 'number' && item.badCount >= 0
            ? Math.floor(item.badCount)
            : 0,
        bookmarked: Boolean(item.bookmarked),
        bookmarkedAt:
          typeof item.bookmarkedAt === 'number' ? item.bookmarkedAt : null,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
      })
    }
  }

  const follows: FollowRecord[] = []
  if (Array.isArray(parsed.follows)) {
    for (const item of parsed.follows) {
      if (!isRecord(item)) continue
      const accountId = asNonEmptyString(item.accountId)
      if (!accountId) continue
      follows.push({
        accountId,
        followedAt:
          typeof item.followedAt === 'number' ? item.followedAt : now,
      })
    }
  }

  const settings: SettingRecord[] = []
  if (Array.isArray(parsed.settings)) {
    for (const item of parsed.settings) {
      if (!isRecord(item)) continue
      const key = asNonEmptyString(item.key)
      if (!key) continue
      const val = item.value
      if (
        typeof val === 'string' ||
        typeof val === 'boolean' ||
        typeof val === 'number'
      ) {
        settings.push({ key, value: val })
      }
    }
  }

  return {
    ok: true,
    data: {
      backupSchemaVersion: '1.0',
      app: 'dopaben',
      exportedAt:
        typeof parsed.exportedAt === 'string'
          ? parsed.exportedAt
          : new Date().toISOString(),
      accounts,
      posts,
      studyStates,
      follows,
      settings,
    },
  }
}
