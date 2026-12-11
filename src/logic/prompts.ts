export interface ScExamSession {
  id: string
  year: number
  season: 'spring' | 'autumn'
  eraCode: string
  label: string
  longLabel: string
}

export interface ScExamDivision {
  id: 'am2' | 'am1'
  label: string
  questionCount: number
  avatar: string
}

export const SC_EXAM_SESSIONS: readonly ScExamSession[] = [
  { id: '2025_autumn', year: 2025, season: 'autumn', eraCode: 'r07_autumn', label: '令和7年秋', longLabel: '令和7年秋期' },
  { id: '2025_spring', year: 2025, season: 'spring', eraCode: 'r07_spring', label: '令和7年春', longLabel: '令和7年春期' },
  { id: '2024_autumn', year: 2024, season: 'autumn', eraCode: 'r06_autumn', label: '令和6年秋', longLabel: '令和6年秋期' },
  { id: '2024_spring', year: 2024, season: 'spring', eraCode: 'r06_spring', label: '令和6年春', longLabel: '令和6年春期' },
  { id: '2023_autumn', year: 2023, season: 'autumn', eraCode: 'r05_autumn', label: '令和5年秋', longLabel: '令和5年秋期' },
  { id: '2023_spring', year: 2023, season: 'spring', eraCode: 'r05_spring', label: '令和5年春', longLabel: '令和5年春期' },
  { id: '2022_autumn', year: 2022, season: 'autumn', eraCode: 'r04_autumn', label: '令和4年秋', longLabel: '令和4年秋期' },
  { id: '2022_spring', year: 2022, season: 'spring', eraCode: 'r04_spring', label: '令和4年春', longLabel: '令和4年春期' },
  { id: '2021_autumn', year: 2021, season: 'autumn', eraCode: 'r03_autumn', label: '令和3年秋', longLabel: '令和3年秋期' },
  { id: '2021_spring', year: 2021, season: 'spring', eraCode: 'r03_spring', label: '令和3年春', longLabel: '令和3年春期' },
]

export const SC_EXAM_DIVISIONS: readonly ScExamDivision[] = [
  { id: 'am2', label: '午前Ⅱ', questionCount: 25, avatar: '🛡️' },
  { id: 'am1', label: '午前Ⅰ', questionCount: 30, avatar: '📘' },
]

export function getScAccountId(
  sessionId: string,
  divisionId: 'am2' | 'am1' = 'am2',
): string {
  return `sc_${sessionId}_${divisionId}`
}

export function buildScPrompt(sessionId: string, divisionId: 'am2' | 'am1'): string {
  const session =
    SC_EXAM_SESSIONS.find((s) => s.id === sessionId) ?? SC_EXAM_SESSIONS[0]
  const division =
    SC_EXAM_DIVISIONS.find((d) => d.id === divisionId) ?? SC_EXAM_DIVISIONS[0]

  const accountId = getScAccountId(session.id, division.id)
  const accountName = `SC ${session.label} ${division.label}`
  const handle = `@sc_${session.eraCode}_${division.id}`
  const bio = `情報処理安全確保支援士試験 ${session.longLabel} ${division.label}（全${division.questionCount}問）`

  return `あなたは情報処理安全確保支援士（SC）の学習データ整形アシスタントです。
以下に貼り付ける問題・解答・解説（または指定した試験回の過去問テキスト）を、個人学習アプリ「ドパ勉」用の JSON スキーマ v1.0 に変換して出力してください。

【対象試験回】
- 試験区分：情報処理安全確保支援士（SC） ${session.longLabel} ${division.label}
- 参考ソース例：https://www.sc-siken.com/sckakomon.php

【出力ルール】
1. 出力は有効な JSON のみ（説明文は不要。\`\`\`json ... \`\`\` で囲んで構いません）。
2. account フィールドは以下をそのまま使用してください：
   - id: "${accountId}"
   - name: "${accountName}"
   - handle: "${handle}"
   - bio: "${bio}"
   - avatar: "${division.avatar}"
3. posts 配列の各要素は以下を守ってください：
   - id は "${accountId}_q01", "${accountId}_q02" ... のように連番で一意にする（同じIDで再インポートすると学習履歴を保ったまま内容だけ更新できます）。
   - text は「【問1】問題文...\\n\\nア：...\\nイ：...\\nウ：...\\nエ：...」のように改行で見やすく整形する。
   - answer は「正解：ウ」のように簡潔に記述する。
   - explanation はスマホでテンポよく読めるよう2〜4文で要点を明確に解説する（誤答選択肢の補足も簡潔に入れる）。
   - tags は分野タグを1〜3個（例：["ネットワーク", "暗号", "Webセキュリティ", "法規", "認証"]、先頭に # は付けない）。
   - images / explanationImages は画像URLやSVGデータURIがある場合のみ配列に入れ、なければ []。
   - sourceUrl は出典URLがあれば記載し、なければ ""。

【JSONフォーマット例】
\`\`\`json
{
  "schemaVersion": "1.0",
  "account": {
    "id": "${accountId}",
    "name": "${accountName}",
    "handle": "${handle}",
    "bio": "${bio}",
    "avatar": "${division.avatar}"
  },
  "posts": [
    {
      "id": "${accountId}_q01",
      "text": "【問1】問題文をここに記述\\n\\nア：選択肢ア\\nイ：選択肢イ\\nウ：選択肢ウ\\nエ：選択肢エ",
      "images": [],
      "answer": "正解：ウ",
      "explanation": "正解となる理由とポイントを簡潔に記述します。",
      "explanationImages": [],
      "tags": ["ネットワーク", "認証"],
      "sourceUrl": ""
    }
  ]
}
\`\`\`

---
▼ ここに問題テキスト・PDF抜粋・メモなどを貼り付けて送信してください ▼
`
}

export function buildGenericPrompt(): string {
  return `以下の学習メモ・単語帳・問題集テキストを、タイムライン型学習アプリ「ドパ勉」用の JSON スキーマ v1.0 に整形してください。

【出力ルール】
1. 出力は有効な JSON のみ（1アカウントならオブジェクト {}、複数カテゴリに分ける場合は配列 [ {}, {} ]）。
2. account.id と各 post.id は半角英数字とアンダースコアで一意のIDを付けてください（再インポート時に学習履歴を維持するため）。
3. text はスマホでパッと読める長さ・改行に整えてください（4択問題でも一問一答でもOK）。
4. answer は「正解：〜」または簡潔な結論を記載し、explanation に理由・覚え方を2〜4文でまとめてください。
5. tags は1〜3個の短いキーワード配列（先頭の # は不要）。

【JSONスキーマ v1.0】
\`\`\`json
{
  "schemaVersion": "1.0",
  "account": {
    "id": "my_study_deck_01",
    "name": "学習カテゴリ名",
    "handle": "@my_study_deck_01",
    "bio": "この問題集の説明",
    "avatar": "⚡"
  },
  "posts": [
    {
      "id": "my_study_deck_01_q01",
      "text": "【問1】問題文...",
      "images": [],
      "answer": "正解：...",
      "explanation": "解説文...",
      "explanationImages": [],
      "tags": ["基礎", "暗記"],
      "sourceUrl": ""
    }
  ]
}
\`\`\`

---
▼ ここに問題にしたいノート・教材・URLメモなどを貼り付けて送信してください ▼
`
}

export const SCHEMA_V1_SAMPLE_JSON = `{
  "schemaVersion": "1.0",
  "account": {
    "id": "sc_2024_autumn_am2",
    "name": "SC 令和6年秋 午前Ⅱ",
    "handle": "@sc_r06_autumn_am2",
    "bio": "情報処理安全確保支援士試験 令和6年秋期 午前Ⅱ（全25問）",
    "avatar": "🛡️"
  },
  "posts": [
    {
      "id": "sc_2024_autumn_am2_q01",
      "text": "【問1】TCPとUDPの違いとして適切なものはどれか。\\n\\nア：TCPはコネクションレス型である\\nイ：UDPは再送制御を行う\\nウ：TCPは再送制御と順序制御を行う\\nエ：UDPは3ウェイハンドシェイクを行う",
      "images": [],
      "answer": "正解：ウ",
      "explanation": "TCPはコネクション型プロトコルであり、3ウェイハンドシェイクで接続を確立し、パケット欠落時の再送制御や順序制御を行います。",
      "explanationImages": [],
      "tags": ["ネットワーク", "プロトコル"],
      "sourceUrl": ""
    }
  ]
}`
