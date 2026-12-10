import type { AccountPackV1 } from '../types/models'

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`
}

const TCP_HANDSHAKE_QUESTION_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320" width="640" height="320">
  <rect width="640" height="320" rx="16" fill="#0F172A"/>
  <text x="320" y="36" text-anchor="middle" fill="#F8FAFC" font-family="sans-serif" font-size="18" font-weight="700">TCP コネクション確立シーケンス（3ウェイハンドシェイク）</text>
  <rect x="64" y="58" width="140" height="44" rx="10" fill="#1D9BF0"/>
  <text x="134" y="85" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="16" font-weight="700">クライアント</text>
  <rect x="436" y="58" width="140" height="44" rx="10" fill="#0EA5E9"/>
  <text x="506" y="85" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="16" font-weight="700">サーバ</text>
  <line x1="134" y1="102" x2="134" y2="292" stroke="#475569" stroke-width="3" stroke-dasharray="6,6"/>
  <line x1="506" y1="102" x2="506" y2="292" stroke="#475569" stroke-width="3" stroke-dasharray="6,6"/>

  <!-- Step 1 -->
  <line x1="142" y1="135" x2="490" y2="155" stroke="#38BDF8" stroke-width="3"/>
  <polygon points="498,156 484,147 485,163" fill="#38BDF8"/>
  <rect x="255" y="118" width="130" height="28" rx="6" fill="#1E293B" stroke="#38BDF8" stroke-width="1.5"/>
  <text x="320" y="137" text-anchor="middle" fill="#E0F2FE" font-family="monospace" font-size="14" font-weight="700">① SYN</text>

  <!-- Step 2 -->
  <line x1="498" y1="190" x2="150" y2="210" stroke="#F59E0B" stroke-width="3"/>
  <polygon points="142,211 156,202 155,218" fill="#F59E0B"/>
  <rect x="240" y="174" width="160" height="28" rx="6" fill="#451A03" stroke="#F59E0B" stroke-width="2"/>
  <text x="320" y="193" text-anchor="middle" fill="#FDE68A" font-family="sans-serif" font-size="14" font-weight="700">② [ ？ ]</text>

  <!-- Step 3 -->
  <line x1="142" y1="248" x2="490" y2="268" stroke="#34D399" stroke-width="3"/>
  <polygon points="498,269 484,260 485,276" fill="#34D399"/>
  <rect x="255" y="232" width="130" height="28" rx="6" fill="#1E293B" stroke="#34D399" stroke-width="1.5"/>
  <text x="320" y="251" text-anchor="middle" fill="#D1FAE5" font-family="monospace" font-size="14" font-weight="700">③ ACK</text>
</svg>
`)

const TCP_HANDSHAKE_ANSWER_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 330" width="640" height="330">
  <rect width="640" height="330" rx="16" fill="#0F172A"/>
  <text x="320" y="34" text-anchor="middle" fill="#F8FAFC" font-family="sans-serif" font-size="17" font-weight="700">解説図：SYN → SYN + ACK → ACK で ESTABLISHED</text>
  <rect x="60" y="54" width="140" height="40" rx="10" fill="#1D9BF0"/>
  <text x="130" y="79" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="15" font-weight="700">クライアント</text>
  <rect x="440" y="54" width="140" height="40" rx="10" fill="#0EA5E9"/>
  <text x="510" y="79" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="15" font-weight="700">サーバ (LISTEN)</text>
  <line x1="130" y1="94" x2="130" y2="296" stroke="#475569" stroke-width="3" stroke-dasharray="6,6"/>
  <line x1="510" y1="94" x2="510" y2="296" stroke="#475569" stroke-width="3" stroke-dasharray="6,6"/>

  <line x1="138" y1="126" x2="494" y2="146" stroke="#38BDF8" stroke-width="3"/>
  <polygon points="502,147 488,138 489,154" fill="#38BDF8"/>
  <text x="320" y="128" text-anchor="middle" fill="#E0F2FE" font-family="monospace" font-size="13" font-weight="700">① SYN (seq=x)</text>

  <line x1="502" y1="184" x2="146" y2="204" stroke="#34D399" stroke-width="3.5"/>
  <polygon points="138,205 152,196 151,212" fill="#34D399"/>
  <rect x="215" y="166" width="210" height="28" rx="6" fill="#064E3B" stroke="#34D399" stroke-width="2"/>
  <text x="320" y="185" text-anchor="middle" fill="#A7F3D0" font-family="monospace" font-size="13" font-weight="700">② SYN + ACK (ack=x+1)</text>

  <line x1="138" y1="242" x2="494" y2="262" stroke="#38BDF8" stroke-width="3"/>
  <polygon points="502,263 488,254 489,270" fill="#38BDF8"/>
  <text x="320" y="244" text-anchor="middle" fill="#E0F2FE" font-family="monospace" font-size="13" font-weight="700">③ ACK (ack=y+1)</text>

  <rect x="210" y="282" width="220" height="32" rx="16" fill="#1E293B" stroke="#1D9BF0" stroke-width="1.5"/>
  <text x="320" y="303" text-anchor="middle" fill="#7DD3FC" font-family="monospace" font-size="13" font-weight="700">ESTABLISHED（通信開始）</text>
</svg>
`)

const DIGITAL_SIGNATURE_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" width="640" height="280">
  <rect width="640" height="280" rx="16" fill="#0F172A"/>
  <text x="320" y="34" text-anchor="middle" fill="#F8FAFC" font-family="sans-serif" font-size="17" font-weight="700">デジタル署名の生成と検証フロー</text>

  <!-- Sender -->
  <rect x="28" y="56" width="272" height="196" rx="12" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>
  <text x="164" y="82" text-anchor="middle" fill="#38BDF8" font-family="sans-serif" font-size="14" font-weight="700">送信者（署名生成）</text>
  <rect x="52" y="98" width="224" height="34" rx="8" fill="#0F172A" stroke="#475569"/>
  <text x="164" y="120" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-size="13">平文 → ハッシュ値（ダイジェスト）</text>
  <text x="164" y="152" text-anchor="middle" fill="#94A3B8" font-family="sans-serif" font-size="12">↓ 送信者の【秘密鍵】で署名</text>
  <rect x="52" y="164" width="224" height="36" rx="8" fill="#1D4ED8" stroke="#60A5FA"/>
  <text x="164" y="187" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="13" font-weight="700">デジタル署名を生成</text>
  <text x="164" y="232" text-anchor="middle" fill="#CBD5E1" font-family="sans-serif" font-size="12">平文＋署名を送信</text>

  <!-- Arrow -->
  <line x1="306" y1="154" x2="332" y2="154" stroke="#38BDF8" stroke-width="3"/>
  <polygon points="338,154 326,147 326,161" fill="#38BDF8"/>

  <!-- Receiver -->
  <rect x="342" y="56" width="270" height="196" rx="12" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>
  <text x="477" y="82" text-anchor="middle" fill="#34D399" font-family="sans-serif" font-size="14" font-weight="700">受信者（署名検証）</text>
  <rect x="364" y="98" width="226" height="34" rx="8" fill="#0F172A" stroke="#475569"/>
  <text x="477" y="120" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-size="13">送信者の【公開鍵】で署名を復号</text>
  <text x="477" y="152" text-anchor="middle" fill="#94A3B8" font-family="sans-serif" font-size="12">↓ 受信平文のハッシュ値と照合</text>
  <rect x="364" y="164" width="226" height="36" rx="8" fill="#065F46" stroke="#34D399"/>
  <text x="477" y="187" text-anchor="middle" fill="#ECFDF5" font-family="sans-serif" font-size="13" font-weight="700">一致 → 改ざんなし・本人確認OK</text>
  <text x="477" y="232" text-anchor="middle" fill="#CBD5E1" font-family="sans-serif" font-size="12">完全性・真正性・否認防止</text>
</svg>
`)

export const SAMPLE_ACCOUNT_IDS = [
  'sample_sec_basics',
  'sample_crypto_net',
] as const

export const DEFAULT_FOLLOWED_SAMPLE_IDS = ['sample_sec_basics'] as const

export const SAMPLE_ACCOUNT_PACKS: AccountPackV1[] = [
  {
    schemaVersion: '1.0',
    account: {
      id: 'sample_sec_basics',
      name: 'セキュリティ基礎ラボ（サンプル）',
      handle: '@sec_basics_sample',
      bio: '情報セキュリティの基本概念をテンポよく復習する100%オリジナル問題アカウント。データ管理タブからいつでも削除・再投入できます。',
      avatar: '🛡️',
    },
    posts: [
      {
        id: 'sample_sec_q01',
        text: '【サンプル問1】情報セキュリティの3要素（CIA）のうち、「認可された利用者が必要なときに情報やシステムへアクセスできる特性」を指すものはどれか。\n\nア：機密性（Confidentiality）\nイ：完全性（Integrity）\nウ：可用性（Availability）\nエ：真正性（Authenticity）',
        images: [],
        answer: '正解：ウ（可用性：Availability）',
        explanation:
          '可用性（Availability）は、権限を持つ利用者が要求したときに遅延や停止なく情報やサービスを利用できる性質を指します。機密性は「許可されていない者へ漏らさないこと」、完全性は「情報が改ざん・破壊されず正確であること」です。',
        explanationImages: [],
        tags: ['セキュリティ基礎', 'CIA'],
        sourceUrl: '',
      },
      {
        id: 'sample_sec_q02',
        text: '【サンプル問2】Webブラウザ上で攻撃者の用意したスクリプトを実行させ、Cookie情報の窃取や画面の改ざんを行う脆弱性（攻撃手法）はどれか。\n\nア：クロスサイトスクリプティング（XSS）\nイ：クロスサイトリクエストフォージェリ（CSRF）\nウ：SQLインジェクション\nエ：ディレクトリトラバーサル',
        images: [],
        answer: '正解：ア（クロスサイトスクリプティング：XSS）',
        explanation:
          'XSSは入力値のエスケープ不備などにより、被害者のブラウザ上で任意のスクリプトを実行させる攻撃です。対策としてHTMLエスケープ、CSP（Content Security Policy）の設定、CookieへのHttpOnly属性付与などが有効です。CSRFはログイン済みセッションを悪用して意図しないリクエストを送信させる攻撃です。',
        explanationImages: [],
        tags: ['Webセキュリティ', 'XSS'],
        sourceUrl: '',
      },
      {
        id: 'sample_sec_q03',
        text: '【サンプル問3】「社内ネットワークの内側であっても信頼せず、すべてのアクセス要求を都度検証する」というセキュリティモデルとして適切なものはどれか。\n\nア：境界型防御（ペリメータモデル）\nイ：ゼロトラストアーキテクチャ\nウ：エアギャップ方式\nエ：セキュリティ・バイ・オブスキュリティ',
        images: [],
        answer: '正解：イ（ゼロトラストアーキテクチャ）',
        explanation:
          'ゼロトラスト（Zero Trust）は「何も信頼しない、常に検証する（Never Trust, Always Verify）」を前提に、利用者・端末・通信経路ごとに最小権限で認証・認可を行う考え方です。クラウド利用やリモートワークの普及に伴い主流となっています。',
        explanationImages: [],
        tags: ['セキュリティ基礎', 'ゼロトラスト'],
        sourceUrl: '',
      },
      {
        id: 'sample_sec_q04',
        text: '【サンプル問4】CSRF（クロスサイトリクエストフォージェリ）の根本的な対策として最も適切なものはどれか。\n\nア：CookieにHttpOnly属性を付与する\nイ：推測困難な秘密のトークンをフォームに埋め込みサーバ側で照合する\nウ：SQL文の組み立てにプレースホルダを使用する\nエ：通信経路をTLS 1.3で暗号化する',
        images: [],
        answer: '正解：イ（推測困難なトークンを埋め込みサーバ側で照合する）',
        explanation:
          'CSRF対策の王道は、セッションに紐づく予測困難なランダムトークン（CSRFトークン）をリクエストに含め、サーバ側で検証することです。補助的にSameSite属性（Lax/Strict）の設定やOrigin/Refererヘッダの検証も有効です。HttpOnlyはXSSによるCookie読み取り対策、プレースホルダはSQLインジェクション対策です。',
        explanationImages: [],
        tags: ['Webセキュリティ', 'CSRF'],
        sourceUrl: '',
      },
    ],
  },
  {
    schemaVersion: '1.0',
    account: {
      id: 'sample_crypto_net',
      name: '暗号・ネットワーク基礎（サンプル）',
      handle: '@crypto_net_sample',
      bio: '暗号技術・認証プロトコル・TCP/IPの基礎を学ぶ100%オリジナル問題アカウント（図解拡大の動作テスト用SVG付き）。',
      avatar: '🔐',
    },
    posts: [
      {
        id: 'sample_net_q01',
        text: '【サンプル問1】図に示すTCPの3ウェイハンドシェイクにおいて、サーバがクライアントへ返すステップ②の制御フラグとして適切なものはどれか。（図をタップすると拡大できます）\n\nア：FIN + ACK\nイ：RST\nウ：SYN + ACK\nエ：PSH + URG',
        images: [TCP_HANDSHAKE_QUESTION_SVG],
        answer: '正解：ウ（SYN + ACK）',
        explanation:
          'TCPのコネクション確立では、①クライアント→サーバへSYN送信、②サーバ→クライアントへSYN+ACK返信、③クライアント→サーバへACK返信の3段階でESTABLISHED状態に移行します。②の段階でサーバがリソースを確保する性質を悪用した攻撃がSYNフラッド攻撃です。',
        explanationImages: [TCP_HANDSHAKE_ANSWER_SVG],
        tags: ['ネットワーク', 'TCP'],
        sourceUrl: '',
      },
      {
        id: 'sample_net_q02',
        text: '【サンプル問2】デジタル署名において、送信者が署名を「生成」するときと、受信者が署名を「検証」するときに用いる鍵の組み合わせとして適切なものはどれか。\n\nア：生成＝送信者の秘密鍵 ／ 検証＝送信者の公開鍵\nイ：生成＝受信者の公開鍵 ／ 検証＝受信者の秘密鍵\nウ：生成＝送信者の公開鍵 ／ 検証＝送信者の秘密鍵\nエ：生成＝共通鍵 ／ 検証＝受信者の公開鍵',
        images: [],
        answer: '正解：ア（生成＝送信者の秘密鍵 ／ 検証＝送信者の公開鍵）',
        explanation:
          'デジタル署名は、送信者だけが持つ「送信者の秘密鍵」でハッシュ値に署名し、誰でも入手できる「送信者の公開鍵」で検証することで、改ざん検知（完全性）と本人性確認（真正性・否認防止）を実現します。暗号化通信（受信者の公開鍵で暗号化・受信者の秘密鍵で復号）と逆の組み合わせになる点が頻出です。',
        explanationImages: [DIGITAL_SIGNATURE_SVG],
        tags: ['暗号', 'デジタル署名'],
        sourceUrl: '',
      },
      {
        id: 'sample_net_q03',
        text: '【サンプル問3】共通鍵暗号方式（AESなど）と比較したときの、公開鍵暗号方式（RSAやECDSAなど）の特徴として適切なものはどれか。\n\nア：暗号化と復号の処理速度が圧倒的に速い\nイ：通信相手が増えたときに必要な鍵の総数を少なく抑えられる\nウ：鍵配送問題を解決できない\nエ：同じ鍵で暗号化と復号の両方を行う',
        images: [],
        answer: '正解：イ（通信相手が増えたときに必要な鍵の総数を少なく抑えられる）',
        explanation:
          'n人が相互に暗号通信する場合、共通鍵暗号では n(n-1)/2 個の鍵が必要ですが、公開鍵暗号では各人の秘密鍵・公開鍵ペアの 2n 個で済みます。ただし公開鍵暗号は計算負荷が高いため、TLS等の実用プロトコルでは「鍵交換に公開鍵暗号、データ本体の暗号化に共通鍵暗号」を組み合わせるハイブリッド暗号方式が使われます。',
        explanationImages: [],
        tags: ['暗号', 'PKI'],
        sourceUrl: '',
      },
      {
        id: 'sample_net_q04',
        text: '【サンプル問4】送信ドメイン認証技術のうち、送信メールサーバのIPアドレスが送信元ドメインのDNSレコードに許可されているかを検証する仕組みはどれか。\n\nア：DKIM\nイ：SPF\nウ：S/MIME\nエ：STARTTLS',
        images: [],
        answer: '正解：イ（SPF：Sender Policy Framework）',
        explanation:
          'SPFは送信元ドメインのDNS（TXTレコード）に正当な送信メールサーバのIPアドレス範囲を公開し、受信側で送信元IPと照合する仕組みです。DKIMはメール本文・ヘッダへの電子署名による検証、DMARCはSPFとDKIMの検証結果に基づくポリシー（隔離・拒否・レポート）を定義する仕組みです。',
        explanationImages: [],
        tags: ['ネットワーク', 'メールセキュリティ'],
        sourceUrl: '',
      },
    ],
  },
]
