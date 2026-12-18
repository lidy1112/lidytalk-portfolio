export type LandingLang =
  | 'en'
  | 'ko'
  | 'id'
  | 'ja'
  | 'zh'
  | 'vi'
  | 'th'
  | 'es'
  | 'pt'
  | 'fr'
  | 'de'
  | 'ar'
  | 'hi'
  | 'fil'
  | 'it'
  | 'ru'
  | 'tr'
  | 'nl'
  | 'pl'
  | 'uk'
  | 'ms'
  | 'sv'
  | 'da'
  | 'no'
  | 'fi'
  | 'cs'
  | 'ro'
  | 'hu'
  | 'el'
  | 'he'
  | 'fa'
  | 'ur'
  | 'bn'
  | 'ta'
  | 'hr'
  | 'sk';

export interface LandingCopy {
  lang: LandingLang;
  nativeLabel: string;
  ogLocale: string;
  dir?: 'ltr' | 'rtl';
  seoTitle: string;
  seoDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  shareButton: string;
  shareCopied: string;
  demoHeading: string;
  videoDemoLabel: string;
  videoDemoCaption: string;
  callBarLabel: string;
  featuresTitle: string;
  features: Array<{ icon: string; title: string; body: string }>;
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
  downloadTitle: string;
  getItOn: string;
  inviteTitle: string;
  inviteSubtitle: string;
  inviteWithUser: string;
  inviteSteps: string[];
  privacyKoLabel: string;
  privacyEnLabel: string;
  deleteAccountLabel: string;
  inviteLinkLabel: string;
}

export const LANDING_LANGS: Array<{ code: LandingLang; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'ko', label: '한국어' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'ja', label: '日本語' },
  { code: 'zh', label: '中文' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'th', label: 'ภาษาไทย' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'ar', label: 'العربية' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'fil', label: 'Filipino' },
  { code: 'it', label: "Italiano" },
  { code: 'ru', label: "Русский" },
  { code: 'tr', label: "Türkçe" },
  { code: 'nl', label: "Nederlands" },
  { code: 'pl', label: "Polski" },
  { code: 'uk', label: "Українська" },
  { code: 'ms', label: "Bahasa Melayu" },
  { code: 'sv', label: "Svenska" },
  { code: 'da', label: "Dansk" },
  { code: 'no', label: "Norsk" },
  { code: 'fi', label: "Suomi" },
  { code: 'cs', label: "Čeština" },
  { code: 'ro', label: "Română" },
  { code: 'hu', label: "Magyar" },
  { code: 'el', label: "Ελληνικά" },
  { code: 'he', label: "עברית" },
  { code: 'fa', label: "فارسی" },
  { code: 'ur', label: "اردو" },
  { code: 'bn', label: "বাংলা" },
  { code: 'ta', label: "தமிழ்" },
  { code: 'hr', label: "Hrvatski" },
  { code: 'sk', label: "Slovenčina" },
];

export const COPY: Record<LandingLang, LandingCopy> = {
  "en": {
    "lang": "en",
    "nativeLabel": "English",
    "ogLocale": "en_US",
    "seoTitle": "LidyTalk - Multilingual Chat Translation, Voice & Video Calling App",
    "seoDescription": "Chat and call across language barriers. LidyTalk offers one-tap translation in 36 languages (plus Pro auto-translate), HD voice and video calls with call playback, and multi-device sync on iOS and Android.",
    "badge": "iOS · Android · 36 Languages",
    "heroTitle": "Chat & Call Across Any Language",
    "heroSubtitle": "Type or speak in your native language—translate messages in chat with one tap (or automatically with Pro) and connect with HD voice & video calls.",
    "shareButton": "Copy Invite Link",
    "shareCopied": "Invite link copied! Send it to a friend.",
    "demoHeading": "Chat Translation Preview",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) App Sync",
    "videoDemoCaption": "Watch translated chat & HD video call demo",
    "callBarLabel": "🎙️ HD Voice & Video Call · Recording & Playback",
    "featuresTitle": "Why LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Language Chat Translation",
        "body": "One-tap translation for text and voice messages in 36 languages including Korean, English, Indonesian, Japanese, Chinese, Vietnamese, and Spanish—plus auto-translate with Pro."
      },
      {
        "icon": "📞",
        "title": "HD Voice & Video Calls",
        "body": "Low-latency one-on-one and group voice/video calls powered by adaptive WebRTC streaming."
      },
      {
        "icon": "🎙️",
        "title": "Call Recording & Playback",
        "body": "Review important voice and video call recordings directly in chat with built-in player controls and downloads."
      },
      {
        "icon": "🔎",
        "title": "Connect by @UserID or Contacts",
        "body": "Find international friends effortlessly by @UserID or sync phone contacts with one tap."
      },
      {
        "icon": "📱",
        "title": "Phone & Tablet Sync",
        "body": "Stay logged in on both smartphone and tablet simultaneously with instant push notifications."
      },
      {
        "icon": "🛡️",
        "title": "Privacy & Safety First",
        "body": "Block, report, GDPR consent controls, and full in-app account & data management built in."
      }
    ],
    "faqTitle": "Frequently Asked Questions",
    "faqs": [
      {
        "q": "How do I start using LidyTalk?",
        "a": "Download LidyTalk on iPhone, iPad, or Android to use one-tap translated messaging, voice calls, and video calls, with optional Pro plans for automatic translation."
      },
      {
        "q": "Which languages does LidyTalk support?",
        "a": "LidyTalk supports 36 languages including English, Korean, Indonesian, Japanese, Chinese, Vietnamese, Thai, Spanish, Portuguese, French, German, Arabic, Hindi, Filipino, Italian, Russian, Turkish, Dutch, Polish, Ukrainian, and more."
      },
      {
        "q": "How do I chat with a friend in another country?",
        "a": "Share your LidyTalk invite link or @UserID. Once both of you install LidyTalk, you can translate messages into each person’s preferred language with one tap (or automatically with Pro)."
      }
    ],
    "downloadTitle": "Start Talking Without Borders",
    "getItOn": "Download on",
    "inviteTitle": "You Are Invited to LidyTalk",
    "inviteSubtitle": "Download LidyTalk and chat in your own language with one-tap translation (plus Pro auto-translate) and HD voice/video calls.",
    "inviteWithUser": "Invited by @{user}",
    "inviteSteps": [
      "Install LidyTalk from the App Store or Google Play.",
      "Sign up in seconds and search @{user} in Add Friend.",
      "Start chatting with one-tap translation and HD voice & video calls in your language."
    ],
    "privacyKoLabel": "Privacy Policy (KR)",
    "privacyEnLabel": "Privacy Policy (EN)",
    "deleteAccountLabel": "Delete Account",
    "inviteLinkLabel": "Invite"
  },
  "ko": {
    "lang": "ko",
    "nativeLabel": "한국어",
    "ogLocale": "ko_KR",
    "seoTitle": "리디톡 (LidyTalk) - 36개국어 번역 채팅·음성·영상 통화 메신저",
    "seoDescription": "언어 장벽 없이 대화하세요. 리디톡은 36개국어 원탭 채팅 번역(Pro 자동 번역 지원), 고화질 음성·영상 통화 및 통화 녹음 재생, 폰·태블릿 동시 로그인을 지원하는 AI 번역 메신저입니다.",
    "badge": "iOS · Android · 36개국어 지원",
    "heroTitle": "언어가 달라도 자연스럽게 통하는 메신저",
    "heroSubtitle": "내가 편한 언어로 채팅하면 상대방이 원탭으로 바로 번역할 수 있고, Pro에서는 자동 번역도 지원합니다. 고화질 음성·영상 통화와 통화 녹음 재생까지 한 번에 이용하세요.",
    "shareButton": "초대 링크 복사",
    "shareCopied": "초대 링크가 복사되었습니다! 친구에게 보내보세요.",
    "demoHeading": "다국어 번역 대화 미리보기",
    "videoDemoLabel": "iPhone (한국어) ↔ Android (English) 화면 동기화",
    "videoDemoCaption": "양 기기 번역 채팅 · 영상통화 실제 구동 영상",
    "callBarLabel": "🎙️ HD 음성 · 영상 통화 · 통화 녹음 재생",
    "featuresTitle": "주요 기능",
    "features": [
      {
        "icon": "🌐",
        "title": "36개국어 채팅·음성 메시지 번역",
        "body": "한국어·영어·인도네시아어·일본어·중국어·베트남어 등 36개국어 텍스트·음성 메시지를 원탭으로 번역하며, Pro는 자동 번역도 지원합니다."
      },
      {
        "icon": "📞",
        "title": "고화질 음성·영상 통화",
        "body": "어디서나 선명하고 끊김 적은 1:1 및 그룹 음성·영상 통화를 지원합니다."
      },
      {
        "icon": "🎙️",
        "title": "통화 녹음 및 다시듣기",
        "body": "저장된 음성·영상 통화 기록을 탐색 바와 다운로드 기능으로 채팅방에서 편하게 다시 확인하세요."
      },
      {
        "icon": "🔎",
        "title": "아이디(@ID)·연락처 친구 추가",
        "body": "전화번호가 없어도 @아이디 검색으로 해외 친구와 간편하게 연결됩니다."
      },
      {
        "icon": "📱",
        "title": "스마트폰·태블릿 동시 지원",
        "body": "스마트폰과 태블릿에서 동시에 로그인해 실시간 푸시 알림을 놓치지 않고 받으세요."
      },
      {
        "icon": "🛡️",
        "title": "안전한 차단·신고·개인정보 관리",
        "body": "사용자 차단 및 신고, GDPR 개인정보 동의 관리, 앱 내 간편 계정 삭제를 제공합니다."
      }
    ],
    "faqTitle": "자주 묻는 질문",
    "faqs": [
      {
        "q": "리디톡은 어떻게 이용할 수 있나요?",
        "a": "iOS와 Android에서 앱을 다운로드해 36개 언어 원탭 번역 채팅과 음성·영상 통화를 바로 이용할 수 있으며, 자동 번역 등을 제공하는 Pro 구독도 선택할 수 있습니다."
      },
      {
        "q": "어떤 언어의 번역을 지원하나요?",
        "a": "한국어, 영어, 인도네시아어, 일본어, 중국어, 베트남어, 태국어, 스페인어, 포르투갈어, 프랑스어, 독일어, 아랍어, 힌디어, 필리핀어 등 36개 언어를 지원합니다."
      },
      {
        "q": "외국인 친구와 어떻게 바로 대화하나요?",
        "a": "초대 링크를 공유하거나 앱에서 @아이디를 검색해 친구 추가하면, 주고받은 메시지를 각자의 언어로 원탭(Pro는 자동) 번역하며 대화할 수 있습니다."
      }
    ],
    "downloadTitle": "지금 바로 시작하세요",
    "getItOn": "다운로드",
    "inviteTitle": "리디톡 초대장이 도착했습니다",
    "inviteSubtitle": "앱을 설치하고 내 언어로 편하게 대화해 보세요. 36개 언어 원탭 번역 채팅(Pro 자동 번역 지원)과 HD 음성·영상 통화를 지원합니다.",
    "inviteWithUser": "@{user}님의 초대",
    "inviteSteps": [
      "아래 버튼에서 Google Play 또는 App Store로 리디톡을 설치하세요.",
      "간편 가입 후 친구 추가에서 @{user} 아이디를 검색하세요.",
      "각자 편한 언어로 원탭 채팅 번역과 HD 음성·영상 통화를 시작하세요."
    ],
    "privacyKoLabel": "개인정보처리방침 (한국어)",
    "privacyEnLabel": "개인정보처리방침 (English)",
    "deleteAccountLabel": "계정 삭제 안내",
    "inviteLinkLabel": "친구 초대"
  },
  "id": {
    "lang": "id",
    "nativeLabel": "Bahasa Indonesia",
    "ogLocale": "id_ID",
    "seoTitle": "LidyTalk - Terjemahan Chat Multibahasa, Aplikasi Panggilan Suara & Video",
    "seoDescription": "Obrolan dan panggilan lintas hambatan bahasa secara gratis. LidyTalk menawarkan terjemahan satu ketukan dalam 36 bahasa (plus terjemahan otomatis Pro), panggilan suara dan video HD dengan pemutaran panggilan, dan sinkronisasi perangkat multi pada iOS dan Android.",
    "badge": "iOS · Android · 36 Bahasa",
    "heroTitle": "Chat & Telepon Lintas Bahasa Tanpa Ribet",
    "heroSubtitle": "Ketik atau bicaralah dalam bahasa ibu Anda—terjemahkan pesan dalam obrolan dengan satu ketukan (atau secara otomatis dengan Pro) dan terhubung dengan panggilan suara & video HD.",
    "shareButton": "Salin Link Undangan",
    "shareCopied": "Link undangan disalin! Bagikan ke teman Anda.",
    "demoHeading": "Pratinjau Terjemahan Chat",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sinkronisasi Aplikasi",
    "videoDemoCaption": "Tonton demo terjemahan chat & video HD panggilan",
    "callBarLabel": "🎙️ Panggilan Suara & Video HD · Perekaman & Pemutaran",
    "featuresTitle": "Fitur Utama",
    "features": [
      {
        "icon": "🌐",
        "title": "Terjemahan Chat 36 Bahasa",
        "body": "Terjemahan satu ketukan untuk pesan teks dan suara dalam 36 bahasa termasuk Korea, Inggris, Indonesia, Jepang, Cina, Vietnam, dan Spanyol—plus terjemahan otomatis dengan Pro."
      },
      {
        "icon": "📞",
        "title": "Panggilan Suara & Video HD",
        "body": "Nikmati panggilan suara dan video jernih dengan latensi rendah kapan saja."
      },
      {
        "icon": "🎙️",
        "title": "Perekaman & Pemutaran Panggilan",
        "body": "Tinjau rekaman panggilan suara dan video penting langsung di obrolan dengan kontrol pemutar bawaan dan unduhan."
      },
      {
        "icon": "🔎",
        "title": "Tambah Teman via @UserID",
        "body": "Terhubung dengan teman internasional dengan mudah menggunakan @UserID atau kontak telepon."
      },
      {
        "icon": "📱",
        "title": "Sinkronisasi Ponsel & Tablet",
        "body": "Tetap aktif di ponsel dan tablet sekaligus dengan notifikasi push real-time."
      },
      {
        "icon": "🛡️",
        "title": "Privasi & Keamanan Terjaga",
        "body": "Dilengkapi fitur blokir, laporan pengguna, persetujuan GDPR, dan kontrol akun penuh."
      }
    ],
    "faqTitle": "Pertanyaan Umum",
    "faqs": [
      {
        "q": "Apakah LidyTalk gratis digunakan?",
        "a": "Ya. LidyTalk gratis untuk diunduh dan digunakan di iPhone, iPad, dan Android untuk terjemahan pesan satu ketukan, panggilan suara, dan panggilan video."
      },
      {
        "q": "Bahasa apa saja yang didukung?",
        "a": "LidyTalk mendukung 36 bahasa termasuk Indonesia, Korea, Inggris, Jepang, Mandarin, Vietnam, Thailand, Spanyol, Prancis, Jerman, Italia, Rusia, Turki, Belanda, dan 26 bahasa lainnya."
      },
      {
        "q": "Bagaimana cara mengajak teman mengobrol?",
        "a": "Bagikan tautan undangan LidyTalk atau @UserID. Setelah Anda berdua menginstal LidyTalk, Anda dapat menerjemahkan pesan ke bahasa yang disukai masing-masing orang dengan satu ketukan (atau secara otomatis dengan Pro)."
      }
    ],
    "downloadTitle": "Unduh LidyTalk Sekarang",
    "getItOn": "Dapatkan di",
    "inviteTitle": "Anda Diundang ke LidyTalk",
    "inviteSubtitle": "Unduh LidyTalk secara gratis dan obrolah dalam bahasa Anda dengan terjemahan satu ketukan (plus terjemahan otomatis Pro) dan panggilan suara/video HD.",
    "inviteWithUser": "Diundang oleh @{user}",
    "inviteSteps": [
      "Unduh LidyTalk dari Google Play atau App Store.",
      "Daftar akun baru lalu cari @{user} di menu Tambah Teman.",
      "Mulai obrolan dengan terjemahan satu ketukan dan panggilan suara & video HD dalam bahasa Anda."
    ],
    "privacyKoLabel": "Kebijakan Privasi (KR)",
    "privacyEnLabel": "Kebijakan Privasi (EN)",
    "deleteAccountLabel": "Hapus Akun",
    "inviteLinkLabel": "Undang Teman"
  },
  "ja": {
    "lang": "ja",
    "nativeLabel": "日本語",
    "ogLocale": "ja_JP",
    "seoTitle": "LidyTalk - 多言語チャット翻訳、ボイス＆ビデオ通話アプリ",
    "seoDescription": "言語の壁を越えてチャットと通話。LidyTalkは、1タップで翻訳（またはProで自動翻訳）のチャット、HDボイス＆ビデオ通話、およびiOSとAndroidでマルチデバイス同期を提供します。",
    "badge": "iOS · Android · 36言語対応",
    "heroTitle": "言葉が違っても、すぐ通じるチャット＆通話",
    "heroSubtitle": "ネイティブ言語でタイプまたは話す—チャットでのメッセージを1タップで翻訳（またはProで自動翻訳）し、HDボイス＆ビデオ通話でつながりましょう。",
    "shareButton": "招待リンクをコピー",
    "shareCopied": "招待リンクをコピーしました！",
    "demoHeading": "チャット翻訳プレビュー",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) アプリ同期",
    "videoDemoCaption": "翻訳されたチャットとHDビデオ通話のデモを視聴",
    "callBarLabel": "🎙️ HDボイス＆ビデオ通話 · 録音＆再生",
    "featuresTitle": "主な機能",
    "features": [
      {
        "icon": "🌐",
        "title": "36言語チャット翻訳",
        "body": "韓国語、英語、インドネシア語、日本語、中国語、ベトナム語、スペイン語など、36言語のテキストおよびボイスメッセージの1タップ翻訳、Proによる自動翻訳を提供します。"
      },
      {
        "icon": "📞",
        "title": "HD音声・ビデオ通話",
        "body": "低遅延でクリアな1対1およびグループ通話に対応しています。"
      },
      {
        "icon": "🎙️",
        "title": "通話録音＆再生",
        "body": "チャット内の組み込みプレイヤーコントロールとダウンロードを使用して、重要なボイスおよびビデオ通話の録音をレビューします。"
      },
      {
        "icon": "🔎",
        "title": "@ユーザーIDで簡単検索",
        "body": "電話番号を交換しなくても@ID検索で海外の友だちとすぐにつながれます。"
      },
      {
        "icon": "📱",
        "title": "スマホ・タブレット同時利用",
        "body": "スマートフォンとタブレットで同時ログインでき、プッシュ通知もリアルタイムで届きます。"
      },
      {
        "icon": "🛡️",
        "title": "安心のプライバシー保護",
        "body": "ブロック・通報機能、GDPR同意管理、アプリ内でのアカウント削除に対応しています。"
      }
    ],
    "faqTitle": "よくある質問",
    "faqs": [
      {
        "q": "LidyTalkは無料で使えますか？",
        "a": "はい。LidyTalkは、1タップで翻訳されたメッセージング、ボイス通話、ビデオ通話のために、iPhone、iPad、Androidでダウンロードおよび使用するのに無料です。"
      },
      {
        "q": "どの言語に対応していますか？",
        "a": "日本語、韓国語、英語、インドネシア語、中国語、ベトナム語、タイ語、スペイン語など36言語に対応しています。"
      },
      {
        "q": "海外の友だちとどうやって会話を始めますか？",
        "a": "LidyTalkの招待リンクまたは@UserIDを共有します。両方がLidyTalkをインストールしたら、1タップで（またはProで自動翻訳して）それぞれの好みの言語にメッセージを翻訳できます。"
      }
    ],
    "downloadTitle": "今すぐダウンロード",
    "getItOn": "ダウンロード",
    "inviteTitle": "LidyTalkへの招待",
    "inviteSubtitle": "LidyTalkを無料でダウンロードして、1タップ翻訳（Pro自動翻訳付き）とHDボイス/ビデオ通話で自分の言語でチャットを始めましょう。",
    "inviteWithUser": "@{user} さんからの招待",
    "inviteSteps": [
      "App Store または Google Play からLidyTalkをインストールします。",
      "無料登録後、「友だち追加」から @{user} を検索してください。",
      "1タップ翻訳とHDボイス＆ビデオ通話で自分の言語でチャットを開始します。"
    ],
    "privacyKoLabel": "プライバシーポリシー (KR)",
    "privacyEnLabel": "プライバシーポリシー (EN)",
    "deleteAccountLabel": "アカウント削除",
    "inviteLinkLabel": "招待"
  },
  "zh": {
    "lang": "zh",
    "nativeLabel": "中文",
    "ogLocale": "zh_CN",
    "seoTitle": "LidyTalk - 多语言聊天翻译、语音和视频通话应用",
    "seoDescription": "跨越语言障碍进行聊天和通话，免费。LidyTalk 提供一键翻译（以及 Pro 自动翻译）在 36 种语言中的支持，高清语音和视频通话，以及 iOS 和 Android 上的多设备同步。",
    "badge": "iOS · Android · 支持36种语言",
    "heroTitle": "跨语言聊天与通话，自然无障碍",
    "heroSubtitle": "使用您母语输入或说出—通过一键翻译（或自动翻译 Pro）在聊天中翻译消息，并与高清语音和视频通话连接。",
    "shareButton": "复制邀请链接",
    "shareCopied": "邀请链接已复制！快发送给好友吧。",
    "demoHeading": "聊天翻译预览",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) 应用同步",
    "videoDemoCaption": "观看翻译后的聊天和高清视频通话演示",
    "callBarLabel": "🎙️ 高清语音和视频通话 · 录音和回放",
    "featuresTitle": "核心功能",
    "features": [
      {
        "icon": "🌐",
        "title": "36 种语言聊天翻译",
        "body": "支持 36 种语言（包括韩语、英语、印尼语、日语、中文、越南语和西班牙语）的文本和语音消息的一键翻译，包括自动翻译（通过 Pro）。"
      },
      {
        "icon": "📞",
        "title": "高清语音与视频通话",
        "body": "随时随地享受低延迟、清晰流畅的一对一及群组音视频通话。"
      },
      {
        "icon": "🎙️",
        "title": "录音和回放",
        "body": "使用内置播放控件和下载功能，直接在聊天中查看重要的语音和视频通话录音。"
      },
      {
        "icon": "🔎",
        "title": "@用户名或通讯录加好友",
        "body": "无需交换手机号，通过搜索 @用户名 或同步通讯录即可轻松添加国际好友。"
      },
      {
        "icon": "📱",
        "title": "手机与平板同步登录",
        "body": "支持在手机和平板上同时登录，实时接收推送通知不错过任何消息。"
      },
      {
        "icon": "🛡️",
        "title": "隐私与安全保护",
        "body": "内置屏蔽、举报、GDPR隐私同意设置及应用内账号数据管理功能。"
      }
    ],
    "faqTitle": "常见问题",
    "faqs": [
      {
        "q": "LidyTalk 是免费的吗？",
        "a": "是的。LidyTalk 可以免费下载并在 iPhone、iPad 和 Android 设备上使用，用于一键翻译消息、语音通话和视频通话。"
      },
      {
        "q": "支持哪些语言？",
        "a": "支持中文、英语、韩语、印尼语、日语、越南语、泰语、西班牙语、葡萄牙语、法语、德语、阿拉伯语、印地语、菲律宾语及意大利语、俄语、土耳其语等共36种语言。"
      },
      {
        "q": "如何与外国朋友开始聊天？",
        "a": "分享您的 LidyTalk 邀请链接或 @UserID。一旦您和对方都安装了 LidyTalk，您就可以使用一键翻译（或自动翻译 Pro）将消息翻译成各自的首选语言。"
      }
    ],
    "downloadTitle": "立即下载体验",
    "getItOn": "下载于",
    "inviteTitle": "邀请您加入 LidyTalk",
    "inviteSubtitle": "免费下载 LidyTalk，并使用一键翻译（以及 Pro 自动翻译）和高清语音/视频通话在您自己的语言中聊天。",
    "inviteWithUser": "来自 @{user} 的邀请",
    "inviteSteps": [
      "从 App Store 或 Google Play 安装 LidyTalk。",
      "快速注册后，在“添加好友”中搜索 @{user}。",
      "开始使用一键翻译和高清语音和视频通话在您的语言中聊天。"
    ],
    "privacyKoLabel": "隐私政策 (KR)",
    "privacyEnLabel": "隐私政策 (EN)",
    "deleteAccountLabel": "删除账号",
    "inviteLinkLabel": "邀请好友"
  },
  "vi": {
    "lang": "vi",
    "nativeLabel": "Tiếng Việt",
    "ogLocale": "vi_VN",
    "seoTitle": "LidyTalk - Dịch Tin Nhắn Đa Ngôn Ngữ, Ứng Dụng Gọi Giọng & Video",
    "seoDescription": "Chat và gọi điện qua các rào cản ngôn ngữ miễn phí. LidyTalk cung cấp dịch tin nhắn một chạm (cùng với dịch tự động Pro), gọi giọng và video HD với khả năng phát lại cuộc gọi, và đồng bộ đa thiết bị trên iOS và Android.",
    "badge": "iOS · Android · 36 Ngôn ngữ",
    "heroTitle": "Nhắn Tin & Gọi Điện Xuyên Ngôn Ngữ Dễ Dàng",
    "heroSubtitle": "Gõ hoặc nói bằng ngôn ngữ bản địa của bạn—dịch tin nhắn trong trò chuyện chỉ với một chạm (hoặc tự động với Pro) và kết nối với cuộc gọi giọng và video HD.",
    "shareButton": "Sao chép liên kết mời",
    "shareCopied": "Đã sao chép liên kết mời! Hãy gửi cho bạn bè.",
    "demoHeading": "Trình Hiển Thị Dịch Tin Nhắn",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Đồng Bộ Ứng Dụng",
    "videoDemoCaption": "Xem bản demo dịch tin nhắn và cuộc gọi video HD",
    "callBarLabel": "🎙️ Gọi Giọng & Video HD · Ghi & Phát lại",
    "featuresTitle": "Tại Sao Chọn LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Dịch Tin Nhắn 36 Ngôn Ngữ",
        "body": "Dịch một chạm cho tin nhắn văn bản và tin nhắn giọng nói trong 36 ngôn ngữ bao gồm tiếng Hàn, tiếng Anh, tiếng Indonesia, tiếng Nhật, tiếng Trung, tiếng Việt, và tiếng Tây Ban Nha—cùng với dịch tự động với Pro."
      },
      {
        "icon": "📞",
        "title": "Gọi Thoại & Video HD",
        "body": "Cuộc gọi 1:1 và nhóm rõ nét, độ trễ thấp mọi lúc mọi nơi."
      },
      {
        "icon": "🎙️",
        "title": "Ghi & Phát lại Cuộc Gọi",
        "body": "Xem lại các bản ghi cuộc gọi giọng và video quan trọng trực tiếp trong trò chuyện với các điều khiển trình phát và tải xuống tích hợp."
      },
      {
        "icon": "🔎",
        "title": "Kết Bạn Qua @UserID hoặc Danh Bạ",
        "body": "Tìm bạn bè quốc tế dễ dàng bằng @UserID hoặc đồng bộ danh bạ chỉ với một chạm."
      },
      {
        "icon": "📱",
        "title": "Đồng Bộ Điện Thoại & Máy Tính Bảng",
        "body": "Đăng nhập cùng lúc trên điện thoại và máy tính bảng với thông báo đẩy tức thì."
      },
      {
        "icon": "🛡️",
        "title": "Bảo Mật & Quyền Riêng Tư",
        "body": "Hỗ trợ chặn, báo cáo, quản lý đồng ý GDPR và xóa tài khoản ngay trong ứng dụng."
      }
    ],
    "faqTitle": "Câu Hỏi Thường Gặp",
    "faqs": [
      {
        "q": "LidyTalk có miễn phí không?",
        "a": "Có. LidyTalk có thể tải xuống và sử dụng miễn phí trên iPhone, iPad và Android cho dịch tin nhắn một chạm, cuộc gọi giọng và cuộc gọi video."
      },
      {
        "q": "LidyTalk hỗ trợ những ngôn ngữ nào?",
        "a": "Hỗ trợ 36 ngôn ngữ gồm Tiếng Việt, Anh, Hàn, Indonesia, Nhật, Trung, Thái, Tây Ban Nha, Bồ Đào Nha, Pháp, Đức, Ả Rập, Hindi, Filipino và 22 ngôn ngữ khác."
      },
      {
        "q": "Làm thế nào để trò chuyện với bạn nước ngoài?",
        "a": "Chia sẻ liên kết mời LidyTalk hoặc @UserID. Khi cả hai đều cài đặt LidyTalk, bạn có thể dịch tin nhắn sang ngôn ngữ được ưu tiên của mỗi người chỉ với một chạm (hoặc tự động với Pro)."
      }
    ],
    "downloadTitle": "Tải LidyTalk Ngay",
    "getItOn": "Tải trên",
    "inviteTitle": "Bạn Được Mời Tham Gia LidyTalk",
    "inviteSubtitle": "Tải xuống LidyTalk miễn phí và trò chuyện bằng ngôn ngữ của bạn với dịch một chạm (cùng với dịch tự động Pro) và cuộc gọi giọng/video HD.",
    "inviteWithUser": "Lời mời từ @{user}",
    "inviteSteps": [
      "Cài đặt LidyTalk từ App Store hoặc Google Play.",
      "Đăng ký nhanh và tìm @{user} trong mục Thêm Bạn.",
      "Bắt đầu trò chuyện với dịch một chạm và cuộc gọi giọng và video HD bằng ngôn ngữ của bạn."
    ],
    "privacyKoLabel": "Chính sách quyền riêng tư (KR)",
    "privacyEnLabel": "Chính sách quyền riêng tư (EN)",
    "deleteAccountLabel": "Xóa tài khoản",
    "inviteLinkLabel": "Mời bạn bè"
  },
  "th": {
    "lang": "th",
    "nativeLabel": "ภาษาไทย",
    "ogLocale": "th_TH",
    "seoTitle": "LidyTalk - การสนทนาหลายภาษา แปลข้อความ และการโทรเสียงและวิดีโอ",
    "seoDescription": "แชทและโทรข้ามอุปสรรคทางภาษาได้ฟรี LidyTalk มีการแปลข้อความแบบหนึ่งครั้ง (พร้อมการแปลอัตโนมัติแบบ Pro) เสียงและวิดีโอคุณภาพ HD พร้อมการบันทึกและเล่นการโทรบน iOS และ Android",
    "badge": "iOS · Android · รองรับ 36 ภาษา",
    "heroTitle": "แชทและโทรข้ามภาษาได้อย่างเป็นธรรมชาติ",
    "heroSubtitle": "พิมพ์หรือพูดในภาษาแม่ของคุณ—แปลข้อความในแชทด้วยหนึ่งครั้ง (หรือโดยอัตโนมัติด้วย Pro) และเชื่อมต่อกับการโทรเสียงและวิดีโอคุณภาพ HD",
    "shareButton": "คัดลอกลิงก์คำเชิญ",
    "shareCopied": "คัดลอกลิงก์คำเชิญแล้ว ส่งให้เพื่อนได้เลย!",
    "demoHeading": "ตัวอย่างการแปลข้อความ",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) การซิงค์แอป",
    "videoDemoCaption": "ชมการสาธิตการแชทที่แปลและวิดีโอคุณภาพ HD",
    "callBarLabel": "🎙️ การโทรเสียงและวิดีโอคุณภาพ HD · การบันทึกและเล่น",
    "featuresTitle": "ทำไมต้อง LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "การแปลข้อความภาษา 36 ภาษา",
        "body": "การแปลแบบหนึ่งครั้งสำหรับข้อความและเสียงใน 36 ภาษา รวมถึงเกาหลี อังกฤษ อินโดนีเซีย ญี่ปุ่น จีน เวียดนาม และสเปน—พร้อมการแปลอัตโนมัติด้วย Pro"
      },
      {
        "icon": "📞",
        "title": "โทรเสียงและวิดีโอระดับ HD",
        "body": "โทร 1:1 และโทรกลุ่มคมชัด ดีเลย์ต่ำ ได้ทุกที่ทุกเวลา"
      },
      {
        "icon": "🎙️",
        "title": "การบันทึกและเล่นการโทร",
        "body": "ทบทวนการบันทึกเสียงและวิดีโอการโทรที่สำคัญโดยตรงในแชทด้วยการควบคุมผู้เล่นในตัวและการดาวน์โหลด"
      },
      {
        "icon": "🔎",
        "title": "เพิ่มเพื่อนด้วย @UserID หรือรายชื่อ",
        "body": "เชื่อมต่อเพื่อนต่างชาติง่าย ๆ ด้วย @UserID หรือซิงค์รายชื่อโทรศัพท์ในแตะเดียว"
      },
      {
        "icon": "📱",
        "title": "ซิงค์มือถือและแท็บเล็ต",
        "body": "ล็อกอินพร้อมกันทั้งสมาร์ทโฟนและแท็บเล็ต พร้อมแจ้งเตือนแบบเรียลไทม์"
      },
      {
        "icon": "🛡️",
        "title": "ความเป็นส่วนตัวและความปลอดภัย",
        "body": "มีระบบบล็อก รายงานผู้ใช้ จัดการความยินยอม GDPR และลบบัญชีในแอป"
      }
    ],
    "faqTitle": "คำถามที่พบบ่อย",
    "faqs": [
      {
        "q": "LidyTalk ใช้งานฟรีหรือไม่?",
        "a": "ใช่ LidyTalk สามารถดาวน์โหลดและใช้งานได้ฟรีบน iPhone, iPad และ Android สำหรับการแชทที่แปลแบบหนึ่งครั้ง การโทรด้วยเสียง และการโทรด้วยวิดีโอ"
      },
      {
        "q": "รองรับภาษาอะไรบ้าง?",
        "a": "รองรับ 36 ภาษา ได้แก่ ไทย อังกฤษ เกาหลี อินโดนีเซีย ญี่ปุ่น จีน เวียดนาม สเปน โปรตุเกส ฝรั่งเศส เยอรมัน อาหรับ ฮินดี ฟิลิปปินส์ และอีก 22 ภาษา"
      },
      {
        "q": "เริ่มคุยกับเพื่อนต่างชาติอย่างไร?",
        "a": "แชร์ลิงก์เชิญ LidyTalk หรือ @UserID ของคุณ เมื่อทั้งสองฝ่ายติดตั้ง LidyTalk คุณสามารถแปลข้อความเป็นภาษาที่ต้องการของแต่ละคนด้วยหนึ่งครั้ง (หรือโดยอัตโนมัติด้วย Pro)"
      }
    ],
    "downloadTitle": "เริ่มคุยไร้พรมแดนวันนี้",
    "getItOn": "ดาวน์โหลดได้บน",
    "inviteTitle": "คุณได้รับคำเชิญเข้าร่วม LidyTalk",
    "inviteSubtitle": "ดาวน์โหลด LidyTalk ฟรีและแชทในภาษาของคุณด้วยการแปลแบบหนึ่งครั้ง (พร้อมการแปลอัตโนมัติแบบ Pro) และการโทรเสียง/วิดีโอคุณภาพ HD",
    "inviteWithUser": "คำเชิญจาก @{user}",
    "inviteSteps": [
      "ติดตั้ง LidyTalk จาก App Store หรือ Google Play",
      "สมัครใช้งานในไม่กี่วินาที แล้วค้นหา @{user} ในเมนูเพิ่มเพื่อน",
      "เริ่มแชทด้วยการแปลแบบหนึ่งครั้งและโทรเสียงและวิดีโอคุณภาพ HD ในภาษาของคุณ"
    ],
    "privacyKoLabel": "นโยบายความเป็นส่วนตัว (KR)",
    "privacyEnLabel": "นโยบายความเป็นส่วนตัว (EN)",
    "deleteAccountLabel": "ลบบัญชี",
    "inviteLinkLabel": "เชิญเพื่อน"
  },
  "es": {
    "lang": "es",
    "nativeLabel": "Español",
    "ogLocale": "es_ES",
    "seoTitle": "LidyTalk - Traducción de Chat Multilingüe, Aplicación de Llamadas de Voz y Video",
    "seoDescription": "Chat y llama a través de barreras lingüísticas de forma gratuita. LidyTalk ofrece traducción de un toque en 36 idiomas (más traducción automática Pro), voz y video de alta definición con reproducción de llamadas y sincronización en varios dispositivos en iOS y Android.",
    "badge": "iOS · Android · 36 Idiomas",
    "heroTitle": "Chatea y Llama en Cualquier Idioma",
    "heroSubtitle": "Escribe o habla en tu idioma nativo—traduce los mensajes en el chat con un toque (o automáticamente con Pro) y conecta con llamadas de voz y video de alta definición.",
    "shareButton": "Copiar Enlace de Invitación",
    "shareCopied": "¡Enlace copiado! Compártelo con un amigo.",
    "demoHeading": "Vista Previa de Traducción de Chat",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sincronización de la Aplicación",
    "videoDemoCaption": "Mira la demostración de traducción de chat y llamada de video de alta definición",
    "callBarLabel": "🎙️ Llamada de Voz y Video de Alta Definición · Grabación y Reproducción",
    "featuresTitle": "¿Por qué LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Traducción de Chat en 36 Idiomas",
        "body": "Traducción de un toque para mensajes de texto y de voz en 36 idiomas, incluidos coreano, inglés, indonesio, japonés, chino, vietnamita, y español—más traducción automática con Pro."
      },
      {
        "icon": "📞",
        "title": "Llamadas de Voz y Video HD",
        "body": "Llamadas 1 a 1 y grupales claras y de baja latencia en cualquier momento."
      },
      {
        "icon": "🎙️",
        "title": "Grabación y Reproducción de Llamadas",
        "body": "Revisa las grabaciones de llamadas de voz y video importantes directamente en el chat con controles de reproductor integrados y descargas."
      },
      {
        "icon": "🔎",
        "title": "Conecta por @UserID o Contactos",
        "body": "Encuentra amigos internacionales fácilmente por @UserID o sincroniza tus contactos con un toque."
      },
      {
        "icon": "📱",
        "title": "Sincronización Móvil y Tablet",
        "body": "Mantén tu sesión abierta en teléfono y tablet a la vez con notificaciones al instante."
      },
      {
        "icon": "🛡️",
        "title": "Privacidad y Seguridad Primero",
        "body": "Incluye bloqueo, denuncia, control de consentimiento GDPR y eliminación de cuenta en la app."
      }
    ],
    "faqTitle": "Preguntas Frecuentes",
    "faqs": [
      {
        "q": "¿Es gratis usar LidyTalk?",
        "a": "Sí. LidyTalk es gratuito para descargar y usar en iPhone, iPad y Android para traducción de un toque de mensajes, llamadas de voz y llamadas de video."
      },
      {
        "q": "¿Qué idiomas admite LidyTalk?",
        "a": "Admite 36 idiomas: español, inglés, coreano, indonesio, japonés, chino, vietnamita, tailandés, portugués, francés, alemán, árabe, hindi, filipino y 22 idiomas más."
      },
      {
        "q": "¿Cómo chateo con un amigo de otro país?",
        "a": "Comparte tu enlace de invitación de LidyTalk o @UserID. Una vez que ambos tengan LidyTalk instalado, puedes traducir los mensajes a cada persona en su idioma preferido con un toque (o automáticamente con Pro)."
      }
    ],
    "downloadTitle": "Empieza a Hablar Sin Fronteras",
    "getItOn": "Descárgalo en",
    "inviteTitle": "Te Han Invitado a LidyTalk",
    "inviteSubtitle": "Descarga LidyTalk gratis y chatea en tu propio idioma con traducción de un toque (más traducción automática Pro) y llamadas de voz/video de alta definición.",
    "inviteWithUser": "Invitado por @{user}",
    "inviteSteps": [
      "Instala LidyTalk desde App Store o Google Play.",
      "Regístrate en segundos y busca @{user} en Añadir amigo.",
      "Comienza a chatear con traducción de un toque y llamadas de voz y video de alta definición en tu idioma."
    ],
    "privacyKoLabel": "Política de Privacidad (KR)",
    "privacyEnLabel": "Política de Privacidad (EN)",
    "deleteAccountLabel": "Eliminar Cuenta",
    "inviteLinkLabel": "Invitar"
  },
  "pt": {
    "lang": "pt",
    "nativeLabel": "Português",
    "ogLocale": "pt_BR",
    "seoTitle": "LidyTalk - Tradução de Chat Multilíngue, Aplicativo de Chamadas de Voz e Vídeo",
    "seoDescription": "Converse e faça chamadas através de barreiras linguísticas gratuitamente. O LidyTalk oferece tradução com um toque em 36 idiomas (mais tradução automática Pro), chamadas de voz e vídeo em HD com reprodução de chamadas e sincronização multi-dispositivo em iOS e Android.",
    "badge": "iOS · Android · 36 Idiomas",
    "heroTitle": "Converse e Ligue em Qualquer Idioma",
    "heroSubtitle": "Digite ou fale no seu idioma nativo—traduza mensagens em chat com um toque (ou automaticamente com Pro) e conecte-se com chamadas de voz e vídeo em HD.",
    "shareButton": "Copiar Link de Convite",
    "shareCopied": "Link copiado! Envie para um amigo.",
    "demoHeading": "Prévia de Tradução de Chat",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sincronização do Aplicativo",
    "videoDemoCaption": "Assista à demonstração da tradução de chat e chamada de vídeo em HD",
    "callBarLabel": "🎙️ Chamada de Voz e Vídeo em HD · Gravação e Reprodução",
    "featuresTitle": "Por Que o LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Tradução de Chat em 36 Idiomas",
        "body": "Tradução com um toque para mensagens de texto e voz em 36 idiomas, incluindo coreano, inglês, indonésio, japonês, chinês, vietnamita e espanhol—mais tradução automática com Pro."
      },
      {
        "icon": "📞",
        "title": "Chamadas de Voz e Vídeo HD",
        "body": "Chamadas individuais e em grupo com áudio e vídeo nítidos e baixa latência."
      },
      {
        "icon": "🎙️",
        "title": "Gravação e Reprodução de Chamadas",
        "body": "Revise gravações importantes de chamadas de voz e vídeo diretamente no chat com controles de reprodução embutidos e downloads."
      },
      {
        "icon": "🔎",
        "title": "Conecte por @UserID ou Contatos",
        "body": "Encontre amigos internacionais facilmente por @UserID ou sincronize seus contatos com um toque."
      },
      {
        "icon": "📱",
        "title": "Sincronização Celular e Tablet",
        "body": "Fique conectado no smartphone e no tablet ao mesmo tempo com notificações instantâneas."
      },
      {
        "icon": "🛡️",
        "title": "Privacidade e Segurança",
        "body": "Bloqueio, denúncia, controle GDPR e gerenciamento completo de conta no aplicativo."
      }
    ],
    "faqTitle": "Perguntas Frequentes",
    "faqs": [
      {
        "q": "O LidyTalk é gratuito?",
        "a": "Sim. O LidyTalk é gratuito para baixar e usar no iPhone, iPad e Android para tradução com um toque de mensagens, chamadas de voz e chamadas de vídeo."
      },
      {
        "q": "Quais idiomas o LidyTalk suporta?",
        "a": "Suporta 36 idiomas: português, inglês, coreano, indonésio, japonês, chinês, vietnamita, tailandês, espanhol, francês, alemão, árabe, hindi, filipino e mais 22 idiomas."
      },
      {
        "q": "Como converso com um amigo de outro país?",
        "a": "Compartilhe seu link de convite LidyTalk ou @UserID. Depois que ambos instalarem o LidyTalk, você pode traduzir mensagens para o idioma preferido de cada pessoa com um toque (ou automaticamente com Pro)."
      }
    ],
    "downloadTitle": "Comece a Conversar Sem Fronteiras",
    "getItOn": "Baixar na",
    "inviteTitle": "Você Foi Convidado para o LidyTalk",
    "inviteSubtitle": "Baixe o LidyTalk gratuitamente e converse em seu próprio idioma com tradução com um toque (mais tradução automática Pro) e chamadas de voz/vídeo em HD.",
    "inviteWithUser": "Convidado por @{user}",
    "inviteSteps": [
      "Instale o LidyTalk na App Store ou Google Play.",
      "Crie sua conta em segundos e busque @{user} em Adicionar amigo.",
      "Comece a conversar com tradução com um toque e chamadas de voz e vídeo em HD no seu idioma."
    ],
    "privacyKoLabel": "Política de Privacidade (KR)",
    "privacyEnLabel": "Política de Privacidade (EN)",
    "deleteAccountLabel": "Excluir Conta",
    "inviteLinkLabel": "Convidar"
  },
  "fr": {
    "lang": "fr",
    "nativeLabel": "Français",
    "ogLocale": "fr_FR",
    "seoTitle": "LidyTalk - Traduction de Chat Multilingue, Application de Voix et de Vidéo",
    "seoDescription": "Chattez et appelez au-delà des barrières linguistiques gratuitement. LidyTalk offre une traduction d'un simple clic dans 36 langues (plus une traduction automatique Pro), des appels vocaux et vidéo en HD avec lecture des appels, et synchronisation multi-appareils sur iOS et Android.",
    "badge": "iOS · Android · 36 Langues",
    "heroTitle": "Discutez et Appelez dans Toutes les Langues",
    "heroSubtitle": "Tapez ou parlez dans votre langue maternelle—traduisez les messages dans le chat avec un simple clic (ou automatiquement avec Pro) et connectez-vous à des appels vocaux et vidéo en HD.",
    "shareButton": "Copier le Lien d’Invitation",
    "shareCopied": "Lien copié ! Envoyez-le à un ami.",
    "demoHeading": "Prévisualisation de la Traduction de Chat",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Synchronisation de l'Application",
    "videoDemoCaption": "Regardez la démo de traduction de chat et d'appel vidéo en HD",
    "callBarLabel": "🎙️ Appel Vocal et Vidéo en HD · Enregistrement et Lecture",
    "featuresTitle": "Pourquoi LidyTalk ?",
    "features": [
      {
        "icon": "🌐",
        "title": "Traduction de Chat dans 36 Langues",
        "body": "Traduction d'un simple clic pour les messages texte et vocaux dans 36 langues, y compris le coréen, l'anglais, l'indonesien, le japonais, le chinois, le vietnamien et l'espagnol—plus une traduction automatique avec Pro."
      },
      {
        "icon": "📞",
        "title": "Appels Audio & Vidéo HD",
        "body": "Appels individuels et de groupe clairs à faible latence partout et à tout moment."
      },
      {
        "icon": "🎙️",
        "title": "Enregistrement et Lecture des Appels",
        "body": "Revuez les enregistrements d'appels vocaux et vidéo importants directement dans le chat avec les commandes de lecteur intégrées et téléchargements."
      },
      {
        "icon": "🔎",
        "title": "Connexion par @UserID ou Contacts",
        "body": "Trouvez facilement des amis internationaux grâce à @UserID ou synchronisez vos contacts."
      },
      {
        "icon": "📱",
        "title": "Synchronisation Mobile & Tablette",
        "body": "Restez connecté simultanément sur smartphone et tablette avec notifications en temps réel."
      },
      {
        "icon": "🛡️",
        "title": "Confidentialité & Sécurité",
        "body": "Blocage, signalement, gestion du consentement RGPD et suppression de compte intégrée."
      }
    ],
    "faqTitle": "Questions Fréquentes",
    "faqs": [
      {
        "q": "LidyTalk est-il gratuit ?",
        "a": "Oui. LidyTalk est gratuit à télécharger et à utiliser sur iPhone, iPad et Android pour une traduction d'un simple clic des messages, des appels vocaux et des appels vidéo."
      },
      {
        "q": "Quelles langues sont prises en charge ?",
        "a": "LidyTalk prend en charge 36 langues : français, anglais, coréen, indonésien, japonais, chinois, vietnamien, thaï, espagnol, portugais, allemand, arabe, hindi, filipino et 22 autres langues."
      },
      {
        "q": "Comment discuter avec un ami à l’étranger ?",
        "a": "Partagez votre lien d'invitation LidyTalk ou @UserID. Une fois que vous avez tous les deux installé LidyTalk, vous pouvez traduire les messages dans la langue préférée de chaque personne avec un simple clic (ou automatiquement avec Pro)."
      }
    ],
    "downloadTitle": "Parlez Sans Frontières Dès Maintenant",
    "getItOn": "Télécharger sur",
    "inviteTitle": "Vous Êtes Invité sur LidyTalk",
    "inviteSubtitle": "Téléchargez LidyTalk gratuitement et chattez dans votre propre langue avec une traduction d'un simple clic (plus une traduction automatique Pro) et des appels vocaux/vidéo en HD.",
    "inviteWithUser": "Invité par @{user}",
    "inviteSteps": [
      "Installez LidyTalk depuis l’App Store ou Google Play.",
      "Inscrivez-vous en quelques secondes et recherchez @{user}.",
      "Commencez à chatter avec une traduction d'un simple clic et des appels vocaux et vidéo en HD dans votre langue."
    ],
    "privacyKoLabel": "Politique de Confidentialité (KR)",
    "privacyEnLabel": "Politique de Confidentialité (EN)",
    "deleteAccountLabel": "Supprimer le Compte",
    "inviteLinkLabel": "Inviter"
  },
  "de": {
    "lang": "de",
    "nativeLabel": "Deutsch",
    "ogLocale": "de_DE",
    "seoTitle": "LidyTalk – Mehrsprachige Chat-Übersetzung, Sprach- und Videoanruf-App",
    "seoDescription": "Chatten und telefonieren Sie über Sprachbarrieren hinweg – kostenlos. LidyTalk bietet eine Chat-Übersetzung mit einem Fingertipp (oder automatisch mit Pro), HD-Sprach- und Videoanrufe mit Anruf-Wiedergabe und Synchronisierung über mehrere Geräte für iOS und Android.",
    "badge": "iOS · Android · 36 Sprachen",
    "heroTitle": "Chatten & Telefonieren Über Sprachgrenzen Hinweg",
    "heroSubtitle": "Schreiben oder sprechen Sie in Ihrer Muttersprache – übersetzen Sie Nachrichten im Chat mit einem Fingertipp (oder automatisch mit Pro) und verbinden Sie sich mit HD-Sprach- und Videoanrufen.",
    "shareButton": "Einladungslink Kopieren",
    "shareCopied": "Einladungslink kopiert! Jetzt an Freunde senden.",
    "demoHeading": "Chat-Übersetzungs-Vorschau",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) App-Synchronisation",
    "videoDemoCaption": "Schauen Sie sich die übersetzte Chat- und HD-Videoanruf-Demo an",
    "callBarLabel": "🎙️ HD-Sprach- und Videoanruf · Aufzeichnung und Wiedergabe",
    "featuresTitle": "Warum LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Sprachen Chat-Übersetzung",
        "body": "Ein Fingertipp-Übersetzung für Text- und Sprachnachrichten in 36 Sprachen, einschließlich Koreanisch, Englisch, Indonesisch, Japanisch, Chinesisch, Vietnamesisch, Spanisch – plus automatische Übersetzung mit Pro."
      },
      {
        "icon": "📞",
        "title": "HD-Sprach- & Videoanrufe",
        "body": "Klare Einzel- und Gruppenanrufe mit geringer Latenz jederzeit und überall."
      },
      {
        "icon": "🎙️",
        "title": "Anruf-Aufzeichnung und -Wiedergabe",
        "body": "Überprüfen Sie wichtige Sprach- und Videoanruf-Aufzeichnungen direkt im Chat mit integrierten Steuerelementen und Downloads."
      },
      {
        "icon": "🔎",
        "title": "Verbinden per @UserID oder Kontakten",
        "body": "Finden Sie internationale Freunde ganz einfach über @UserID oder per Kontakt-Synchronisierung."
      },
      {
        "icon": "📱",
        "title": "Smartphone & Tablet Sync",
        "body": "Gleichzeitig auf Smartphone und Tablet angemeldet bleiben mit sofortigen Push-Benachrichtigungen."
      },
      {
        "icon": "🛡️",
        "title": "Datenschutz & Sicherheit",
        "body": "Blockieren, Melden, DSGVO-Einwilligungskontrollen und vollständige Kontoverwaltung direkt in der App."
      }
    ],
    "faqTitle": "Häufig Gestellte Fragen",
    "faqs": [
      {
        "q": "Ist LidyTalk kostenlos?",
        "a": "Ja. LidyTalk ist kostenlos zum Herunterladen und Verwenden auf iPhone, iPad und Android für eine Fingertipp-übersetzte Messaging, Sprach- und Videoanrufe."
      },
      {
        "q": "Welche Sprachen werden unterstützt?",
        "a": "LidyTalk unterstützt 36 Sprachen: Deutsch, Englisch, Koreanisch, Indonesisch, Japanisch, Chinesisch, Vietnamesisch, Thailändisch, Spanisch, Portugiesisch, Französisch, Arabisch, Hindi, Filipino und 22 weitere Sprachen."
      },
      {
        "q": "Wie chatte ich mit Freunden im Ausland?",
        "a": "Teilen Sie Ihren LidyTalk-Einladungslink oder @UserID. Sobald beide LidyTalk installiert haben, können Sie Nachrichten in die bevorzugte Sprache der jeweiligen Person mit einem Fingertipp (oder automatisch mit Pro) übersetzen."
      }
    ],
    "downloadTitle": "Jetzt Grenzenlos Kommunizieren",
    "getItOn": "Laden bei",
    "inviteTitle": "Sie Wurden zu LidyTalk Eingeladen",
    "inviteSubtitle": "Laden Sie LidyTalk kostenlos herunter und chatten Sie in Ihrer Sprache mit einer Fingertipp-Übersetzung (plus Pro-Automatischübersetzung) und HD-Sprach- und Videoanrufen.",
    "inviteWithUser": "Eingeladen von @{user}",
    "inviteSteps": [
      "Installieren Sie LidyTalk aus dem App Store oder bei Google Play.",
      "Registrieren Sie sich in Sekunden und suchen Sie nach @{user}.",
      "Beginnen Sie mit dem Chatten mit einer Fingertipp-Übersetzung und HD-Sprach- und Videoanrufen in Ihrer Sprache."
    ],
    "privacyKoLabel": "Datenschutzrichtlinie (KR)",
    "privacyEnLabel": "Datenschutzrichtlinie (EN)",
    "deleteAccountLabel": "Konto Löschen",
    "inviteLinkLabel": "Einladen"
  },
  "ar": {
    "lang": "ar",
    "nativeLabel": "العربية",
    "ogLocale": "ar_SA",
    "dir": "rtl",
    "seoTitle": "LidyTalk - ترجمة الدردشة متعددة اللغات، تطبيق المكالمات الصوتية والمرئية",
    "seoDescription": "تحدث وادعُ عبر الحواجز اللغوية مجانًا. تقدم LidyTalk ترجمة بنقرة واحدة في 36 لغة (بالإضافة إلى الترجمة التلقائية Pro)، مكالمات صوتية ومرئية عالية الدقة مع تسجيل وتشغيل المكالمات، وتزامن متعدد الأجهزة على iOS و Android.",
    "badge": "iOS · Android · 36 لغة",
    "heroTitle": "دردش واتصل بأي لغة بكل سهولة",
    "heroSubtitle": "اكتب أو تحدث بلغتك الأم—ترجم الرسائل في الدردشة بنقرة واحدة (أو تلقائيًا بـ Pro) وتواصل مع مكالمات صوتية ومرئية عالية الدقة.",
    "shareButton": "نسخ رابط الدعوة",
    "shareCopied": "تم نسخ رابط الدعوة! أرسله إلى صديقك.",
    "demoHeading": "معاينة ترجمة الدردشة",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) مزامنة التطبيق",
    "videoDemoCaption": "شاهد عرضًا توضيحيًا لترجمة الدردشة ومكالمة فيديو عالية الدقة",
    "callBarLabel": "🎙️ مكالمات صوتية ومرئية عالية الدقة · تسجيل وتشغيل",
    "featuresTitle": "لماذا LidyTalk؟",
    "features": [
      {
        "icon": "🌐",
        "title": "ترجمة الدردشة بلغة 36",
        "body": "ترجمة بنقرة واحدة للرسائل النصية واللفظية في 36 لغة بما في ذلك الكورية والإنجليزية والاندونيسية واليابانية والصينية والفيتنامية والإسبانية—بالإضافة إلى الترجمة التلقائية مع Pro."
      },
      {
        "icon": "📞",
        "title": "مكالمات صوت وفيديو HD",
        "body": "مكالمات فردية وجماعية واضحة ومنخفضة التأخير في أي وقت ومكان."
      },
      {
        "icon": "🎙️",
        "title": "تسجيل وتشغيل المكالمات",
        "body": "راجع تسجيلات المكالمات الصوتية والمرئية المهمة مباشرة في الدردشة باستخدام عناصر التحكم في التشغيل والتنزيل المدمجة."
      },
      {
        "icon": "🔎",
        "title": "تواصل عبر @UserID أو جهات الاتصال",
        "body": "أضف أصدقاء دوليين بسهولة عبر @UserID أو مزامنة جهات الاتصال بنقرة واحدة."
      },
      {
        "icon": "📱",
        "title": "مزامنة الهاتف والتابلت",
        "body": "ابقَ مسجلاً الدخول على هاتفك وجهازك اللوحي معاً مع إشعارات فورية."
      },
      {
        "icon": "🛡️",
        "title": "الخصوصية والأمان أولاً",
        "body": "يشمل الحظر والإبلاغ وإعدادات موافقة GDPR وإدارة وحذف الحساب داخل التطبيق."
      }
    ],
    "faqTitle": "الأسئلة الشائعة",
    "faqs": [
      {
        "q": "هل تطبيق LidyTalk مجاني؟",
        "a": "نعم. LidyTalk مجاني للتنزيل والاستخدام على iPhone و iPad و Android لترجمة الرسائل بنقرة واحدة، والمكالمات الصوتية، والمكالمات المرئية."
      },
      {
        "q": "ما اللغات التي يدعمها التطبيق؟",
        "a": "يدعم 36 لغة تشمل العربية والإنجليزية والكورية والإندونيسية واليابانية والصينية والفيتنامية والتايلاندية والإسبانية والبرتغالية والفرنسية والألمانية والهندية والفلبينية و22 لغة أخرى."
      },
      {
        "q": "كيف أتحدث مع صديق في بلد آخر؟",
        "a": "شارك رابط دعوة LidyTalk الخاص بك أو @UserID. بمجرد أن يقوم كلاكما بتثبيت LidyTalk، يمكنك ترجمة الرسائل إلى اللغة المفضلة لدى كل شخص بنقرة واحدة (أو تلقائيًا بـ Pro)."
      }
    ],
    "downloadTitle": "ابدأ المحادثة بلا حدود الآن",
    "getItOn": "حمّله من",
    "inviteTitle": "تمت دعوتك إلى LidyTalk",
    "inviteSubtitle": "قم بتنزيل LidyTalk مجانًا وتحدث بلغتك الخاصة مع ترجمة بنقرة واحدة (بالإضافة إلى الترجمة التلقائية Pro) ومكالمات صوتية ومرئية عالية الدقة.",
    "inviteWithUser": "دعوة من @{user}",
    "inviteSteps": [
      "ثبّت تطبيق LidyTalk من App Store أو Google Play.",
      "سجّل حسابك خلال ثوانٍ وابحث عن @{user} في إضافة صديق.",
      "ابدأ الدردشة بترجمة بنقرة واحدة ومكالمات صوتية ومرئية عالية الدقة بلغتك."
    ],
    "privacyKoLabel": "سياسة الخصوصية (KR)",
    "privacyEnLabel": "سياسة الخصوصية (EN)",
    "deleteAccountLabel": "حذف الحساب",
    "inviteLinkLabel": "دعوة صديق"
  },
  "hi": {
    "lang": "hi",
    "nativeLabel": "हिन्दी",
    "ogLocale": "hi_IN",
    "seoTitle": "LidyTalk - बहुभाषी चैट अनुवाद, आवाज और वीडियो कॉल ऐप",
    "seoDescription": "भाषा अवरोधों को पार करते हुए चैट और कॉल करें मुफ्त में। LidyTalk एक-टैप अनुवाद (36 भाषाओं में प्लस प्रो ऑटो-अनुवाद) में, HD आवाज और वीडियो कॉल के साथ, और iOS और Android पर कई उपकरणों पर सिंक प्रदान करता है।",
    "badge": "iOS · Android · 36 भाषाएँ",
    "heroTitle": "किसी भी भाषा में आसानी से चैट और कॉल करें",
    "heroSubtitle": "अपनी मूल भाषा में टाइप या बोलें—चैट में संदेशों का अनुवाद एक टैप (या प्रो के साथ स्वचालित रूप से) से करें और HD आवाज और वीडियो कॉल से जुड़ें।",
    "shareButton": "आमंत्रण लिंक कॉपी करें",
    "shareCopied": "आमंत्रण लिंक कॉपी हो गया! दोस्त को भेजें।",
    "demoHeading": "चैट अनुवाद पूर्वावलोकन",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) ऐप सिंक",
    "videoDemoCaption": "अनुवादित चैट और HD वीडियो कॉल डेमो देखें",
    "callBarLabel": "🎙️ HD आवाज और वीडियो कॉल · रिकॉर्डिंग और प्लेबैक",
    "featuresTitle": "LidyTalk क्यों चुनें?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-भाषा चैट अनुवाद",
        "body": "कोरियाई, अंग्रेजी, इंडोनेशियाई, जापानी, चीनी, वियतनामी, और स्पेनिश सहित 36 भाषाओं में टेक्स्ट और आवाज संदेशों के लिए एक-टैप अनुवाद, प्लस प्रो के साथ ऑटो-अनुवाद।"
      },
      {
        "icon": "📞",
        "title": "HD वॉइस और वीडियो कॉल",
        "body": "कहीं भी, कभी भी स्पष्ट और कम लेटेंसी वाली 1:1 व ग्रुप कॉल का आनंद लें।"
      },
      {
        "icon": "🎙️",
        "title": "कॉल रिकॉर्डिंग और प्लेबैक",
        "body": "बिल्ट-इन प्लेयर नियंत्रणों और डाउनलोड के साथ चैट में महत्वपूर्ण आवाज और वीडियो कॉल रिकॉर्डिंग की समीक्षा करें।"
      },
      {
        "icon": "🔎",
        "title": "@UserID या कॉन्टैक्ट्स से जुड़ें",
        "body": "@UserID खोजें या एक टैप में फ़ोन कॉन्टैक्ट्स सिंक करके अंतरराष्ट्रीय दोस्तों से जुड़ें।"
      },
      {
        "icon": "📱",
        "title": "फ़ोन और टैबलेट सिंक",
        "body": "तुरंत पुश नोटिफिकेशन के साथ फ़ोन और टैबलेट दोनों पर एक साथ लॉगिन रहें।"
      },
      {
        "icon": "🛡️",
        "title": "गोपनीयता और सुरक्षा",
        "body": "ब्लॉक, रिपोर्ट, GDPR सहमति नियंत्रण और ऐप के भीतर ही अकाउंट प्रबंधन उपलब्ध है।"
      }
    ],
    "faqTitle": "अक्सर पूछे जाने वाले प्रश्न",
    "faqs": [
      {
        "q": "क्या LidyTalk मुफ़्त है?",
        "a": "हाँ। LidyTalk को iPhone, iPad और Android पर एक-टैप अनुवादित संदेश, आवाज कॉल और वीडियो कॉल के लिए मुफ्त में डाउनलोड और उपयोग करने के लिए उपलब्ध है।"
      },
      {
        "q": "LidyTalk कौन-सी भाषाएँ सपोर्ट करता है?",
        "a": "यह हिन्दी, अंग्रेज़ी, कोरियाई, इंडोनेशियाई, जापानी, चीनी, वियतनामी, थाई, स्पैनिश, पुर्तगाली, फ्रेंच, जर्मन, अरबी और फ़िलिपीनो और 22 अन्य समेत 36 भाषाएँ सपोर्ट करता है।"
      },
      {
        "q": "दूसरे देश के दोस्त से चैट कैसे शुरू करें?",
        "a": "अपनी LidyTalk आमंत्रण लिंक या @UserID साझा करें। एक बार जब आप दोनों LidyTalk स्थापित कर लेते हैं, तो आप एक टैप (या प्रो के साथ स्वचालित रूप से) से प्रत्येक व्यक्ति की पसंदीदा भाषा में संदेशों का अनुवाद कर सकते हैं।"
      }
    ],
    "downloadTitle": "बिना सीमा के बात शुरू करें",
    "getItOn": "डाउनलोड करें",
    "inviteTitle": "आपको LidyTalk पर आमंत्रित किया गया है",
    "inviteSubtitle": "LidyTalk डाउनलोड करें मुफ्त में और एक-टैप अनुवाद (प्लस प्रो ऑटो-अनुवाद) और HD आवाज/वीडियो कॉल के साथ अपनी मूल भाषा में चैट करें।",
    "inviteWithUser": "@{user} द्वारा आमंत्रित",
    "inviteSteps": [
      "App Store या Google Play से LidyTalk इंस्टॉल करें।",
      "सेकंडों में साइन अप करें और दोस्त जोड़ें में @{user} खोजें।",
      "एक-टैप अनुवाद और HD आवाज और वीडियो कॉल में अपनी भाषा में चैट करना शुरू करें।"
    ],
    "privacyKoLabel": "गोपनीयता नीति (KR)",
    "privacyEnLabel": "गोपनीयता नीति (EN)",
    "deleteAccountLabel": "अकाउंट हटाएँ",
    "inviteLinkLabel": "आमंत्रण"
  },
  "fil": {
    "lang": "fil",
    "nativeLabel": "Filipino",
    "ogLocale": "fil_PH",
    "seoTitle": "LidyTalk - Pag-uusap na May Salin sa Maraming Wika, Boses at Video Calling App",
    "seoDescription": "Makipag-chat at tumawag sa iba't ibang wika nang walang hadlang. Ang LidyTalk ay nag-aalok ng salin sa isang tap (o awtomatiko sa Pro), HD boses at video calling na may pag-playback ng tawag, at pag-sync sa maraming device sa iOS at Android.",
    "badge": "iOS · Android · 36 Wika",
    "heroTitle": "Mag-Chat at Tumawag sa Kahit Anong Wika",
    "heroSubtitle": "Sumulat o magsalita sa iyong sariling wika—isalin ang mga mensahe sa chat sa isang tap (o awtomatiko sa Pro) at kumonekta sa HD boses at video calling.",
    "shareButton": "Kopyahin ang Invite Link",
    "shareCopied": "Nakopya ang invite link! Ipadala sa kaibigan.",
    "demoHeading": "Preview ng Salin sa Chat",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Pag-sync ng App",
    "videoDemoCaption": "Manood ng demo ng salin sa chat at HD video calling",
    "callBarLabel": "🎙️ HD Boses at Video Calling · Pagrekord at Pag-playback",
    "featuresTitle": "Bakit LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Salin sa Chat na May 36 na Wika",
        "body": "Isalin sa isang tap para sa mga mensahe sa teksto at boses sa 36 na wika kabilang ang Korean, English, Indonesian, Japanese, Chinese, Vietnamese, at Spanish—plus awtomatikong salin sa Pro."
      },
      {
        "icon": "📞",
        "title": "HD Voice & Video Calls",
        "body": "Malinaw na 1-on-1 at group voice o video call anumang oras, kahit saan."
      },
      {
        "icon": "🎙️",
        "title": "Pagrekord at Pag-playback ng Tawag",
        "body": "Suriin ang mga pagrekord ng mahalagang tawag sa boses at video nang direkta sa chat gamit ang mga kontrol sa manlalaro at pag-download."
      },
      {
        "icon": "🔎",
        "title": "Kumonekta gamit ang @UserID o Contacts",
        "body": "Madaling makahanap ng mga kaibigan sa ibang bansa gamit ang @UserID o phone contact sync."
      },
      {
        "icon": "📱",
        "title": "Phone & Tablet Sync",
        "body": "Manatiling naka-login sa telepono at tablet nang sabay na may agarang push notifications."
      },
      {
        "icon": "🛡️",
        "title": "Privacy & Kaligtasan Una",
        "body": "May pag-block, pag-report, kontrol sa GDPR consent, at pamamahala ng account sa loob ng app."
      }
    ],
    "faqTitle": "Mga Madalas Itanong",
    "faqs": [
      {
        "q": "Libre ba gamitin ang LidyTalk?",
        "a": "Oo. Ang LidyTalk ay libreng i-download at gamitin sa iPhone, iPad, at Android para sa salin sa isang tap sa mga mensahe, tawag sa boses, at video calling."
      },
      {
        "q": "Anong mga wika ang sinusuportahan ng LidyTalk?",
        "a": "Sinusuportahan nito ang 36 wika kabilang ang Filipino, English, Korean, Indonesian, Japanese, Chinese, Vietnamese, Thai, Spanish, Portuguese, French, German, Arabic, Hindi, at 22 pang wika."
      },
      {
        "q": "Paano makipag-chat sa kaibigang nasa ibang bansa?",
        "a": "Ibahagi ang iyong link ng imbitasyon ng LidyTalk o @UserID. Kapag pareho kayong nag-install ng LidyTalk, maaari mong isalin ang mga mensahe sa bawat isa sa kanilang ginustong wika sa isang tap (o awtomatiko sa Pro)."
      }
    ],
    "downloadTitle": "Magsimulang Makipag-usap Nang Walang Hangganan",
    "getItOn": "I-download sa",
    "inviteTitle": "Inimbitahan Ka sa LidyTalk",
    "inviteSubtitle": "I-download ang LidyTalk nang libre at makipag-chat sa iyong sariling wika sa isang tap na salin (plus Pro auto-translate) at HD boses/video calling.",
    "inviteWithUser": "Inimbitahan ni @{user}",
    "inviteSteps": [
      "I-install ang LidyTalk mula sa App Store o Google Play.",
      "Mag-sign up nang mabilis at hanapin ang @{user} sa Add Friend.",
      "Magsimula ng pag-chat sa isang tap na salin at HD boses at video calling sa iyong wika."
    ],
    "privacyKoLabel": "Patakaran sa Privacy (KR)",
    "privacyEnLabel": "Patakaran sa Privacy (EN)",
    "deleteAccountLabel": "Burahin ang Account",
    "inviteLinkLabel": "Mag-imbita"
  },
  "it": {
    "lang": "it",
    "nativeLabel": "Italiano",
    "ogLocale": "it_IT",
    "seoTitle": "LidyTalk - Traduzione Chat Multilingue, App di Chiamate Vocali e Video",
    "seoDescription": "Chatta e chiama attraverso le barriere linguistiche gratuitamente. LidyTalk offre traduzione con un tocco (oltre alla traduzione automatica Pro) in 36 lingue, chiamate vocali e video HD con riproduzione delle chiamate e sincronizzazione multi-dispositivo su iOS e Android.",
    "badge": "iOS · Android · 36 lingue",
    "heroTitle": "Chatta e chiama in qualsiasi lingua",
    "heroSubtitle": "Digita o parla nella tua lingua madre—traducendo i messaggi in chat con un tocco (o automaticamente con Pro) e connettiti con chiamate vocali e video HD.",
    "shareButton": "Copia link di invito",
    "shareCopied": "Link di invito copiato! Invialo a un amico.",
    "demoHeading": "Anteprima Traduzione Chat",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sincronizzazione App",
    "videoDemoCaption": "Guarda la demo della traduzione chat e della chiamata video HD",
    "callBarLabel": "🎙️ Chiamata Vocale e Video HD · Registrazione e Riproduzione",
    "featuresTitle": "Perché LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Traduzione Chat in 36 Lingue",
        "body": "Traduzione con un tocco per messaggi di testo e vocali in 36 lingue tra cui coreano, inglese, indonesiano, giapponese, cinese, vietnamita e spagnolo—oltre alla traduzione automatica con Pro."
      },
      {
        "icon": "📞",
        "title": "Chiamate vocali e video in HD",
        "body": "Chiamate vocali e video uno-a-uno e di gruppo a bassa latenza grazie allo streaming WebRTC adattivo."
      },
      {
        "icon": "🎙️",
        "title": "Registrazione e Riproduzione delle Chiamate",
        "body": "Rivedi le registrazioni di chiamate vocali e video importanti direttamente nella chat con controlli e download del lettore integrati."
      },
      {
        "icon": "🔎",
        "title": "Connettiti tramite @UserID o contatti",
        "body": "Trova facilmente amici internazionali tramite @UserID o sincronizza i contatti del telefono con un tocco."
      },
      {
        "icon": "📱",
        "title": "Sincronizzazione telefono e tablet",
        "body": "Resta connesso contemporaneamente su smartphone e tablet con notifiche push istantanee."
      },
      {
        "icon": "🛡️",
        "title": "Privacy e sicurezza al primo posto",
        "body": "Blocco, segnalazione, controlli del consenso GDPR e gestione completa di account e dati direttamente nell'app."
      }
    ],
    "faqTitle": "Domande frequenti",
    "faqs": [
      {
        "q": "LidyTalk è gratuito?",
        "a": "Sì. LidyTalk è scaricabile e utilizzabile gratuitamente su iPhone, iPad e Android per la traduzione con un tocco dei messaggi, le chiamate vocali e le chiamate video."
      },
      {
        "q": "Quali lingue supporta LidyTalk?",
        "a": "LidyTalk supporta 36 lingue tra cui inglese, coreano, giapponese, cinese, spagnolo, francese, tedesco, portoghese, vietnamita, tailandese, indonesiano, filippino, hindi, arabo, italiano, russo, turco, olandese, polacco, ucraino e altre."
      },
      {
        "q": "Come posso chattare con un amico in un altro paese?",
        "a": "Condividi il tuo link di invito LidyTalk o @UserID. Una volta che entrambi avete installato LidyTalk, potete tradurre i messaggi nella lingua preferita di ciascuno con un tocco (o automaticamente con Pro)."
      }
    ],
    "downloadTitle": "Inizia a parlare senza confini",
    "getItOn": "Scarica su",
    "inviteTitle": "Sei invitato su LidyTalk",
    "inviteSubtitle": "Scarica LidyTalk gratuitamente e chatta nella tua lingua con traduzione con un tocco (oltre alla traduzione automatica Pro) e chiamate vocali/video HD.",
    "inviteWithUser": "Invitato da @{user}",
    "inviteSteps": [
      "Installa LidyTalk da App Store o Google Play.",
      "Registrati in pochi secondi e cerca @{user} in Aggiungi amico.",
      "Inizia a chattare con traduzione con un tocco e chiamate vocali e video HD nella tua lingua."
    ],
    "privacyKoLabel": "Informativa sulla privacy (KR)",
    "privacyEnLabel": "Informativa sulla privacy (EN)",
    "deleteAccountLabel": "Elimina account",
    "inviteLinkLabel": "Invita"
  },
  "ru": {
    "lang": "ru",
    "nativeLabel": "Русский",
    "ogLocale": "ru_RU",
    "seoTitle": "LidyTalk — Многоязычный Чат с Переводом, Голосовые и Видеозвонки",
    "seoDescription": "Общайтесь и звоните через языковые барьеры бесплатно. LidyTalk предлагает перевод в один клик в 36 языках (плюс автоперевод Pro), HD голосовые и видеозвонки с воспроизведением звонков и синхронизацию между несколькими устройствами на iOS и Android.",
    "badge": "iOS · Android · 36 языков",
    "heroTitle": "Общайтесь и звоните на любом языке",
    "heroSubtitle": "Пишите или говорите на своем родном языке — переводите сообщения в чате одним кликом (или автоматически с Pro) и общайтесь с HD голосовыми и видеозвонками.",
    "shareButton": "Копировать ссылку",
    "shareCopied": "Ссылка-приглашение скопирована! Отправьте её другу.",
    "demoHeading": "Преди просмотр Перевода Чат",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Синхронизация Приложения",
    "videoDemoCaption": "Посмотрите демонстрацию переведенного чата и HD видеозвонка",
    "callBarLabel": "🎙️ HD Голосовой и Видеозвонок · Запись и Воспроизведение",
    "featuresTitle": "Почему LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Язычный Перевод Чат",
        "body": "Перевод в один клик для текстовых и голосовых сообщений в 36 языках, включая корейский, английский, индонезийский, японский, китайский, вьетнамский и испанский — плюс автоперевод с Pro."
      },
      {
        "icon": "📞",
        "title": "HD-голосовые и видеозвонки",
        "body": "Индивидуальные и групповые голосовые и видеозвонки с минимальной задержкой на базе адаптивного WebRTC."
      },
      {
        "icon": "🎙️",
        "title": "Запись и Воспроизведение Звонков",
        "body": "Просматривайте важные записи голосовых и видеозвонков непосредственно в чате с помощью встроенных элементов управления и загрузки."
      },
      {
        "icon": "🔎",
        "title": "Поиск по @UserID или контактам",
        "body": "Легко находите друзей по всему миру по @UserID или синхронизируйте телефонные контакты в одно касание."
      },
      {
        "icon": "📱",
        "title": "Синхронизация телефона и планшета",
        "body": "Оставайтесь в сети одновременно на смартфоне и планшете с мгновенными push-уведомлениями."
      },
      {
        "icon": "🛡️",
        "title": "Конфиденциальность и безопасность",
        "body": "Блокировка, жалобы, управление согласием GDPR и полный контроль аккаунта и данных прямо в приложении."
      }
    ],
    "faqTitle": "Часто задаваемые вопросы",
    "faqs": [
      {
        "q": "LidyTalk бесплатный?",
        "a": "Да. LidyTalk можно бесплатно скачать и использовать на iPhone, iPad и Android для перевода сообщений в один клик, голосовых и видеозвонков."
      },
      {
        "q": "Какие языки поддерживает LidyTalk?",
        "a": "LidyTalk поддерживает 36 языков, включая английский, корейский, японский, китайский, испанский, французский, немецкий, португальский, вьетнамский, тайский, индонезийский, филиппинский, хинди, арабский, итальянский, русский, турецкий, нидерландский, польский, украинский и другие."
      },
      {
        "q": "Как общаться с другом из другой страны?",
        "a": "Делитесь ссылкой приглашения LidyTalk или @UserID. Как только оба установите LidyTalk, вы сможете переводить сообщения на предпочжуемый язык каждого человека одним кликом (или автоматически с Pro)."
      }
    ],
    "downloadTitle": "Начните общаться без границ",
    "getItOn": "Скачать в",
    "inviteTitle": "Вас пригласили в LidyTalk",
    "inviteSubtitle": "Скачайте LidyTalk бесплатно и общайтесь на своем языке с переводом в один клик (плюс автоперевод Pro) и HD голосовыми/видеозвонками.",
    "inviteWithUser": "Приглашение от @{user}",
    "inviteSteps": [
      "Установите LidyTalk из App Store или Google Play.",
      "Зарегистрируйтесь за пару секунд и найдите @{user} в разделе «Добавить друга».",
      "Начните общаться с переводом в один клик и HD голосовыми и видеозвонками на вашем языке."
    ],
    "privacyKoLabel": "Политика конфиденциальности (KR)",
    "privacyEnLabel": "Политика конфиденциальности (EN)",
    "deleteAccountLabel": "Удалить аккаунт",
    "inviteLinkLabel": "Пригласить"
  },
  "tr": {
    "lang": "tr",
    "nativeLabel": "Türkçe",
    "ogLocale": "tr_TR",
    "seoTitle": "LidyTalk - Çoklu Dil Sohbet Çevirisi, Sesli ve Görüntülü Aramalar Uygulaması",
    "seoDescription": "Dil engellerini aşan sohbet ve aramalar yapın ücretsiz olarak. LidyTalk, 36 dilde (Pro otomatik çevirisiyle birlikte) tek tuşla çeviri, HD sesli ve görüntülü aramalar ve cihazlar arası senkronizasyon sunar (iOS ve Android).",
    "badge": "iOS · Android · 36 Dil",
    "heroTitle": "Her Dilde Sohbet Et ve Ara",
    "heroSubtitle": "Doğal dilinizde yazın veya konuşun—sohbette mesajları tek tuşla (veya otomatik olarak Pro ile) çevirin ve HD sesli ve görüntülü aramalarla bağlantı kurun.",
    "shareButton": "Davet Bağlantısını Kopyala",
    "shareCopied": "Davet bağlantısı kopyalandı! Bir arkadaşınıza gönderin.",
    "demoHeading": "Sohbet Çevirisi Önizlemesi",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Uygulama Senkronizasyonu",
    "videoDemoCaption": "Çevrilmiş sohbet ve HD görüntülü arama demosunu izleyin",
    "callBarLabel": "🎙️ HD Sesli ve Görüntülü Arama · Kayıt ve Oynatma",
    "featuresTitle": "Neden LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36 Dil Sohbet Çevirisi",
        "body": "Korece, İngilizce, Endonezya, Japonca, Çince, Vietnamca, İspanyolca dahil 36 dilde metin ve ses mesajları için tek tuşla çeviri ve Pro ile otomatik çeviri."
      },
      {
        "icon": "📞",
        "title": "HD Sesli ve Görüntülü Aramalar",
        "body": "Uyarlanabilir WebRTC akışıyla güçlendirilmiş düşük gecikmeli bire bir ve grup sesli/görüntülü aramalar."
      },
      {
        "icon": "🎙️",
        "title": "Arama Kaydı ve Oynatma",
        "body": "Yapılan önemli sesli ve görüntülü aramaları sohbet içinde yerleşik oynatıcı kontrolleri ve indirmelerle inceleyin."
      },
      {
        "icon": "🔎",
        "title": "@UserID veya Kişilerle Bağlanın",
        "body": "Uluslararası arkadaşlarınızı @UserID ile zahmetsizce bulun veya tek dokunuşla telefon rehberinizi senkronize edin."
      },
      {
        "icon": "📱",
        "title": "Telefon ve Tablet Senkronizasyonu",
        "body": "Anlık anlık bildirimlerle hem akıllı telefonda hem de tablette aynı anda oturum açık kalın."
      },
      {
        "icon": "🛡️",
        "title": "Önce Gizlilik ve Güvenlik",
        "body": "Engelleme, şikayet etme, GDPR onay kontrolleri ve uygulama içi tam hesap ve veri yönetimi dahildir."
      }
    ],
    "faqTitle": "Sıkça Sorulan Sorular",
    "faqs": [
      {
        "q": "LidyTalk ücretsiz mi?",
        "a": "Evet. LidyTalk, tek tuşla çevrilmiş mesajlaşma, sesli aramalar ve görüntülü aramalar için iPhone, iPad ve Android üzerinde indirilip kullanılmak üzere ücretsizdir."
      },
      {
        "q": "LidyTalk hangi dilleri destekliyor?",
        "a": "LidyTalk; İngilizce, Korece, Japonca, Çince, İspanyolca, Fransızca, Almanca, Portekizce, Vietnamca, Tayca, Endonezce, Filipince, Hintçe, Arapça, İtalyanca, Rusça, Türkçe, Felemenkçe, Lehçe, Ukraynaca ve daha fazlası dahil 36 dili destekler."
      },
      {
        "q": "Başka bir ülkedeki arkadaşımla nasıl sohbet ederim?",
        "a": "LidyTalk davet bağlantınızı veya @UserID'inizi paylaşın. İkiniz de LidyTalk'ı kurduktan sonra, mesajları tek tuşla (veya Pro ile otomatik olarak) tercih ettiğiniz dile çevirebilirsiniz."
      }
    ],
    "downloadTitle": "Sınırlar Olmadan Konuşmaya Başlayın",
    "getItOn": "İndirin:",
    "inviteTitle": "LidyTalk'a Davet Edildiniz",
    "inviteSubtitle": "LidyTalk'ı ücretsiz indirin ve kendi dilinizde tek tuşla çeviri (Pro otomatik çevirisiyle birlikte) ve HD sesli/görüntülü aramalarla sohbet edin.",
    "inviteWithUser": "@{user} tarafından davet edildi",
    "inviteSteps": [
      "LidyTalk'u App Store veya Google Play'den yükleyin.",
      "Saniyeler içinde kaydolun ve Arkadaş Ekle'de @{user} aratın.",
      "Doğru dilinizde tek tuşla çeviri ve HD sesli ve görüntülü aramalarla sohbete başlayın."
    ],
    "privacyKoLabel": "Gizlilik Politikası (KR)",
    "privacyEnLabel": "Gizlilik Politikası (EN)",
    "deleteAccountLabel": "Hesabı Sil",
    "inviteLinkLabel": "Davet Et"
  },
  "nl": {
    "lang": "nl",
    "nativeLabel": "Nederlands",
    "ogLocale": "nl_NL",
    "seoTitle": "LidyTalk - Meertalige Chat Vertaling, Stem- en Videooproep App",
    "seoDescription": "Chat en roep over taalbarrières voor gratis. LidyTalk biedt één-tap vertaling in 36 talen (plus Pro automatische vertaling), HD stem- en videooproepen met oproepopnames, en meeteenheidsynchronisatie op iOS en Android.",
    "badge": "iOS · Android · 36 talen",
    "heroTitle": "Chat en bel in elke taal",
    "heroSubtitle": "Typ of spreek in je moedertaal—vertaal berichten in chat met één tap (of automatisch met Pro) en verbind je met HD stem- en videooproepen.",
    "shareButton": "Uitnodigingslink kopiëren",
    "shareCopied": "Uitnodigingslink gekopieerd! Stuur hem naar een vriend.",
    "demoHeading": "Chat Vertaling Voorbeeld",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) App Synchronisatie",
    "videoDemoCaption": "Bekijk de vertaalde chat- en HD-videoproeppresentatie",
    "callBarLabel": "🎙️ HD Stem- en Videooproep · Opname en Afspelen",
    "featuresTitle": "Waarom LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Talen Chat Vertaling",
        "body": "Eén-tap vertaling voor tekst- en spraakberichten in 36 talen waaronder Koreaans, Engels, Indonesisch, Japans, Chinees, Vietnamees en Spaans—plus automatische vertaling met Pro."
      },
      {
        "icon": "📞",
        "title": "HD-spraak- en videogesprekken",
        "body": "Een-op-een- en groepsgesprekken via spraak en video met lage latentie dankzij adaptieve WebRTC-streaming."
      },
      {
        "icon": "🎙️",
        "title": "Oproepopname en Afspelen",
        "body": "Bekijk belangrijke spraak- en videoproeppogingen direct in chat met ingebouwde spelerbedieningen en downloads."
      },
      {
        "icon": "🔎",
        "title": "Verbind via @UserID of contacten",
        "body": "Vind moeiteloos internationale vrienden via @UserID of synchroniseer je telefooncontacten met één tik."
      },
      {
        "icon": "📱",
        "title": "Synchronisatie voor telefoon en tablet",
        "body": "Blijf tegelijkertijd ingelogd op zowel smartphone als tablet met directe pushmeldingen."
      },
      {
        "icon": "🛡️",
        "title": "Privacy en veiligheid voorop",
        "body": "Blokkeren, rapporteren, AVG-toestemmingsbeheer en volledig in-app beheer van account en gegevens inbegrepen."
      }
    ],
    "faqTitle": "Veelgestelde vragen",
    "faqs": [
      {
        "q": "Is LidyTalk gratis te gebruiken?",
        "a": "Ja. LidyTalk is gratis te downloaden en te gebruiken op iPhone, iPad en Android voor één-tap vertaalde berichten, stemoproepen en videooproepen."
      },
      {
        "q": "Welke talen ondersteunt LidyTalk?",
        "a": "LidyTalk ondersteunt 36 talen, waaronder Engels, Koreaans, Japans, Chinees, Spaans, Frans, Duits, Portugees, Vietnamees, Thais, Indonesisch, Filipijns, Hindi, Arabisch, Italiaans, Russisch, Turks, Nederlands, Pools, Oekraïens en meer."
      },
      {
        "q": "Hoe chat ik met een vriend in een ander land?",
        "a": "Deel je LidyTalk uitnodigingslink of @UserID. Zodra beide van u LidyTalk hebben geïnstalleerd, kunt u berichten in de voorkeurs taal van elke persoon met één tap (of automatisch met Pro) vertalen."
      }
    ],
    "downloadTitle": "Begin zonder grenzen te praten",
    "getItOn": "Download op",
    "inviteTitle": "Je bent uitgenodigd voor LidyTalk",
    "inviteSubtitle": "Download LidyTalk gratis en chat in je eigen taal met één-tap vertaling (plus Pro automatische vertaling) en HD stem-/videooproepen.",
    "inviteWithUser": "Uitgenodigd door @{user}",
    "inviteSteps": [
      "Installeer LidyTalk via de App Store of Google Play.",
      "Registreer je binnen enkele seconden en zoek @{user} via Vriend toevoegen.",
      "Begin met chatten met één-tap vertaling en HD stem- en videooproepen in je taal."
    ],
    "privacyKoLabel": "Privacybeleid (KR)",
    "privacyEnLabel": "Privacybeleid (EN)",
    "deleteAccountLabel": "Account verwijderen",
    "inviteLinkLabel": "Uitnodigen"
  },
  "pl": {
    "lang": "pl",
    "nativeLabel": "Polski",
    "ogLocale": "pl_PL",
    "seoTitle": "LidyTalk - Multijęzykowe Tłumaczenie Chatów, Aplikacja do Głosowych i Wideo Wywołań",
    "seoDescription": "Rozmawiaj i wywołuj połączenia przez bariery językowe za darmo. LidyTalk oferuje tłumaczenie jednym kliknięciem w 36 językach (plus tłumaczenie automatyczne w wersji Pro), wywołania głosowe i wideo w jakości HD oraz synchronizację między urządzeniami na iOS i Android.",
    "badge": "iOS · Android · 36 języków",
    "heroTitle": "Czaty i rozmowy w każdym języku",
    "heroSubtitle": "Wpisuj lub mów w swoim języku ojczystym—tłumacz wiadomości w czacie jednym kliknięciem (lub automatycznie w wersji Pro) i łącz się z wywołaniami głosowymi i wideo w jakości HD.",
    "shareButton": "Kopiuj link zaproszenia",
    "shareCopied": "Link zaproszenia skopiowany! Wyślij go znajomemu.",
    "demoHeading": "Próba Tłumaczenia Chatów",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Synchronizacja Aplikacji",
    "videoDemoCaption": "Obejrzyj demonstrację tłumaczonego czatu i wywołania wideo w jakości HD",
    "callBarLabel": "🎙️ Wywołanie Głosowe i Wideo w jakości HD · Nagrywanie i Odtwarzanie",
    "featuresTitle": "Dlaczego LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Językowe Tłumaczenie Chatów",
        "body": "Tłumaczenie jednym kliknięciem dla wiadomości tekstowych i głosowych w 36 językach, w tym koreańskim, angielskim, indonezyjskim, japońskim, chińskim, wietnamskim i hiszpańskim—plus tłumaczenie automatyczne w wersji Pro."
      },
      {
        "icon": "📞",
        "title": "Rozmowy głosowe i wideo HD",
        "body": "Połączenia głosowe i wideo jeden na jednego oraz grupowe o niskim opóźnieniu dzięki adaptacyjnemu przesyłaniu WebRTC."
      },
      {
        "icon": "🎙️",
        "title": "Nagrywanie i Odtwarzanie Wywołań",
        "body": "Przejrzyj nagrania ważnych wywołań głosowych i wideo bezpośrednio w czacie z wbudowanymi kontrolami odtwarzania i możliwością pobrania."
      },
      {
        "icon": "🔎",
        "title": "Łącz się przez @UserID lub kontakty",
        "body": "Z łatwością znajduj znajomych z całego świata przez @UserID lub synchronizuj kontakty z telefonu jednym dotknięciem."
      },
      {
        "icon": "📱",
        "title": "Synchronizacja telefonu i tabletu",
        "body": "Pozostań zalogowany jednocześnie na smartfonie i tablecie dzięki natychmiastowym powiadomieniom push."
      },
      {
        "icon": "🛡️",
        "title": "Prywatność i bezpieczeństwo na pierwszym miejscu",
        "body": "Blokowanie, zgłaszanie, kontrola zgód RODO oraz pełne zarządzanie kontem i danymi bezpośrednio w aplikacji."
      }
    ],
    "faqTitle": "Najczęściej zadawane pytania",
    "faqs": [
      {
        "q": "Czy LidyTalk jest darmowy?",
        "a": "Tak. LidyTalk jest bezpłatny do pobrania i użytkowania na iPhone, iPad i Android do tłumaczenia wiadomości jednym kliknięciem, wywołań głosowych i wideo."
      },
      {
        "q": "Jakie języki obsługuje LidyTalk?",
        "a": "LidyTalk obsługuje 36 języków, w tym angielski, koreański, japoński, chiński, hiszpański, francuski, niemiecki, portugalski, wietnamski, tajski, indonezyjski, filipiński, hindi, arabski, włoski, rosyjski, turecki, niderlandzki, polski, ukraiński i inne."
      },
      {
        "q": "Jak rozmawiać ze znajomym z innego kraju?",
        "a": "Udostępnij swój link zaproszenia LidyTalk lub @UserID. Po zainstalowaniu LidyTalk przez obie osoby można tłumaczyć wiadomości na preferowany język każdej osoby jednym kliknięciem (lub automatycznie w wersji Pro)."
      }
    ],
    "downloadTitle": "Zacznij rozmawiać bez granic",
    "getItOn": "Pobierz w",
    "inviteTitle": "Masz zaproszenie do LidyTalk",
    "inviteSubtitle": "Pobierz LidyTalk za darmo i rozmawiaj w swoim języku z tłumaczeniem jednym kliknięciem (plus tłumaczenie automatyczne w wersji Pro) i wywołaniami głosowymi i wideo w jakości HD.",
    "inviteWithUser": "Zaproszenie od @{user}",
    "inviteSteps": [
      "Zainstaluj LidyTalk z App Store lub Google Play.",
      "Zarejestruj się w kilka sekund i wyszukaj @{user} w Dodaj znajomego.",
      "Rozpocznij rozmowę z tłumaczeniem jednym kliknięciem i wywołaniami głosowymi i wideo w jakości HD w swoim języku."
    ],
    "privacyKoLabel": "Polityka prywatności (KR)",
    "privacyEnLabel": "Polityka prywatności (EN)",
    "deleteAccountLabel": "Usuń konto",
    "inviteLinkLabel": "Zaproś"
  },
  "uk": {
    "lang": "uk",
    "nativeLabel": "Українська",
    "ogLocale": "uk_UA",
    "seoTitle": "LidyTalk - Багатомовний чат з перекладом, голосовий та відеодзвінок",
    "seoDescription": "Чаттайте та розмовляйте через мовні бар'єри безкоштовно. LidyTalk пропонує переклад одним дотиком у 36 мовах (плюс автоматичний переклад Pro), HD голосові та відеодзвінки з відтворення дзвінків, а також синхронізацію між пристроями на iOS та Android.",
    "badge": "iOS · Android · 36 мов",
    "heroTitle": "Чат і дзвінки будь-якою мовою",
    "heroSubtitle": "Пишіть або розмовляйте рідною мовою — перекладайте повідомлення в чаті одним дотиком (або автоматично з Pro) та підключайтеся до HD голосових та відеодзвонків.",
    "shareButton": "Копіювати посилання",
    "shareCopied": "Посилання-запрошення скопійовано! Надішліть його другу.",
    "demoHeading": "Попередній перегляд чату з перекладом",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Синхронізація додатків",
    "videoDemoCaption": "Перегляньте демонстрацію перекладеного чату та HD відеодзвінка",
    "callBarLabel": "🎙️ HD Голосовий та відеодзвінок · Запис та відтворення",
    "featuresTitle": "Чому LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Переклад чату на 36 мовах",
        "body": "Переклад одним дотиком для текстових та голосових повідомлень у 36 мовах, включаючи Корейську, Англійську, Індонезійську, Японську, Китайську, В’єтнамську та Іспанську — плюс автоматичний переклад з Pro."
      },
      {
        "icon": "📞",
        "title": "HD голосові та відеодзвінки",
        "body": "Індивідуальні та групові голосові й відеодзвінки з низькою затримкою на базі адаптивного WebRTC."
      },
      {
        "icon": "🎙️",
        "title": "Запис та відтворення дзвінків",
        "body": "Перегляньте важливі записи голосових та відеодзвонків безпосередньо в чаті з вбудованими елементами керування відтворенням та завантаженням."
      },
      {
        "icon": "🔎",
        "title": "Підключення за @UserID або контактами",
        "body": "Легко знаходьте друзів з усього світу за @UserID або синхронізуйте телефонні контакти в один дотик."
      },
      {
        "icon": "📱",
        "title": "Синхронізація телефону та планшета",
        "body": "Залишайтеся в мережі одночасно на смартфоні та планшеті з миттєвими push-сповіщеннями."
      },
      {
        "icon": "🛡️",
        "title": "Конфіденційність і безпека понад усе",
        "body": "Блокування, скарги, керування згодою GDPR та повне керування акаунтом і даними прямо в додатку."
      }
    ],
    "faqTitle": "Часті запитання",
    "faqs": [
      {
        "q": "Чи безкоштовний LidyTalk?",
        "a": "Так. LidyTalk можна безкоштовно завантажити та використовувати на iPhone, iPad та Android для перекладеного обміну повідомленнями одним дотиком, голосових та відеодзвонків."
      },
      {
        "q": "Які мови підтримує LidyTalk?",
        "a": "LidyTalk підтримує 36 мов, зокрема англійську, корейську, японську, китайську, іспанську, французьку, німецьку, португальську, в'єтнамську, тайську, індонезійську, філіппінську, гінді, арабську, італійську, російську, турецьку, нідерландську, польську, українську та інші."
      },
      {
        "q": "Як спілкуватися з другом в іншій країні?",
        "a": "Поділіться посиланням вашого запрошення LidyTalk або @UserID. Після того, як обидва встановили LidyTalk, ви можете перекладати повідомлення на обрану кожним з вас мову одним дотиком (або автоматично з Pro)."
      }
    ],
    "downloadTitle": "Почніть спілкуватися без кордонів",
    "getItOn": "Завантажити в",
    "inviteTitle": "Вас запрошено до LidyTalk",
    "inviteSubtitle": "Завантажте LidyTalk безкоштовно та чатуйте рідною мовою з перекладом одним дотиком (плюс автоматичний переклад Pro) та HD голосовими/відеодзвонками.",
    "inviteWithUser": "Запрошення від @{user}",
    "inviteSteps": [
      "Встановіть LidyTalk з App Store або Google Play.",
      "Зареєструйтеся за лічені секунди та знайдіть @{user} у розділі «Додати друга».",
      "Почніть чатуйте з перекладом одним дотиком та HD голосовими та відеодзвонками у вашій мові."
    ],
    "privacyKoLabel": "Політика конфіденційності (KR)",
    "privacyEnLabel": "Політика конфіденційності (EN)",
    "deleteAccountLabel": "Видалити акаунт",
    "inviteLinkLabel": "Запросити"
  },
  "ms": {
    "lang": "ms",
    "nativeLabel": "Bahasa Melayu",
    "ogLocale": "ms_MY",
    "seoTitle": "LidyTalk - Menerjemah Sembang Multibahasa, Aplikasi Panggilan Suara & Video",
    "seoDescription": "Sembang dan panggil merentasi halangan bahasa secara percuma. LidyTalk menawarkan terjemahan satu ketikan dalam 36 bahasa (plus auto-terjemah Pro), panggilan suara dan video HD dengan main balik panggilan, dan sinkronisasi pelbagai peranti pada iOS dan Android.",
    "badge": "iOS · Android · 36 Bahasa",
    "heroTitle": "Sembang & Panggilan Merentas Bahasa",
    "heroSubtitle": "Mengetik atau bercakap dalam bahasa ibu anda—terjemahkan mesej dalam sembang dengan satu ketikan (atau secara automatik dengan Pro) dan hubungi panggilan suara & video HD.",
    "shareButton": "Salin Pautan Jemputan",
    "shareCopied": "Pautan jemputan disalin! Hantar kepada rakan anda.",
    "demoHeading": "Paparan Terjemahan Sembang",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sinkronisasi Aplikasi",
    "videoDemoCaption": "Tonton demo terjemahan sembang & video HD",
    "callBarLabel": "🎙️ Panggilan Suara & Video HD · Pemuatan & Mainan Semula",
    "featuresTitle": "Mengapa LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Terjemahan Sembang 36 Bahasa",
        "body": "Terjemahan satu ketikan untuk mesej teks dan suara dalam 36 bahasa termasuk Korea, Bahasa Inggeris, Bahasa Melayu, Jepun, Bahasa Cina, Vietnam, dan Sepanyol—plus auto-terjemah dengan Pro."
      },
      {
        "icon": "📞",
        "title": "Panggilan Suara & Video HD",
        "body": "Panggilan suara/video satu-dengan-satu dan kumpulan berlatensi rendah yang dikuasakan oleh penstriman WebRTC adaptif."
      },
      {
        "icon": "🎙️",
        "title": "Pemuatan & Mainan Semula Panggilan",
        "body": "Tinjau pendaftaran panggilan suara dan video penting secara terus dalam sembang dengan kawalan pemain terbina dalam dan muat turun."
      },
      {
        "icon": "🔎",
        "title": "Sambung melalui @UserID atau Kenalan",
        "body": "Cari rakan antarabangsa dengan mudah menggunakan @UserID atau segerakkan kenalan telefon dengan satu ketikan."
      },
      {
        "icon": "📱",
        "title": "Penyegerakan Telefon & Tablet",
        "body": "Kekal log masuk pada telefon pintar dan tablet secara serentak dengan pemberitahuan tolak segera."
      },
      {
        "icon": "🛡️",
        "title": "Privasi & Keselamatan Diutamakan",
        "body": "Sekat, laporkan, kawalan persetujuan GDPR serta pengurusan akaun dan data penuh terbina dalam aplikasi."
      }
    ],
    "faqTitle": "Soalan Lazim",
    "faqs": [
      {
        "q": "Adakah LidyTalk percuma untuk digunakan?",
        "a": "Ya. LidyTalk percuma untuk anda muat turun dan gunakan pada iPhone, iPad, dan Android untuk terjemahan satu ketikan mesej, panggilan suara, dan panggilan video."
      },
      {
        "q": "Apakah bahasa yang disokong oleh LidyTalk?",
        "a": "LidyTalk menyokong 36 bahasa termasuk Bahasa Inggeris, Korea, Jepun, Cina, Sepanyol, Perancis, Jerman, Portugis, Vietnam, Thai, Indonesia, Filipina, Hindi, Arab, Itali, Rusia, Turki, Belanda, Poland, Ukraine dan banyak lagi."
      },
      {
        "q": "Bagaimanakah cara bersembang dengan rakan di negara lain?",
        "a": "Kongsikan pautan jemputan LidyTalk anda atau @UserID. Setelah kedua-dua anda memasang LidyTalk, anda boleh menerjemahkan mesej ke bahasa pilihan setiap orang dengan satu ketikan (atau secara automatik dengan Pro)."
      }
    ],
    "downloadTitle": "Mula Berbual Tanpa Sempadan",
    "getItOn": "Muat turun di",
    "inviteTitle": "Anda Dijemput ke LidyTalk",
    "inviteSubtitle": "Muat turun LidyTalk secara percuma dan sembang dalam bahasa anda dengan terjemahan satu ketikan (plus auto-terjemah Pro) dan panggilan suara/video HD.",
    "inviteWithUser": "Dijemput oleh @{user}",
    "inviteSteps": [
      "Pasang LidyTalk daripada App Store atau Google Play.",
      "Daftar dalam beberapa saat dan cari @{user} dalam Tambah Rakan.",
      "Mulai sembang dengan terjemahan satu ketikan dan panggilan suara & video HD dalam bahasa anda."
    ],
    "privacyKoLabel": "Dasar Privasi (KR)",
    "privacyEnLabel": "Dasar Privasi (EN)",
    "deleteAccountLabel": "Padam Akaun",
    "inviteLinkLabel": "Jemput"
  },
  "sv": {
    "lang": "sv",
    "nativeLabel": "Svenska",
    "ogLocale": "sv_SE",
    "seoTitle": "LidyTalk - Flerspråkig Chattöversättning, Röst- och Videokall App",
    "seoDescription": "Chatta och ring över språkbarriärer gratis. LidyTalk erbjuder översättning med ett knapptryck i 36 språk (plus Pro auto-översättning), HD-röst- och videokall med samtalsuppspelning och synkronisering över flera enheter på iOS och Android.",
    "badge": "iOS · Android · 36 språk",
    "heroTitle": "Chatta & ring på alla språk",
    "heroSubtitle": "Skriv eller prata på ditt modersmål—översätt meddelanden i chatt med ett knapptryck (eller automatiskt med Pro) och anslut med HD-röst- och videokall.",
    "shareButton": "Kopiera inbjudningslänk",
    "shareCopied": "Inbjudningslänk kopierad! Skicka den till en vän.",
    "demoHeading": "Chattöversättningsförhandsvisning",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) App Synkronisering",
    "videoDemoCaption": "Titta på den översatta chatt- och HD-videokallförhandsvisningen",
    "callBarLabel": "🎙️ HD-Röst- och Videokall · Inspelning och Uppspelning",
    "featuresTitle": "Varför LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Språk Flerspråkig Chattöversättning",
        "body": "Översättning med ett knapptryck för text- och röstmeddelanden i 36 språk inklusive koreanska, engelska, indonesiska, japanska, kinesiska, vietnamesiska och spanska—plus auto-översättning med Pro."
      },
      {
        "icon": "📞",
        "title": "HD-röst- & videosamtal",
        "body": "Enskilda samtal och gruppsamtal med låg fördröjning via adaptiv WebRTC-strömning."
      },
      {
        "icon": "🎙️",
        "title": "Samtalsinspelning och Uppspelning",
        "body": "Granska viktiga röst- och videokallinspelningar direkt i chatt med inbyggda spelkontroller och nedladdningar."
      },
      {
        "icon": "🔎",
        "title": "Anslut via @UserID eller kontakter",
        "body": "Hitta internationella vänner smidigt med @UserID eller synka telefonens kontakter med ett tryck."
      },
      {
        "icon": "📱",
        "title": "Synk mellan mobil & surfplatta",
        "body": "Var inloggad på både mobil och surfplatta samtidigt med omedelbara push-aviseringar."
      },
      {
        "icon": "🛡️",
        "title": "Integritet & säkerhet först",
        "body": "Blockera, rapportera, GDPR-samtycke och fullständig hantering av konto och data direkt i appen."
      }
    ],
    "faqTitle": "Vanliga frågor",
    "faqs": [
      {
        "q": "Är LidyTalk gratis att använda?",
        "a": "Ja. LidyTalk är gratis att ladda ner och använda på iPhone, iPad och Android för översättning med ett knapptryck av meddelanden, röstsamtal och videosamtal."
      },
      {
        "q": "Vilka språk stöder LidyTalk?",
        "a": "LidyTalk stöder 36 språk inklusive engelska, koreanska, japanska, kinesiska, spanska, franska, tyska, portugisiska, vietnamesiska, thailändska, indonesiska, filippinska, hindi, arabiska, italienska, ryska, turkiska, nederländska, polska, ukrainska med flera."
      },
      {
        "q": "Hur chattar jag med en vän i ett annat land?",
        "a": "Dela din LidyTalk inbjudningslänk eller @UserID. När båda har installerat LidyTalk kan du översätta meddelanden till varandras föredragna språk med ett knapptryck (eller automatiskt med Pro)."
      }
    ],
    "downloadTitle": "Börja prata utan gränser",
    "getItOn": "Ladda ner på",
    "inviteTitle": "Du är inbjuden till LidyTalk",
    "inviteSubtitle": "Ladda ner LidyTalk gratis och chatta på ditt eget språk med översättning med ett knapptryck (plus Pro auto-översättning) och HD-röst- och videokall.",
    "inviteWithUser": "Inbjuden av @{user}",
    "inviteSteps": [
      "Installera LidyTalk från App Store eller Google Play.",
      "Registrera dig på några sekunder och sök efter @{user} under Lägg till vän.",
      "Börja chatta med översättning med ett knapptryck och HD-röst- och videokall på ditt språk."
    ],
    "privacyKoLabel": "Integritetspolicy (KR)",
    "privacyEnLabel": "Integritetspolicy (EN)",
    "deleteAccountLabel": "Radera konto",
    "inviteLinkLabel": "Bjud in"
  },
  "da": {
    "lang": "da",
    "nativeLabel": "Dansk",
    "ogLocale": "da_DK",
    "seoTitle": "LidyTalk - Flerspråklig Chat Translation, Stemme- og Videoopkald App",
    "seoDescription": "Chat og opkald på tværs af sprogbarrierer gratis. LidyTalk tilbyder one-tap oversættelse i 36 sprog (plus Pro auto-oversættelse), HD stemmekald og videoopkald med opkaldsoptagelse og afspilning, og multi-enheds synkronisering på iOS og Android.",
    "badge": "iOS · Android · 36 sprog",
    "heroTitle": "Chat & ring på alle sprog",
    "heroSubtitle": "Skriv eller tal på dit modersmål—oversæt beskeder i chat med et enkelt tryk (eller automatisk med Pro) og forbind med HD stemme- og videoopkald.",
    "shareButton": "Kopiér invitationslink",
    "shareCopied": "Invitationslink kopieret! Send det til en ven.",
    "demoHeading": "Chat Oversættelses Prøve",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) App Synkronisering",
    "videoDemoCaption": "Se oversat chat og HD videoopkald demo",
    "callBarLabel": "🎙️ HD Stemme- og Videoopkald · Optagelse og Afspilning",
    "featuresTitle": "Hvorfor LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Sprog Chat Oversættelse",
        "body": "Et tryk oversættelse for tekst og tale beskeder i 36 sprog herunder koreansk, engelsk, indonesisk, japansk, kinesisk, vietnamesisk og spansk—plus auto-oversættelse med Pro."
      },
      {
        "icon": "📞",
        "title": "HD-tale- & videoopkald",
        "body": "En-til-en- og gruppeopkald med lav latenstid drevet af adaptiv WebRTC-streaming."
      },
      {
        "icon": "🎙️",
        "title": "Opkaldsoptagelse og Afspilning",
        "body": "Gennemse vigtige stemme- og videoopkaldsoptagelser direkte i chat med indbyggede afspilningskontroller og downloads."
      },
      {
        "icon": "🔎",
        "title": "Forbind via @UserID eller kontakter",
        "body": "Find nemt internationale venner med @UserID, eller synkroniser telefonkontakter med ét tryk."
      },
      {
        "icon": "📱",
        "title": "Mobil- & tabletsynkronisering",
        "body": "Forbliv logget ind på både smartphone og tablet samtidigt med øjeblikkelige push-notifikationer."
      },
      {
        "icon": "🛡️",
        "title": "Privatliv & sikkerhed først",
        "body": "Blokering, rapportering, GDPR-samtykkestyring samt fuld konto- og datahåndtering direkte i appen."
      }
    ],
    "faqTitle": "Ofte stillede spørgsmål",
    "faqs": [
      {
        "q": "Er LidyTalk gratis at bruge?",
        "a": "Ja. LidyTalk er gratis at downloade og bruge på iPhone, iPad og Android til et tryk oversatte beskeder, stemmeopkald og videoopkald."
      },
      {
        "q": "Hvilke sprog understøtter LidyTalk?",
        "a": "LidyTalk understøtter 36 sprog inklusive engelsk, koreansk, japansk, kinesisk, spansk, fransk, tysk, portugisisk, vietnamesisk, thai, indonesisk, filippinsk, hindi, arabisk, italiensk, russisk, tyrkisk, hollandsk, polsk, ukrainsk m.fl."
      },
      {
        "q": "Hvordan chatter jeg med en ven i et andet land?",
        "a": "Del dit LidyTalk invitation link eller @UserID. Når begge har installeret LidyTalk, kan du oversætte beskeder til hver persons foretrukne sprog med et tryk (eller automatisk med Pro)."
      }
    ],
    "downloadTitle": "Begynd at tale uden grænser",
    "getItOn": "Hent på",
    "inviteTitle": "Du er inviteret til LidyTalk",
    "inviteSubtitle": "Download LidyTalk gratis og chat i dit eget sprog med et tryk oversættelse (plus Pro auto-oversættelse) og HD stemme/videoopkald.",
    "inviteWithUser": "Inviteret af @{user}",
    "inviteSteps": [
      "Installer LidyTalk fra App Store eller Google Play.",
      "Tilmeld dig på få sekunder og søg efter @{user} under Tilføj ven.",
      "Start chat med et tryk oversættelse og HD stemme- og videoopkald i dit sprog."
    ],
    "privacyKoLabel": "Privatlivspolitik (KR)",
    "privacyEnLabel": "Privatlivspolitik (EN)",
    "deleteAccountLabel": "Slet konto",
    "inviteLinkLabel": "Inviter"
  },
  "no": {
    "lang": "no",
    "nativeLabel": "Norsk",
    "ogLocale": "nb_NO",
    "seoTitle": "LidyTalk - Flerspråklig Chat Oversettelse, Stemme- og Videoanrop App",
    "seoDescription": "Chatte og ring over språkbarrierer gratis. LidyTalk tilbyr oversettelse med ett trykk i 36 språk (pluss Pro auto-oversettelse), HD stemmekall og -videoanrop med anropsopptak og -avspilling, og flerenhets synkronisering på iOS og Android.",
    "badge": "iOS · Android · 36 språk",
    "heroTitle": "Chat & ring på alle språk",
    "heroSubtitle": "Skriv eller snakk på ditt eget språk—oversett meldinger i chatten med ett trykk (eller automatisk med Pro) og koble deg til HD stemmekall og -videoanrop.",
    "shareButton": "Kopier invitasjonslenke",
    "shareCopied": "Invitasjonslenke kopiert! Send den til en venn.",
    "demoHeading": "Chat Oversettelses Forhåndsvisning",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) App Synkronisering",
    "videoDemoCaption": "Se demonstrasjon av oversettet chat og HD videoanrop",
    "callBarLabel": "🎙️ HD Stemmekall · Opptak og Avspilling",
    "featuresTitle": "Hvorfor LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Språks Chat Oversettelse",
        "body": "Oversettelse med ett trykk for tekst- og stemmeldinger i 36 språk inkludert koreansk, engelsk, indonesisk, japansk, kinesisk, vietnamesisk og spansk—pluss auto-oversettelse med Pro."
      },
      {
        "icon": "📞",
        "title": "HD-tale- & videosamtaler",
        "body": "En-til-en- og gruppesamtaler med lav forsinkelse drevet av adaptiv WebRTC-strømming."
      },
      {
        "icon": "🎙️",
        "title": "Anropsopptak og -avspilling",
        "body": "Gjennomsøk viktige stemme- og videoanrop direkte i chatten med innebygde avspillingskontroller og nedlastinger."
      },
      {
        "icon": "🔎",
        "title": "Koble til med @UserID eller kontakter",
        "body": "Finn internasjonale venner enkelt via @UserID eller synkroniser telefonkontakter med ett trykk."
      },
      {
        "icon": "📱",
        "title": "Mobil- & nettbrettsynkronisering",
        "body": "Vær pålogget på både smarttelefon og nettbrett samtidig med øyeblikkelige push-varsler."
      },
      {
        "icon": "🛡️",
        "title": "Personvern & sikkerhet først",
        "body": "Blokkering, rapportering, GDPR-samtykkekontroller og full konto- og datahåndtering innebygd i appen."
      }
    ],
    "faqTitle": "Ofte stilte spørsmål",
    "faqs": [
      {
        "q": "Er LidyTalk gratis å bruke?",
        "a": "Ja. LidyTalk er gratis å laste ned og bruke på iPhone, iPad og Android for oversettelse med ett trykk av meldinger, stemmekall og videoanrop."
      },
      {
        "q": "Hvilke språk støtter LidyTalk?",
        "a": "LidyTalk støtter 36 språk inkludert engelsk, koreansk, japansk, kinesisk, spansk, fransk, tysk, portugisisk, vietnamesisk, thai, indonesisk, filippinsk, hindi, arabisk, italiensk, russisk, tyrkisk, nederlandsk, polsk, ukrainsk og flere."
      },
      {
        "q": "Hvordan chatter jeg med en venn i et annet land?",
        "a": "Del din LidyTalk invitasjonslenke eller @UserID. Når begge har installert LidyTalk, kan du oversette meldinger til hver person sitt foretrukne språk med ett trykk (eller automatisk med Pro)."
      }
    ],
    "downloadTitle": "Begynn å snakke uten grenser",
    "getItOn": "Last ned på",
    "inviteTitle": "Du er invitert til LidyTalk",
    "inviteSubtitle": "Last ned LidyTalk gratis og chatte på ditt eget språk med oversettelse med ett trykk (pluss Pro auto-oversettelse) og HD stemme-/videoanrop.",
    "inviteWithUser": "Invitert av @{user}",
    "inviteSteps": [
      "Installer LidyTalk fra App Store eller Google Play.",
      "Registrer deg på sekunder og søk etter @{user} under Legg til venn.",
      "Start chatte med oversettelse med ett trykk og HD stemme- og videoanrop på ditt språk."
    ],
    "privacyKoLabel": "Personvernerklæring (KR)",
    "privacyEnLabel": "Personvernerklæring (EN)",
    "deleteAccountLabel": "Slett konto",
    "inviteLinkLabel": "Inviter"
  },
  "fi": {
    "lang": "fi",
    "nativeLabel": "Suomi",
    "ogLocale": "fi_FI",
    "seoTitle": "LidyTalk - Monikielinen Chat-Käännös, Ääni- ja Videopuhelu Sovellus",
    "seoDescription": "Chattaa ja puheluita kielimuurien yli ilmaiseksi. LidyTalk tarjoaa yhden napin käännöksen 36 kielelle (plus Pro automaattinen käännös), HD ääni- ja videopuhelut sekä useiden laitteiden synkronoinnin iOS:llä ja Androidilla.",
    "badge": "iOS · Android · 36 kieltä",
    "heroTitle": "Keskustele & soita kaikilla kielillä",
    "heroSubtitle": "Kirjoita tai puhu omalla kielelläsi—käännä viestit chatissa yhdellä napilla (tai automaattisesti Pro:lla) ja yhdistä HD ääni- ja videopuheluiden avulla.",
    "shareButton": "Kopioi kutsulinkki",
    "shareCopied": "Kutsulinkki kopioitu! Lähetä se ystävällesi.",
    "demoHeading": "Chat-Käännöksen Esikatselu",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sovelluksen Synkronointi",
    "videoDemoCaption": "Katso käännetyn chatin ja HD videopuhelun demo",
    "callBarLabel": "🎙️ HD Ääni- ja Videopuhelu · Nauhoitus ja Toisto",
    "featuresTitle": "Miksi LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Kielinen Chat-Käännös",
        "body": "Yhden napin käännös tekstiviesteille ja ääniviesteille 36 kielelle, mukaan lukien koreaksi, englanniksi, indonesiaksi, japaniksi, kiinaksi, vietnamiksi ja espanjaksi—plus automaattinen käännös Pro:lla."
      },
      {
        "icon": "📞",
        "title": "HD-ääni- & videopuhelut",
        "body": "Matalan viiveen kahdenkeskiset ja ryhmien ääni-/videopuhelut mukautuvalla WebRTC-suoratoistolla."
      },
      {
        "icon": "🎙️",
        "title": "Puhelun Nauhoitus ja Toisto",
        "body": "Tarkastele tärkeitä äänipuhelu- ja videopuhelunauhoituksia chatissa sisäänrakennettujen toisto-ohjaimien ja latausten avulla."
      },
      {
        "icon": "🔎",
        "title": "Yhdistä @UserID:llä tai yhteystiedoilla",
        "body": "Löydä kansainväliset ystävät vaivattomasti @UserID:llä tai synkronoi puhelimen yhteystiedot yhdellä napautuksella."
      },
      {
        "icon": "📱",
        "title": "Puhelimen & tabletin synkronointi",
        "body": "Pysy kirjautuneena sekä älypuhelimella että tabletilla samanaikaisesti välittömillä push-ilmoituksilla."
      },
      {
        "icon": "🛡️",
        "title": "Tietosuoja & turvallisuus etusijalla",
        "body": "Estot, ilmoitukset, GDPR-suostumusasetukset ja kattava tilin ja tietojen hallinta suoraan sovelluksessa."
      }
    ],
    "faqTitle": "Usein kysytyt kysymykset",
    "faqs": [
      {
        "q": "Onko LidyTalk ilmainen käyttää?",
        "a": "Kyllä. LidyTalk on ladattavissa ja käytettävissä ilmaiseksi iPhoneille, iPadille ja Androidille yhden napin käännetyn viestinnän, äänipuheluiden ja videopuheluiden avulla."
      },
      {
        "q": "Mitä kieliä LidyTalk tukee?",
        "a": "LidyTalk tukee 36 kieltä, mukaan lukien englanti, korea, japani, kiina, espanja, ranska, saksa, portugali, vietnam, thai, indonesia, filipino, hindi, arabia, italia, venäjä, turkki, hollanti, puola, ukraina ja monet muut."
      },
      {
        "q": "Miten keskustelen toisessa maassa olevan ystävän kanssa?",
        "a": "Jaa LidyTalk kutsumislankusi tai @UserID. Kun molemmat olette asentaneet LidyTalkin, voitte kääntää viestit toistenne suosituimmalla kielellä yhdellä napilla (tai automaattisesti Pro:lla)."
      }
    ],
    "downloadTitle": "Aloita puhuminen ilman rajoja",
    "getItOn": "Lataa palvelusta",
    "inviteTitle": "Sinut on kutsuttu LidyTalkiin",
    "inviteSubtitle": "Lataa LidyTalk ilmaiseksi ja chattaa omalla kielelläsi yhden napin käännöksen (plus Pro automaattinen käännös) ja HD ääni- ja videopuheluiden avulla.",
    "inviteWithUser": "Kutsuja: @{user}",
    "inviteSteps": [
      "Asenna LidyTalk App Storesta tai Google Playsta.",
      "Rekisteröidy sekunneissa ja hae @{user} kohdassa Lisää ystävä.",
      "Aloita chattaaminen yhden napin käännöksellä ja HD ääni- ja videopuheluilla omalla kielelläsi."
    ],
    "privacyKoLabel": "Tietosuojakäytäntö (KR)",
    "privacyEnLabel": "Tietosuojakäytäntö (EN)",
    "deleteAccountLabel": "Poista tili",
    "inviteLinkLabel": "Kutsu"
  },
  "cs": {
    "lang": "cs",
    "nativeLabel": "Čeština",
    "ogLocale": "cs_CZ",
    "seoTitle": "LidyTalk - Multijazykové Překlady Chatů, Hlasové a Video Hovorové Aplikace",
    "seoDescription": "Chatujte a hovořte přes jazykové bariéry zdarma. LidyTalk nabízí překlad jedním klepnutím do 36 jazyků (plus automatický překlad Pro), HD hlasové a video hovory s přehráváním hovorů a synchronizaci na více zařízeních pro iOS a Android.",
    "badge": "iOS · Android · 36 jazyků",
    "heroTitle": "Chatujte a volejte v jakémkoli jazyce",
    "heroSubtitle": "Pište nebo mluvte ve svém rodném jazyce—překládejte zprávy v chatu jedním klepnutím (nebo automaticky s Pro) a připojte se k HD hlasovým a video hovorům.",
    "shareButton": "Kopírovat odkaz pozvánky",
    "shareCopied": "Odkaz pozvánky zkopírován! Pošlete ho příteli.",
    "demoHeading": "Předvedení Překladu Chatů",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Synchronizace Aplikace",
    "videoDemoCaption": "Sledujte ukázku překládaného chatu a HD video hovoru",
    "callBarLabel": "🎙️ HD Hlasový a Video Hovor · Nahrávání a Přehrávání",
    "featuresTitle": "Proč LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Překlady Chatů do 36 Jazyků",
        "body": "Překlad jedním klepnutím pro textové a hlasové zprávy v 36 jazycích, včetně korejského, anglického, indonéského, japonského, čínského, vietnamového a španělského—plus automatický překlad s Pro."
      },
      {
        "icon": "📞",
        "title": "HD hlasové a videohovory",
        "body": "Individuální i skupinové hlasové a videohovory s nízkou latencí díky adaptivnímu streamování WebRTC."
      },
      {
        "icon": "🎙️",
        "title": "Nahrávání a Přehrávání Hovorů",
        "body": "Prohlédněte si důležité nahrávky hlasových a video hovorů přímo v chatu s vestavěnými ovládacími prvky přehrávání a stahováním."
      },
      {
        "icon": "🔎",
        "title": "Spojte se přes @UserID nebo kontakty",
        "body": "Snadno najděte přátele ze zahraničí pomocí @UserID nebo synchronizujte telefonní kontakty jedním klepnutím."
      },
      {
        "icon": "📱",
        "title": "Synchronizace telefonu a tabletu",
        "body": "Zůstaňte přihlášeni na chytrém telefonu i tabletu současně s okamžitými push oznámeními."
      },
      {
        "icon": "🛡️",
        "title": "Soukromí a bezpečnost na prvním místě",
        "body": "Blokování, nahlašování, správa souhlasu GDPR a kompletní správa účtu i dat přímo v aplikaci."
      }
    ],
    "faqTitle": "Často kladené otázky",
    "faqs": [
      {
        "q": "Je používání LidyTalk zdarma?",
        "a": "Ano. LidyTalk je zdarma ke stažení a používání na iPhone, iPad a Android pro překládané zprávy jedním klepnutím, hlasové hovory a video hovory."
      },
      {
        "q": "Které jazyky LidyTalk podporuje?",
        "a": "LidyTalk podporuje 36 jazyků včetně angličtiny, korejštiny, japonštiny, čínštiny, španělštiny, francouzštiny, němčiny, portugalštiny, vietnamštiny, thajštiny, indonéštiny, filipínštiny, hindštiny, arabštiny, italštiny, ruštiny, turečtiny, nizozemštiny, polštiny, ukrajinštiny a dalších."
      },
      {
        "q": "Jak mohu chatovat s přítelem v jiné zemi?",
        "a": "Sdílejte odkaz svého LidyTalk účtu nebo @UserID. Jakmile oba nainstalujete LidyTalk, můžete překládat zprávy do preferovaného jazyka každého z vás jedním klepnutím (nebo automaticky s Pro)."
      }
    ],
    "downloadTitle": "Začněte mluvit bez hranic",
    "getItOn": "Stáhnout na",
    "inviteTitle": "Jste pozváni na LidyTalk",
    "inviteSubtitle": "Stáhněte si LidyTalk zdarma a chatujte ve svém jazyce s jedním klepnutím na překlad (plus automatický překlad Pro) a HD hlasovými a video hovory.",
    "inviteWithUser": "Pozval(a) vás @{user}",
    "inviteSteps": [
      "Nainstalujte si LidyTalk z App Store nebo Google Play.",
      "Zaregistrujte se během chvilky a v Přidat přítele vyhledejte @{user}.",
      "Začněte chatovat s jedním klepnutím na překlad a HD hlasovými a video hovory ve vašem jazyce."
    ],
    "privacyKoLabel": "Zásady ochrany soukromí (KR)",
    "privacyEnLabel": "Zásady ochrany soukromí (EN)",
    "deleteAccountLabel": "Smazat účet",
    "inviteLinkLabel": "Pozvat"
  },
  "ro": {
    "lang": "ro",
    "nativeLabel": "Română",
    "ogLocale": "ro_RO",
    "seoTitle": "LidyTalk - Traducare Mesaje Multilingve, Apeluri Voce și Video",
    "seoDescription": "Chat și apeluri peste barierele lingvistice gratuit. LidyTalk oferă traducere cu un singur clic în 36 de limbi (plus traducere automată Pro), apeluri voce și video HD cu înregistrare și redare, și sincronizare multi-dispozitiv pe iOS și Android.",
    "badge": "iOS · Android · 36 de limbi",
    "heroTitle": "Chat și apeluri în orice limbă",
    "heroSubtitle": "Scrieți sau vorbiți în limba dvs. nativă—traduceți mesaje în chat cu un singur clic (sau automat cu Pro) și conectați-vă cu apeluri voce și video HD.",
    "shareButton": "Copiază linkul de invitație",
    "shareCopied": "Linkul de invitație a fost copiat! Trimite-l unui prieten.",
    "demoHeading": "Prezentare Chat Traducere",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sincronizare Aplicație",
    "videoDemoCaption": "Urmăriți demo-ul de chat tradus și apel video HD",
    "callBarLabel": "🎙️ Apel Voce și Video HD · Înregistrare și Redare",
    "featuresTitle": "De ce LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Traducere Chat în 36 de Limbi",
        "body": "Traducere cu un singur clic pentru mesaje text și vocale în 36 de limbi, inclusiv coreeană, engleză, indoneziană, japoneză, chineză, vietnameză și spaniolă—plus traducere automată cu Pro."
      },
      {
        "icon": "📞",
        "title": "Apeluri vocale și video HD",
        "body": "Apeluri vocale și video unu-la-unu și de grup cu latență redusă, bazate pe streaming WebRTC adaptiv."
      },
      {
        "icon": "🎙️",
        "title": "Înregistrare și Redare Apeluri",
        "body": "Revizuiți înregistrările apelurilor vocale și video importante direct în chat cu controalele de redare încorporate și descărcări."
      },
      {
        "icon": "🔎",
        "title": "Conectare prin @UserID sau Contacte",
        "body": "Găsește ușor prieteni internaționali după @UserID sau sincronizează contactele din telefon cu o singură atingere."
      },
      {
        "icon": "📱",
        "title": "Sincronizare telefon și tabletă",
        "body": "Rămâi conectat simultan pe smartphone și tabletă, cu notificări push instantanee."
      },
      {
        "icon": "🛡️",
        "title": "Confidențialitate și siguranță pe primul loc",
        "body": "Blocare, raportare, controale de consimțământ GDPR și gestionare completă a contului și datelor direct în aplicație."
      }
    ],
    "faqTitle": "Întrebări frecvente",
    "faqs": [
      {
        "q": "Este LidyTalk gratuit?",
        "a": "Da. LidyTalk este gratuit de descărcat și utilizat pe iPhone, iPad și Android pentru traducere cu un singur clic a mesajelor, apeluri vocale și apeluri video."
      },
      {
        "q": "Ce limbi acceptă LidyTalk?",
        "a": "LidyTalk acceptă 36 de limbi, inclusiv engleză, coreeană, japoneză, chineză, spaniolă, franceză, germană, portugheză, vietnameză, thailandeză, indoneziană, filipineză, hindi, arabă, italiană, rusă, turcă, olandeză, poloneză, ucraineană și altele."
      },
      {
        "q": "Cum vorbesc cu un prieten din altă țară?",
        "a": "Împărtășiți link-ul dvs. de invitație LidyTalk sau @UserID. Odată ce amândoi instalați LidyTalk, puteți traduce mesaje în limba preferată a fiecăruia cu un singur clic (sau automat cu Pro)."
      }
    ],
    "downloadTitle": "Începe să vorbești fără granițe",
    "getItOn": "Descarcă de pe",
    "inviteTitle": "Ești invitat pe LidyTalk",
    "inviteSubtitle": "Descărcați LidyTalk gratuit și chattați în propria dvs. limbă cu traducere cu un singur clic (plus traducere automată Pro) și apeluri voce/video HD.",
    "inviteWithUser": "Invitat de @{user}",
    "inviteSteps": [
      "Instalează LidyTalk din App Store sau Google Play.",
      "Înregistrează-te în câteva secunde și caută @{user} în Adaugă prieten.",
      "Începeți să chattați cu traducere cu un singur clic și apeluri voce și video HD în limba dvs."
    ],
    "privacyKoLabel": "Politica de confidențialitate (KR)",
    "privacyEnLabel": "Politica de confidențialitate (EN)",
    "deleteAccountLabel": "Șterge contul",
    "inviteLinkLabel": "Invită"
  },
  "hu": {
    "lang": "hu",
    "nativeLabel": "Magyar",
    "ogLocale": "hu_HU",
    "seoTitle": "LidyTalk - Többnyelvű Csevegés, Hang és Videó Hívások Alkalmazása",
    "seoDescription": "Csevegjen és hívjon több nyelvi akadályt leküzdve ingyen. A LidyTalk egy-kattintós fordítást kínál 36 nyelven (plusz Pro automatikus fordítás), HD hang- és videohívásokat hangfelvétel és lejátszással, valamint többeszköz-szinkronzást iOS-en és Androidon.",
    "badge": "iOS · Android · 36 nyelv",
    "heroTitle": "Csevegés és hívás bármilyen nyelven",
    "heroSubtitle": "Írjon vagy beszéljen a nyelvében – váltsa le a üzeneteket egy kattintással (vagy automatikusan a Proval) és kapcsoljon HD hang- és videohívásokkal.",
    "shareButton": "Meghívó link másolása",
    "shareCopied": "Meghívó link másolva! Küldje el egy ismerősének.",
    "demoHeading": "Csevegés Fordítás Előzetes",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Alkalmazás Szinkronizálása",
    "videoDemoCaption": "Nézze meg a fordított csevegés és HD videohívás előzetét",
    "callBarLabel": "🎙️ HD Hang és Videó Hívás · Felvétel és Lejátszás",
    "featuresTitle": "Miért a LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36 Nyelvű Csevegés Fordítása",
        "body": "Egy kattintós fordítás szöveges és hangüzenetekhez 36 nyelven, beleértve a koreai, angol, indonéz, japán, kínai, vietnámi és spanyol nyelvet – plusz automatikus fordítás a Proval."
      },
      {
        "icon": "📞",
        "title": "HD hang- és videohívások",
        "body": "Alacsony késleltetésű egyéni és csoportos hang-/videohívások adaptív WebRTC adatfolyammal."
      },
      {
        "icon": "🎙️",
        "title": "Hangfelvétel és Lejátszás",
        "body": "Nézze át fontos hang- és videohívások felvételét közvetlenül a csevegésben beépített lejátszókontrollokkal és letöltésekkel."
      },
      {
        "icon": "🔎",
        "title": "Kapcsolódás @UserID vagy névjegyek alapján",
        "body": "Találjon meg külföldi ismerősöket könnyedén @UserID alapján, vagy szinkronizálja telefonos névjegyeit egyetlen érintéssel."
      },
      {
        "icon": "📱",
        "title": "Telefon és táblagép szinkronizálás",
        "body": "Maradjon bejelentkezve egyszerre okostelefonon és táblagépen is, azonnali push értesítésekkel."
      },
      {
        "icon": "🛡️",
        "title": "Adatvédelem és biztonság az első helyen",
        "body": "Letiltás, jelentés, GDPR hozzájárulási beállítások, valamint teljes alkalmazáson belüli fiók- és adatkezelés."
      }
    ],
    "faqTitle": "Gyakran ismételt kérdések",
    "faqs": [
      {
        "q": "Ingyenes a LidyTalk használata?",
        "a": "Igen. A LidyTalk ingyenesen letölthető és használható iPhone-on, iPad-en és Androidon egy-kattintós fordított üzenetküldéshez, hanghívásokhoz és videohívásokhoz."
      },
      {
        "q": "Milyen nyelveket támogat a LidyTalk?",
        "a": "A LidyTalk 36 nyelvet támogat, többek között angolt, koreait, japánt, kínait, spanyolt, franciát, németet, portugált, vietnámit, thait, indonézt, filippínót, hindit, arabot, olaszt, oroszt, törököt, hollandot, lengyelt, ukránt és más nyelveket."
      },
      {
        "q": "Hogyan cseveghetek egy másik országban élő ismerőssel?",
        "a": "Oszhassa meg a LidyTalk bemutató linkjét vagy @UserID-jét. Miután mindketten telepítette a LidyTalk-ot, fordítsa le a üzeneteket a mindkét fél preferenciás nyelvére egy kattintással (vagy automatikusan a Proval)."
      }
    ],
    "downloadTitle": "Kezdjen el határok nélkül beszélgetni",
    "getItOn": "Letöltés innen:",
    "inviteTitle": "Meghívást kapott a LidyTalk-ra",
    "inviteSubtitle": "Töltse le a LidyTalk-ot ingyen és csevegjen a nyelvében egy-kattintós fordítással (plusz Pro automatikus fordítás) és HD hang/videó hívásokkal.",
    "inviteWithUser": "@{user} meghívta Önt",
    "inviteSteps": [
      "Telepítse a LidyTalk-ot az App Store-ból vagy a Google Play-ből.",
      "Regisztráljon másodpercek alatt, és keresse meg @{user} felhasználót az Ismerős hozzáadása menüben.",
      "Kezdje el csevegni egy-kattintós fordítással és HD hang- és videó hívásokkal a nyelvében."
    ],
    "privacyKoLabel": "Adatvédelmi irányelvek (KR)",
    "privacyEnLabel": "Adatvédelmi irányelvek (EN)",
    "deleteAccountLabel": "Fiók törlése",
    "inviteLinkLabel": "Meghívás"
  },
  "el": {
    "lang": "el",
    "nativeLabel": "Ελληνικά",
    "ogLocale": "el_GR",
    "seoTitle": "LidyTalk - Πολλαγότοπος Μετάφραση Συνομιλίας, Εφαρμογή Φωνής & Βίντεο",
    "seoDescription": "Συνομιλία και κλήσεις πέρα από τα γλωσσικά εμπόδια δωρεάν. Η LidyTalk προσφέρει μετάφραση με ένα άγγιγμα σε 36 γλώσσες (πλέον αυτόματη μετάφραση Pro), HD φωνή και βίντεο κλήσεις με αναπαραγωγή κλήσεων και συγχρονισμό πολλών συσκευών στην iOS και Android.",
    "badge": "iOS · Android · 36 γλώσσες",
    "heroTitle": "Συνομιλία & Κλήσεις σε κάθε γλώσσα",
    "heroSubtitle": "Γράψτε ή μιλήστε στην μητρική σας γλώσσα—μεταφράστε μηνύματα σε συνομιλία με ένα άγγιγμα (ή αυτόματα με Pro) και συνδεθείτε με HD φωνή & βίντεο κλήσεις.",
    "shareButton": "Αντιγραφή συνδέσμου πρόσκλησης",
    "shareCopied": "Ο σύνδεσμος πρόσκλησης αντιγράφηκε! Στείλτε τον σε έναν φίλο.",
    "demoHeading": "Προεπισκόπηση Μετάφρασης Συνομιλίας",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Εφαρμογή Συγχρονισμού",
    "videoDemoCaption": "Παρακολουθήστε τη ζωντανή μετάφραση συνομιλίας & HD βίντεο κλήσης",
    "callBarLabel": "🎙️ HD Φωνή & Βίντεο Κλήση · Καταγραφή & Αναπαραγωγή",
    "featuresTitle": "Γιατί LidyTalk;",
    "features": [
      {
        "icon": "🌐",
        "title": "Μετάφραση Συνομιλίας σε 36 Γλώσσες",
        "body": "Μετάφραση με ένα άγγιγμα για κείμενα και φωνητικά μηνύματα σε 36 γλώσσες, συμπεριλαμβανομένης της Κορεατικής, της Αγγλικής, της Ινδονησίας, της Ιαπωνίας, της Κινεζικής, της Βιετναμέζικης και της Ισπανικής—πλέον αυτόματη μετάφραση με Pro."
      },
      {
        "icon": "📞",
        "title": "Φωνητικές & Βιντεοκλήσεις HD",
        "body": "Φωνητικές και βιντεοκλήσεις χαμηλής καθυστέρησης, ένας προς έναν και ομαδικές, με προσαρμοστική ροή WebRTC."
      },
      {
        "icon": "🎙️",
        "title": "Καταγραφή & Αναπαραγωγή Κλήσεων",
        "body": "Ελέγξτε σημαντικές ηχογραφημένες κλήσεις φωνής και βίντεο απευθείας στη συνομιλία με ελεγκτές αναπαραγωγής ενσωματωμένα και λήψη."
      },
      {
        "icon": "🔎",
        "title": "Σύνδεση με @UserID ή Επαφές",
        "body": "Βρείτε εύκολα φίλους από το εξωτερικό με @UserID ή συγχρονίστε τις επαφές του τηλεφώνου με ένα άγγιγμα."
      },
      {
        "icon": "📱",
        "title": "Συγχρονισμός τηλεφώνου & tablet",
        "body": "Μείνετε συνδεδεμένοι ταυτόχρονα σε smartphone και tablet με άμεσες ειδοποιήσεις push."
      },
      {
        "icon": "🛡️",
        "title": "Απόρρητο & Ασφάλεια πρώτα",
        "body": "Ενσωματωμένος αποκλεισμός, αναφορά, έλεγχοι συναίνεσης GDPR και πλήρης διαχείριση λογαριασμού και δεδομένων εντός της εφαρμογής."
      }
    ],
    "faqTitle": "Συχνές ερωτήσεις",
    "faqs": [
      {
        "q": "Είναι δωρεάν η χρήση του LidyTalk;",
        "a": "Ναι. Η LidyTalk είναι δωρεάν για λήψη και χρήση στην iPhone, iPad και Android για μετάφραση μηνυμάτων με ένα άγγιγμα, φωνητικές κλήσεις και βίντεο κλήσεις."
      },
      {
        "q": "Ποιες γλώσσες υποστηρίζει το LidyTalk;",
        "a": "Το LidyTalk υποστηρίζει 36 γλώσσες, συμπεριλαμβανομένων των αγγλικών, κορεατικών, ιαπωνικών, κινεζικών, ισπανικών, γαλλικών, γερμανικών, πορτογαλικών, βιετναμέζικων, ταϊλανδικών, ινδονησιακών, φιλιππινέζικων, χίντι, αραβικών, ιταλικών, ρωσικών, τουρκικών, ολλανδικών, πολωνικών, ουκρανικών και άλλων."
      },
      {
        "q": "Πώς συνομιλώ με έναν φίλο σε άλλη χώρα;",
        "a": "Μοιραστείτε τον σύνδεσμο πρόσκλησης LidyTalk ή το @UserID. Μόλις και οι δύο εγκαταστήσετε την LidyTalk, μπορείτε να μεταφράσετε τα μηνύματα στην προτιμώμενη γλώσσα του καθενός με ένα άγγιγμα (ή αυτόματα με Pro)."
      }
    ],
    "downloadTitle": "Ξεκινήστε να μιλάτε χωρίς σύνορα",
    "getItOn": "Λήψη από",
    "inviteTitle": "Προσκληθήκατε στο LidyTalk",
    "inviteSubtitle": "Κατεβάστε την LidyTalk δωρεάν και συνομιλήστε στην μητρική σας γλώσσα με μετάφραση με ένα άγγιγμα (πλέον αυτόματη μετάφραση Pro) και HD φωνή/βίντεο κλήσεις.",
    "inviteWithUser": "Πρόσκληση από @{user}",
    "inviteSteps": [
      "Εγκαταστήστε το LidyTalk από το App Store ή το Google Play.",
      "Εγγραφείτε σε δευτερόλεπτα και αναζητήστε @{user} στην Προσθήκη φίλου.",
      "Ξεκινήστε να συνομιλείτε με μετάφραση με ένα άγγιγμα και HD φωνή & βίντεο κλήσεις στην γλώσσα σας."
    ],
    "privacyKoLabel": "Πολιτική Απορρήτου (KR)",
    "privacyEnLabel": "Πολιτική Απορρήτου (EN)",
    "deleteAccountLabel": "Διαγραφή λογαριασμού",
    "inviteLinkLabel": "Πρόσκληση"
  },
  "he": {
    "lang": "he",
    "nativeLabel": "עברית",
    "ogLocale": "he_IL",
    "dir": "rtl",
    "seoTitle": "LidyTalk - תרגום צ'אט רב לשוני, אפליקציית שיחות קוליות ווידאו",
    "seoDescription": "צ'אט וקרא קול עם הסרת מחסומי שפה. LidyTalk מציעה תרגום של טצ' עם טצ' ב-36 שפות (בנוסף לתרגום אוטומטי Pro), קריאות ווידאו HD עם השמעת קריאות וסנכרון רב מכשירים ב-iOS וב-Android.",
    "badge": "iOS · Android · 36 שפות",
    "heroTitle": "צ'אט ושיחות בכל שפה",
    "heroSubtitle": "כתוב או דבר בשפה המקורית שלך—תרגם הודעות בצ'אט עם טצ' אחד (או באופן אוטומטי עם Pro) וקשר עם קריאות ווידאו HD.",
    "shareButton": "העתק קישור הזמנה",
    "shareCopied": "קישור ההזמנה הועתק! שלח אותו לחבר.",
    "demoHeading": "הצגת תרגום צ'אט",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) סנכרון אפליקציה",
    "videoDemoCaption": "צפה בדוגמה של תרגום צ'אט וקריאת וידאו HD",
    "callBarLabel": "🎙️ קריאת וידאו HD · הקלטה והשמעה",
    "featuresTitle": "למה LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "תרגום צ'אט של 36 שפות",
        "body": "תרגום של טצ' אחד עבור הודעות טקסט וקוליות ב-36 שפות כולל קוריאנית, אנגלית, אינדונזית, יפנית, סינית, וייטנאמית וספרדית—בנוסף לתרגום אוטומטי עם Pro."
      },
      {
        "icon": "📞",
        "title": "שיחות קול ווידאו באיכות HD",
        "body": "שיחות קול ווידאו אחד-על-אחד וקבוצתיות בהשהיה נמוכה המופעלות על ידי הזרמת WebRTC אדפטיבית."
      },
      {
        "icon": "🎙️",
        "title": "הקלטת קריאות והשמעה",
        "body": "בדוק הקלטות קריאות קוליות ווידאו חשובות ישירות בצ'אט עם שליטה בקרנים והורדות."
      },
      {
        "icon": "🔎",
        "title": "חיבור לפי @UserID או אנשי קשר",
        "body": "מצא חברים בינלאומיים בקלות לפי @UserID או סנכרן את אנשי הקשר מהטלפון בלחיצה אחת."
      },
      {
        "icon": "📱",
        "title": "סנכרון בין טלפון לטאבלט",
        "body": "הישאר מחובר בו-זמנית בסמארטפון ובטאבלט עם התראות push מיידיות."
      },
      {
        "icon": "🛡️",
        "title": "פרטיות ובטיחות במקום הראשון",
        "body": "חסימה, דיווח, בקרות הסכמה לפי GDPR וניהול מלא של החשבון והנתונים בתוך האפליקציה."
      }
    ],
    "faqTitle": "שאלות נפוצות",
    "faqs": [
      {
        "q": "האם השימוש ב-LidyTalk הוא בחינם?",
        "a": "כן. LidyTalk ניתנת להורדה ושימוש בחינם ב-iPhone, iPad וב-Android לתרגום של הודעות טצ' אחד, קריאות ושיחות וידאו."
      },
      {
        "q": "באילו שפות LidyTalk תומכת?",
        "a": "LidyTalk תומכת ב-36 שפות כולל אנגלית, קוריאנית, יפנית, סינית, ספרדית, צרפתית, גרמנית, פורטוגזית, וייטנאמית, תאילנדית, אינדונזית, פיליפינית, הינדי, ערבית, איטלקית, רוסית, טורקית, הולנדית, פולנית, אוקראינית ועוד."
      },
      {
        "q": "איך אני מתכתב עם חבר במדינה אחרת?",
        "a": "שתף את קישור ההזמנה של LidyTalk שלך או @UserID. ברגע ששניכם התקנתם את LidyTalk, תוכלו לתרגם הודעות לשפה המועדפת של כל אחד מכם עם טצ' אחד (או באופן אוטומטי עם Pro)."
      }
    ],
    "downloadTitle": "התחל לדבר ללא גבולות",
    "getItOn": "הורד מ-",
    "inviteTitle": "הוזמנת ל-LidyTalk",
    "inviteSubtitle": "הורד את LidyTalk בחינם וצ'אט בשפה שלך עם תרגום של טצ' אחד (בנוסף לתרגום אוטומטי Pro) וקריאות ווידאו HD.",
    "inviteWithUser": "הוזמן על ידי @{user}",
    "inviteSteps": [
      "התקן את LidyTalk מ-App Store או מ-Google Play.",
      "הירשם תוך שניות וחפש את @{user} בהוספת חבר.",
      "התחל צ'אט עם תרגום של טצ' אחד וקריאות ווידאו HD בשפה שלך."
    ],
    "privacyKoLabel": "מדיניות פרטיות (KR)",
    "privacyEnLabel": "מדיניות פרטיות (EN)",
    "deleteAccountLabel": "מחיקת חשבון",
    "inviteLinkLabel": "הזמנה"
  },
  "fa": {
    "lang": "fa",
    "nativeLabel": "فارسی",
    "ogLocale": "fa_IR",
    "dir": "rtl",
    "seoTitle": "LidyTalk - ترجمه چت چندزبانه، برنامه تماس صوتی و تصویری",
    "seoDescription": "با LidyTalk، از موانع زبانی در چت و تماس عبور کنید. LidyTalk ارائه دهنده ترجمه یک لمسی در 36 زبان (به علاوه ترجمه خودکار Pro)، تماس صوتی و تصویری HD با پخش تماس و همگام‌سازی چند دستگاه در iOS و Android است.",
    "badge": "iOS · Android · ۳۶ زبان",
    "heroTitle": "چت و تماس به هر زبانی",
    "heroSubtitle": "می‌توانید به زبان مادری خود بنویسید یا صحبت کنید - ترجمه پیام‌ها در چت را با یک لمس (یا به صورت خودکار با Pro) انجام دهید و با تماس‌های صوتی و تصویری HD متصل شوید.",
    "shareButton": "کپی لینک دعوت",
    "shareCopied": "لینک دعوت کپی شد! آن را برای یکی از دوستانتان بفرستید.",
    "demoHeading": "پیش‌نمایش ترجمه چت",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) همگام‌سازی برنامه",
    "videoDemoCaption": "نمایش ترجمه چت و تماس تصویری HD را تماشا کنید",
    "callBarLabel": "🎙️ تماس صوتی و تصویری HD · ضبط و پخش",
    "featuresTitle": "چرا LidyTalk؟",
    "features": [
      {
        "icon": "🌐",
        "title": "ترجمه چت 36 زبانه",
        "body": "ترجمه یک لمسی برای پیام‌های متنی و صوتی در 36 زبان از جمله کره‌ای، انگلیسی، اندونزیایی، ژاپنی، چینی، ویتنامی و اسپانیایی - به علاوه ترجمه خودکار با Pro."
      },
      {
        "icon": "📞",
        "title": "تماس‌های صوتی و تصویری HD",
        "body": "تماس‌های صوتی و تصویری دونفره و گروهی با تأخیر کم، مجهز به پخش تطبیقی WebRTC."
      },
      {
        "icon": "🎙️",
        "title": "ضبط و پخش تماس",
        "body": "با استفاده از کنترل‌های پخش داخلی و دانلود، ضبط‌های مهم تماس‌های صوتی و تصویری را در چت مرور کنید."
      },
      {
        "icon": "🔎",
        "title": "اتصال با @UserID یا مخاطبین",
        "body": "دوستان بین‌المللی را به‌راحتی با @UserID پیدا کنید یا مخاطبین تلفن را با یک ضربه همگام‌سازی نمایید."
      },
      {
        "icon": "📱",
        "title": "همگام‌سازی گوشی و تبلت",
        "body": "به‌طور همزمان در گوشی هوشمند و تبلت با اعلان‌های فوری وارد حساب بمانید."
      },
      {
        "icon": "🛡️",
        "title": "اولویت با حریم خصوصی و ایمنی",
        "body": "مسدود کردن، گزارش‌دهی، کنترل‌های رضایت GDPR و مدیریت کامل حساب و داده‌ها در داخل برنامه."
      }
    ],
    "faqTitle": "پرسش‌های متداول",
    "faqs": [
      {
        "q": "آیا استفاده از LidyTalk رایگان است؟",
        "a": "بله. LidyTalk برای استفاده رایگان در iPhone، iPad و Android برای ترجمه یک لمسی پیام‌رسانی، تماس صوتی و تماس تصویری در دسترس است."
      },
      {
        "q": "LidyTalk از چه زبان‌هایی پشتیبانی می‌کند؟",
        "a": "LidyTalk از ۳۶ زبان از جمله انگلیسی، کره‌ای، ژاپنی، چینی، اسپانیایی، فرانسوی، آلمانی، پرتغالی، ویتنامی، تایلندی، اندونزیایی، فیلیپینی، هندی، عربی، ایتالیایی، روسی، ترکی، هلندی، لهستانی، اوکراینی و موارد دیگر پشتیبانی می‌کند."
      },
      {
        "q": "چگونه با دوستی در کشور دیگر چت کنم؟",
        "a": "لینک دعوت LidyTalk یا @UserID را به اشتراک بگذارید. پس از نصب LidyTalk توسط هر دو نفر، می‌توانید پیام‌ها را به زبان مورد نظر هر فرد با یک لمس (یا به صورت خودکار با Pro) ترجمه کنید."
      }
    ],
    "downloadTitle": "گفتگو بدون مرز را آغاز کنید",
    "getItOn": "دریافت از",
    "inviteTitle": "شما به LidyTalk دعوت شده‌اید",
    "inviteSubtitle": "LidyTalk را به صورت رایگان دانلود کنید و با ترجمه یک لمسی (به علاوه ترجمه خودکار Pro) و تماس‌های صوتی و تصویری HD به زبان خود چت کنید.",
    "inviteWithUser": "دعوت‌شده توسط @{user}",
    "inviteSteps": [
      "LidyTalk را از App Store یا Google Play نصب کنید.",
      "در چند ثانیه ثبت‌نام کنید و @{user} را در بخش افزودن دوست جستجو کنید.",
      "با ترجمه یک لمسی و تماس‌های صوتی و تصویری HD به زبان خود چت کنید."
    ],
    "privacyKoLabel": "سیاست حفظ حریم خصوصی (KR)",
    "privacyEnLabel": "سیاست حفظ حریم خصوصی (EN)",
    "deleteAccountLabel": "حذف حساب کاربری",
    "inviteLinkLabel": "دعوت"
  },
  "ur": {
    "lang": "ur",
    "nativeLabel": "اردو",
    "ogLocale": "ur_PK",
    "dir": "rtl",
    "seoTitle": "LidyTalk - Mulṭi-Zaban Chat Translation, Voice & Video Calling App",
    "seoDescription": "Chat aur call language barabar mein barriers se free mein. LidyTalk ek-tap translation 36 languages mein (plus Pro auto-translate), HD voice aur video call, aur multi-device sync iOS aur Android par.",
    "badge": "iOS · Android · 36 زبانیں",
    "heroTitle": "کسی بھی زبان میں چیٹ اور کال کریں",
    "heroSubtitle": "Apki native bhasha mein likhein ya bolin—chat mein messages ko ek-tap se translate karein (ya automatically Pro ke saath) aur HD voice aur video call ke saath connect karein.",
    "shareButton": "دعوتی لنک کاپی کریں",
    "shareCopied": "دعوتی لنک کاپی ہو گیا! اسے کسی دوست کو بھیجیں۔",
    "demoHeading": "Chat Translation Preview",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) App Sync",
    "videoDemoCaption": "Watch translated chat & HD video call demo",
    "callBarLabel": "🎙️ HD Voice & Video Call · Recording & Playback",
    "featuresTitle": "LidyTalk کیوں؟",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Zaban Chat Translation",
        "body": "Ek-tap translation text aur voice messages ke liye 36 languages mein, including Korean, English, Indonesian, Japanese, Chinese, Vietnamese, aur Spanish—plus auto-translate Pro ke saath."
      },
      {
        "icon": "📞",
        "title": "HD وائس اور ویڈیو کالز",
        "body": "ایڈاپٹو WebRTC اسٹریمنگ کے ذریعے کم تاخیر والی ون ٹو ون اور گروپ وائس/ویڈیو کالز۔"
      },
      {
        "icon": "🎙️",
        "title": "Call Recording & Playback",
        "body": "Chat mein built-in player controls aur downloads ke saath important voice aur video call recordings ko review karein."
      },
      {
        "icon": "🔎",
        "title": "@UserID یا رابطوں سے جڑیں",
        "body": "@UserID کے ذریعے بین الاقوامی دوستوں کو آسانی سے تلاش کریں یا ایک ٹیپ میں فون رابطے سنک کریں۔"
      },
      {
        "icon": "📱",
        "title": "فون اور ٹیبلیٹ سنک",
        "body": "فوری پش اطلاعات کے ساتھ اسمارٹ فون اور ٹیبلیٹ دونوں پر بیک وقت لاگ ان رہیں۔"
      },
      {
        "icon": "🛡️",
        "title": "رازداری اور حفاظت اولین ترجیح",
        "body": "بلاک، رپورٹ، GDPR رضامندی کنٹرولز، اور مکمل درونِ ایپ اکاؤنٹ و ڈیٹا مینجمنٹ شامل ہیں۔"
      }
    ],
    "faqTitle": "اکثر پوچھے جانے والے سوالات",
    "faqs": [
      {
        "q": "کیا LidyTalk استعمال کے لیے مفت ہے؟",
        "a": "Haan. LidyTalk ko iPhone, iPad, aur Android par download aur use karna free hai ek-tap translated messaging, voice calls, aur video calls ke liye."
      },
      {
        "q": "LidyTalk کن زبانوں کی معاونت کرتا ہے؟",
        "a": "LidyTalk 36 زبانوں کی معاونت کرتا ہے جن میں انگریزی، کورین، جاپانی، چینی، ہسپانوی، فرانسیسی، جرمن، پرتگالی، ویتنامی، تھائی، انڈونیشی، فلپائنی، ہندی، عربی، اطالوی، روسی، ترکی، ڈچ، پولش، یوکرینی اور مزید شامل ہیں۔"
      },
      {
        "q": "میں دوسرے ملک میں موجود دوست سے کیسے چیٹ کروں؟",
        "a": "Apki LidyTalk invite link ya @UserID share karein. Jab aap donon LidyTalk install karein, to aap ek-tap se (ya automatically Pro ke saath) har ek ke preferred language mein messages translate kar sakte hain."
      }
    ],
    "downloadTitle": "سرحدوں کے بغیر گفتگو شروع کریں",
    "getItOn": "ڈاؤن لوڈ کریں",
    "inviteTitle": "آپ کو LidyTalk پر مدعو کیا گیا ہے",
    "inviteSubtitle": "LidyTalk download karein free mein aur ek-tap translation (plus Pro auto-translate) aur HD voice/video calls ke saath apni native bhasha mein chat karein.",
    "inviteWithUser": "@{user} کی طرف سے مدعو",
    "inviteSteps": [
      "App Store یا Google Play سے LidyTalk انسٹال کریں۔",
      "چند سیکنڈ میں سائن اپ کریں اور دوست شامل کریں میں @{user} تلاش کریں۔",
      "Chat karein ek-tap translation aur HD voice & video calls ke saath apni bhasha mein."
    ],
    "privacyKoLabel": "رازداری کی پالیسی (KR)",
    "privacyEnLabel": "رازداری کی پالیسی (EN)",
    "deleteAccountLabel": "اکاؤنٹ حذف کریں",
    "inviteLinkLabel": "مدعو کریں"
  },
  "bn": {
    "lang": "bn",
    "nativeLabel": "বাংলা",
    "ogLocale": "bn_BD",
    "seoTitle": "LidyTalk - বহুভাষিক চ্যাট অনুবাদ, ভয়েস ও ভিডিও কল অ্যাপ",
    "seoDescription": "ভাষা বাধা অতিক্রম করে চ্যাট এবং কল করুন বিনামূল্যে। LidyTalk-এ ৩৬টি ভাষায় এক-ট্যাপ অনুবাদ (প্লাস প্রো অটো-অনুবাদ), HD ভয়েস এবং ভিডিও কল এবং মাল্টি-ডিভাইস সিঙ্ক রয়েছে iOS এবং Android-এ।",
    "badge": "iOS · Android · ৩৬টি ভাষা",
    "heroTitle": "যেকোনো ভাষায় চ্যাট ও কল করুন",
    "heroSubtitle": "আপনার মাতৃভাষা দিয়ে লিখুন বা কথা বলুন—চ্যাটে বার্তা অনুবাদ করুন এক-ট্যাপে (অথবা প্রো দিয়ে স্বয়ংক্রিয়ভাবে) এবং HD ভয়েস ও ভিডিও কলের মাধ্যমে সংযোগ স্থাপন করুন।",
    "shareButton": "আমন্ত্রণ লিঙ্ক কপি করুন",
    "shareCopied": "আমন্ত্রণ লিঙ্ক কপি হয়েছে! বন্ধুকে পাঠান।",
    "demoHeading": "চ্যাট অনুবাদ প্রিভিউ",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) অ্যাপ সিঙ্ক",
    "videoDemoCaption": "অনুবাদিত চ্যাট ও HD ভিডিও কল ডেমো দেখুন",
    "callBarLabel": "🎙️ HD ভয়েস ও ভিডিও কল · রেকর্ডিং ও প্লেব্যাক",
    "featuresTitle": "কেন LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "৩৬ ভাষায় চ্যাট অনুবাদ",
        "body": "কোরিয়ান, ইংরেজি, ইন্দোনেশীয়, জাপানি, চীনা, ভিয়েতনামিজ, স্প্যানিশ সহ ৩৬টি ভাষায় টেক্সট এবং ভয়েস মেসেজের জন্য এক-ট্যাপ অনুবাদ—প্লাস প্রো দিয়ে অটো-অনুবাদ।"
      },
      {
        "icon": "📞",
        "title": "HD ভয়েস ও ভিডিও কল",
        "body": "অ্যাডাপ্টিভ WebRTC স্ট্রিমিংয়ের মাধ্যমে কম-বিলম্বের একক ও গ্রুপ ভয়েস/ভিডিও কল।"
      },
      {
        "icon": "🎙️",
        "title": "কল রেকর্ডিং ও প্লেব্যাক",
        "body": "বিল্ট-ইন প্লেয়ার কন্ট্রোল এবং ডাউনলোডসহ চ্যাটে গুরুত্বপূর্ণ ভয়েস এবং ভিডিও কল রেকর্ডিং পর্যালোচনা করুন।"
      },
      {
        "icon": "🔎",
        "title": "@UserID বা কন্ট্যাক্টস দিয়ে যুক্ত হন",
        "body": "@UserID দিয়ে সহজেই আন্তর্জাতিক বন্ধু খুঁজুন অথবা এক ট্যাপে ফোনের কন্ট্যাক্টস সিঙ্ক করুন।"
      },
      {
        "icon": "📱",
        "title": "ফোন ও ট্যাবলেট সিঙ্ক",
        "body": "তাৎক্ষণিক পুশ বিজ্ঞপ্তিসহ একসাথে স্মার্টফোন ও ট্যাবলেট উভয় ডিভাইসে লগইন থাকুন।"
      },
      {
        "icon": "🛡️",
        "title": "গোপনীয়তা ও নিরাপত্তা সর্বাগ্রে",
        "body": "ব্লক, রিপোর্ট, GDPR সম্মতি নিয়ন্ত্রণ এবং সম্পূর্ণ ইন-অ্যাপ অ্যাকাউন্ট ও ডেটা ব্যবস্থাপনা যুক্ত।"
      }
    ],
    "faqTitle": "সচরাচর জিজ্ঞাসিত প্রশ্ন",
    "faqs": [
      {
        "q": "LidyTalk কি বিনামূল্যে ব্যবহার করা যায়?",
        "a": "হ্যাঁ। LidyTalk iPhone, iPad এবং Android-এ এক-ট্যাপ অনুবাদিত মেসেজিং, ভয়েস কল এবং ভিডিও কলের জন্য বিনামূল্যে ডাউনলোড এবং ব্যবহার করা যায়।"
      },
      {
        "q": "LidyTalk কোন কোন ভাষা সমর্থন করে?",
        "a": "LidyTalk ইংরেজি, কোরিয়ান, জাপানি, চীনা, স্প্যানিশ, ফরাসি, জার্মান, পর্তুগিজ, ভিয়েতনামি, থাই, ইন্দোনেশীয়, ফিলিপিনো, হিন্দি, আরবি, ইতালীয়, রুশ, তুর্কি, ডাচ, পোলিশ, ইউক্রেনীয় সহ ৩৬টি ভাষা সমর্থন করে।"
      },
      {
        "q": "অন্য দেশের বন্ধুর সাথে কীভাবে চ্যাট করব?",
        "a": "আপনার LidyTalk আমন্ত্রণ লিঙ্ক বা @UserID শেয়ার করুন। আপনারা দুজনেই LidyTalk ইনস্টল করলে, আপনি এক-ট্যাপে (অথবা প্রো দিয়ে স্বয়ংক্রিয়ভাবে) প্রত্যেকের পছন্দের ভাষায় বার্তা অনুবাদ করতে পারবেন।"
      }
    ],
    "downloadTitle": "সীমানা ছাড়িয়ে কথা বলা শুরু করুন",
    "getItOn": "ডাউনলোড করুন",
    "inviteTitle": "আপনাকে LidyTalk-এ আমন্ত্রণ জানানো হয়েছে",
    "inviteSubtitle": "বিনামূল্যে LidyTalk ডাউনলোড করুন এবং এক-ট্যাপ অনুবাদের মাধ্যমে (প্লাস প্রো অটো-অনুবাদ) এবং HD ভয়েস/ভিডিও কলের মাধ্যমে আপনার নিজের ভাষায় চ্যাট করুন।",
    "inviteWithUser": "@{user} আমন্ত্রণ জানিয়েছেন",
    "inviteSteps": [
      "App Store বা Google Play থেকে LidyTalk ইনস্টল করুন।",
      "কয়েক সেকেন্ডে সাইন আপ করুন এবং বন্ধু যোগ করুন-এ @{user} খুঁজুন।",
      "এক-ট্যাপ অনুবাদ এবং HD ভয়েস ও ভিডিও কলে আপনার ভাষায় চ্যাট শুরু করুন।"
    ],
    "privacyKoLabel": "গোপনীয়তা নীতি (KR)",
    "privacyEnLabel": "গোপনীয়তা নীতি (EN)",
    "deleteAccountLabel": "অ্যাকাউন্ট মুছুন",
    "inviteLinkLabel": "আমন্ত্রণ"
  },
  "ta": {
    "lang": "ta",
    "nativeLabel": "தமிழ்",
    "ogLocale": "ta_IN",
    "seoTitle": "LidyTalk - பல மொழி அரட்டை மொழிபெயர்ப்பு, குரல் & வீடியோ அழைப்பு பயன்பாடு",
    "seoDescription": "மொழி தடைகளைத் தாண்டி அரட்டை மற்றும் அழைப்புகளைச் செய்யுங்கள். LidyTalk ஒரு தொடுதலில் மொழிபெயர்ப்பு (Pro உடன் தானியங்கி மொழிபெயர்ப்பு) மற்றும் HD குரல் மற்றும் வீடியோ அழைப்புகள், அழைப்புப் பதிவு மற்றும் LidyTalk, @UserID, 36, KR, EN ஆகிய சாதனங்களில் iOS மற்றும் Android இல் ஒத்திசைவை வழங்குகிறது.",
    "badge": "iOS · Android · 36 மொழிகள்",
    "heroTitle": "எந்த மொழியிலும் அரட்டை & அழைப்பு செய்யுங்கள்",
    "heroSubtitle": "உங்கள் சொந்த மொழியில் தட்டச்சு அல்லது பேசுங்கள் - அரட்டையில் செய்திகளை ஒரு தொடுதலில் மொழிபெயர்க்கவும் (அல்லது Pro உடன் தானியங்கி முறையில்) மற்றும் HD குரல் மற்றும் வீடியோ அழைப்புகளுடன் இணைக்கவும்.",
    "shareButton": "அழைப்பு இணைப்பை நகலெடு",
    "shareCopied": "அழைப்பு இணைப்பு நகலெடுக்கப்பட்டது! நண்பருக்கு அனுப்புங்கள்.",
    "demoHeading": "அரட்டை மொழிபெயர்ப்பு முன்னோட்டம்",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) பயன்பாட்டு ஒத்திசைவு",
    "videoDemoCaption": "மொழிபெயர்க்கப்பட்ட அரட்டை மற்றும் HD வீடியோ அழைப்பு டெமோவைப் பாருங்கள்",
    "callBarLabel": "🎙️ HD குரல் & வீடியோ அழைப்பு · பதிவு & இயக்கம்",
    "featuresTitle": "ஏன் LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36 மொழி அரட்டை மொழிபெயர்ப்பு",
        "body": "கொரியன், ஆங்கிலம், இந்தோனேசியன், ஜப்பானிய, சீனம், வியட்நாமிய மற்றும் ஸ்பானிஷ் உள்ளிட்ட 36 மொழிகளில் உரை மற்றும் குரல் செய்திகளுக்கான ஒரு தொடுதலில் மொழிபெயர்ப்பு (Pro உடன் தானியங்கி மொழிபெயர்ப்பு) மற்றும் HD குரல் மற்றும் வீடியோ அழைப்புகள்."
      },
      {
        "icon": "📞",
        "title": "HD குரல் & வீடியோ அழைப்புகள்",
        "body": "தகவமைப்பு WebRTC ஸ்ட்ரீமிங் மூலம் குறைந்த தாமதத்தில் தனிப்பட்ட மற்றும் குழு குரல்/வீடியோ அழைப்புகள்."
      },
      {
        "icon": "🎙️",
        "title": "அழைப்புப் பதிவு & இயக்கம்",
        "body": "உள்ளமைக்கப்பட்ட வீரர் கட்டுப்பாடுகள் மற்றும் பதிவிறக்கங்களுடன் அரட்டையில் முக்கியமான குரல் மற்றும் வீடியோ அழைப்புப் பதிவுகளை மதிப்பாய்வு செய்யவும்."
      },
      {
        "icon": "🔎",
        "title": "@UserID அல்லது தொடர்புகள் மூலம் இணையுங்கள்",
        "body": "@UserID மூலம் வெளிநாட்டு நண்பர்களை எளிதாகக் கண்டறியுங்கள் அல்லது ஒரே தட்டில் தொலைபேசித் தொடர்புகளை ஒத்திசைக்கவும்."
      },
      {
        "icon": "📱",
        "title": "தொலைபேசி & டேப்லெட் ஒத்திசைவு",
        "body": "உடனடி புஷ் அறிவிப்புகளுடன் ஸ்மார்ட்போன் மற்றும் டேப்லெட் இரண்டிலும் ஒரே நேரத்தில் உள்நுழைந்திருங்கள்."
      },
      {
        "icon": "🛡️",
        "title": "தனியுரிமை & பாதுகாப்பு முதன்மை",
        "body": "தடுத்தல், புகாரளித்தல், GDPR ஒப்புதல் கட்டுப்பாடுகள் மற்றும் முழுமையான செயலி-உள் கணக்கு & தரவு மேலாண்மை உள்ளமைக்கப்பட்டுள்ளன."
      }
    ],
    "faqTitle": "அடிக்கடி கேட்கப்படும் கேள்விகள்",
    "faqs": [
      {
        "q": "LidyTalk இலவசமாகப் பயன்படுத்தக்கூடியதா?",
        "a": "ஆம். LidyTalk ஐ iPhone, iPad மற்றும் Android இல் ஒரு தொடுதலில் மொழிபெயர்க்கப்பட்ட செய்தியிடல், குரல் அழைப்புகள் மற்றும் வீடியோ அழைப்புகளுக்கு இலவசமாக பதிவிறக்கம் செய்து பயன்படுத்தலாம்."
      },
      {
        "q": "LidyTalk எந்த மொழிகளை ஆதரிக்கிறது?",
        "a": "ஆங்கிலம், கொரியன், ஜப்பானியம், சீனம், ஸ்பானிஷ், பிரெஞ்சு, ஜெர்மன், போர்த்துகீசியம், வியட்நாமியம், தாய், இந்தோனேசியன், பிலிப்பினோ, இந்தி, அரபு, இத்தாலியன், ரஷ்யன், துருக்கியம், டச்சு, போலிஷ், உக்ரைனியன் உள்ளிட்ட 36 மொழிகளை LidyTalk ஆதரிக்கிறது."
      },
      {
        "q": "வேறு நாட்டில் உள்ள நண்பருடன் எப்படி அரட்டையடிப்பது?",
        "a": "உங்கள் LidyTalk அழைப்பு இணைப்பை அல்லது @UserID ஐப் பகிரவும். இருவருக்கும் LidyTalk ஐ நிறுவியதும், நீங்கள் ஒரு தொடுதலில் (அல்லது Pro உடன் தானியங்கி முறையில்) ஒவ்வொருவரின் விருப்ப மொழிக்கு செய்திகளை மொழிபெயர்க்கலாம்."
      }
    ],
    "downloadTitle": "எல்லைகளின்றிப் பேசத் தொடங்குங்கள்",
    "getItOn": "பதிவிறக்கவும்",
    "inviteTitle": "LidyTalk-க்கு நீங்கள் அழைக்கப்பட்டுள்ளீர்கள்",
    "inviteSubtitle": "LidyTalk ஐ இலவசமாக பதிவிறக்கவும் மற்றும் ஒரு தொடுதலில் மொழிபெயர்ப்பு (Pro உடன் தானியங்கி மொழிபெயர்ப்பு) மற்றும் HD குரல்/வீடியோ அழைப்புகளுடன் உங்கள் சொந்த மொழியில் அரட்டை அடிக்கவும்.",
    "inviteWithUser": "@{user} அழைத்துள்ளார்",
    "inviteSteps": [
      "App Store அல்லது Google Play-இலிருந்து LidyTalk-ஐ நிறுவவும்.",
      "சில நொடிகளில் பதிவு செய்து நண்பரைச் சேர் என்பதில் @{user}-ஐத் தேடுங்கள்.",
      "உங்கள் மொழியில் ஒரு தொடுதலில் மொழிபெயர்ப்பு மற்றும் HD குரல் & வீடியோ அழைப்புகளுடன் அரட்டை தொடங்குங்கள்."
    ],
    "privacyKoLabel": "தனியுரிமைக் கொள்கை (KR)",
    "privacyEnLabel": "தனியுரிமைக் கொள்கை (EN)",
    "deleteAccountLabel": "கணக்கை நீக்கு",
    "inviteLinkLabel": "அழைப்பு"
  },
  "hr": {
    "lang": "hr",
    "nativeLabel": "Hrvatski",
    "ogLocale": "hr_HR",
    "seoTitle": "LidyTalk - Višeznačajna Prijevod Chat, Glas i Video Razgovorna Aplikacija",
    "seoDescription": "Razgovarajte i razgovarajte preko jezičnih barijera besplatno. LidyTalk nudi prijevod s jednim dodirom u 36 jezika (plus automatski prijevod Pro), HD glasovne i video pozive s mogućnošću reprodukcije poziva, te sinkronizaciju na više uređaja na iOS i Android.",
    "badge": "iOS · Android · 36 jezika",
    "heroTitle": "Razgovarajte i zovite na bilo kojem jeziku",
    "heroSubtitle": "Upisujte ili govorite na svom rodnom jeziku—prijevodi poruke u chatu s jednim dodirom (ili automatski s Pro) i povezujte se uz HD glasovne i video pozive.",
    "shareButton": "Kopiraj poveznicu pozivnice",
    "shareCopied": "Poveznica pozivnice je kopirana! Pošaljite je prijatelju.",
    "demoHeading": "Pregled Prijevoda Chata",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Sinkronizacija Aplikacije",
    "videoDemoCaption": "Pogledajte demonstraciju prevedenih chatova i HD video poziva",
    "callBarLabel": "🎙️ HD Glasovni i Video Poziv · Snimanje i Reprodukcija",
    "featuresTitle": "Zašto LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "36-Jezganski Prijevod Chata",
        "body": "Prijevod s jednim dodirom za tekstualne i glasovne poruke u 36 jezika, uključujući korejski, engleski, indonezijski, japanski, kineski, vijetnamski i španski—plus automatski prijevod s Pro."
      },
      {
        "icon": "📞",
        "title": "HD glasovni i videopozivi",
        "body": "Glasovni i videopozivi jedan na jedan i u grupi uz nisku latenciju zahvaljujući prilagodljivom WebRTC streamingu."
      },
      {
        "icon": "🎙️",
        "title": "Snimanje i Reprodukcija Poziva",
        "body": "Pregledajte važne snimke glasovnih i video poziva izravno u chatu s ugrađenim kontrolama igrača i preuzimanjem."
      },
      {
        "icon": "🔎",
        "title": "Povežite se putem @UserID-a ili kontakata",
        "body": "Lako pronađite međunarodne prijatelje putem @UserID-a ili jednim dodirom sinkronizirajte telefonske kontakte."
      },
      {
        "icon": "📱",
        "title": "Sinkronizacija telefona i tableta",
        "body": "Ostanite istodobno prijavljeni na pametnom telefonu i tabletu uz trenutačne push obavijesti."
      },
      {
        "icon": "🛡️",
        "title": "Privatnost i sigurnost na prvom mjestu",
        "body": "Blokiranje, prijavljivanje, kontrole pristanka prema GDPR-u te potpuno upravljanje računom i podacima unutar aplikacije."
      }
    ],
    "faqTitle": "Često postavljana pitanja",
    "faqs": [
      {
        "q": "Je li LidyTalk besplatan za korištenje?",
        "a": "Da. LidyTalk je besplatan za preuzimanje i korištenje na iPhoneu, iPadu i Androidu za prijevod s jednim dodirom poruka, glasovnih i video poziva."
      },
      {
        "q": "Koje jezike LidyTalk podržava?",
        "a": "LidyTalk podržava 36 jezika, uključujući engleski, korejski, japanski, kineski, španjolski, francuski, njemački, portugalski, vijetnamski, tajlandski, indonezijski, filipinski, hindski, arapski, talijanski, ruski, turski, nizozemski, poljski, ukrajinski i druge."
      },
      {
        "q": "Kako mogu razgovarati s prijateljem u drugoj državi?",
        "a": "Podijelite svoj link za poziv LidyTalk ili @UserID. Nakon što obje osobe instaliraju LidyTalk, možete prevesti poruke u preferirani jezik svake osobe s jednim dodirom (ili automatski s Pro)."
      }
    ],
    "downloadTitle": "Počnite razgovarati bez granica",
    "getItOn": "Preuzmi na",
    "inviteTitle": "Pozvani ste u LidyTalk",
    "inviteSubtitle": "Preuzmite LidyTalk besplatno i razgovarajte na svom jeziku s jednim dodirom prevoda (plus automatski prijevod Pro) i HD glasovnim/video pozivima.",
    "inviteWithUser": "Pozvao/la vas je @{user}",
    "inviteSteps": [
      "Instalirajte LidyTalk iz trgovine App Store ili Google Play.",
      "Registrirajte se za nekoliko sekundi i potražite @{user} u odjeljku Dodaj prijatelja.",
      "Počnite razgovarati s jednim dodirom prevoda i HD glasovnim i video pozivima na svom jeziku."
    ],
    "privacyKoLabel": "Pravila privatnosti (KR)",
    "privacyEnLabel": "Pravila privatnosti (EN)",
    "deleteAccountLabel": "Izbriši račun",
    "inviteLinkLabel": "Pozovi"
  },
  "sk": {
    "lang": "sk",
    "nativeLabel": "Slovenčina",
    "ogLocale": "sk_SK",
    "seoTitle": "LidyTalk - Multilíngový Chatový Prevod, Hlasové a Video Volania",
    "seoDescription": "Chatujte a volajte cez jazykové bariéry zadarmo. LidyTalk ponúka preklad s jedným klepnutím v 36 jazykoch (plus automatický preklad Pro), HD hlasové a video volania s možnosťou prehrávania volaní a synchronizáciu na viacero zariadení pre iOS a Android.",
    "badge": "iOS · Android · 36 jazykov",
    "heroTitle": "Chatujte a volajte v akomkoľvek jazyku",
    "heroSubtitle": "Pište alebo hovorte svojím rodným jazykom—prekladajte správy v chate jedným klepnutím (alebo automaticky s Pro) a spárujte sa s HD hlasovými a video hovormi.",
    "shareButton": "Kopírovať odkaz na pozvánku",
    "shareCopied": "Odkaz na pozvánku bol skopírovaný! Pošlite ho priateľovi.",
    "demoHeading": "Predzobrazenie Prekladu Chatu",
    "videoDemoLabel": "iPhone (KR) ↔ Android (EN) Synchronizácia Aplikácie",
    "videoDemoCaption": "Pozrite si predvedenie preloženého chatu a HD video hovoru",
    "callBarLabel": "🎙️ HD Hlasové a Video Volanie · Nahrávanie a Prehrávanie",
    "featuresTitle": "Prečo LidyTalk?",
    "features": [
      {
        "icon": "🌐",
        "title": "Preklad Chatu v 36 Jazykoch",
        "body": "Preklad s jedným klepnutím pre textové a hlasové správy v 36 jazykoch vrátane kórejského, anglického, indonézskeho, japonského, čínskeho, vietnamčiny a španielskeho—plus automatický preklad s Pro."
      },
      {
        "icon": "📞",
        "title": "HD hlasové a videohovory",
        "body": "Individuálne aj skupinové hlasové a videohovory s nízkou latenciou vďaka adaptívnemu streamovaniu WebRTC."
      },
      {
        "icon": "🎙️",
        "title": "Nahrávanie a Prehrávanie Volaní",
        "body": "Sledujte dôležité nahrávky hlasových a video volaní priamo v chate s integrovanými ovládacími prvkami prehrávania a stiahnutím."
      },
      {
        "icon": "🔎",
        "title": "Spojte sa cez @UserID alebo kontakty",
        "body": "Jednoducho nájdite medzinárodných priateľov pomocou @UserID alebo synchronizujte kontakty z telefónu jedným klepnutím."
      },
      {
        "icon": "📱",
        "title": "Synchronizácia telefónu a tabletu",
        "body": "Zostaňte prihlásení súčasne na smartfóne aj tablete s okamžitými push upozorneniami."
      },
      {
        "icon": "🛡️",
        "title": "Súkromie a bezpečnosť na prvom mieste",
        "body": "Blokovanie, nahlasovanie, ovládanie súhlasu GDPR a kompletná správa účtu a údajov priamo v aplikácii."
      }
    ],
    "faqTitle": "Často kladené otázky",
    "faqs": [
      {
        "q": "Je používanie LidyTalk bezplatné?",
        "a": "Áno. LidyTalk je bezplatne stiahnete a použite na iPhone, iPad a Android pre preklad s jedným klepnutím, hlasové volania a video volania."
      },
      {
        "q": "Ktoré jazyky LidyTalk podporuje?",
        "a": "LidyTalk podporuje 36 jazykov vrátane angličtiny, kórejčiny, japončiny, čínštiny, španielčiny, francúzštiny, nemčiny, portugalčiny, vietnamčiny, thajčiny, indonézštiny, filipínčiny, hindčiny, arabčiny, taliančiny, ruštiny, turečtiny, holandčiny, poľštiny, ukrajinčiny a ďalších."
      },
      {
        "q": "Ako môžem chatovať s priateľom v inej krajine?",
        "a": "Zdieľte odkaz na pozvánku LidyTalk alebo @UserID. Po inštalácii LidyTalk oboma, môžete prekladať správy do preferovaného jazyka každého z vás s jedným klepnutím (alebo automaticky s Pro)."
      }
    ],
    "downloadTitle": "Začnite hovoriť bez hraníc",
    "getItOn": "Stiahnuť na",
    "inviteTitle": "Ste pozvaní do LidyTalk",
    "inviteSubtitle": "Stiahnite si LidyTalk zadarmo a chatujte svojím jazykom s prekladom s jedným klepnutím (plus automatický preklad Pro) a HD hlasovými/video hovormi.",
    "inviteWithUser": "Pozval/a vás @{user}",
    "inviteSteps": [
      "Nainštalujte si LidyTalk z App Store alebo Google Play.",
      "Zaregistrujte sa za pár sekúnd a vyhľadajte @{user} v časti Pridať priateľa.",
      "Začnite chatovať s prekladom s jedným klepnutím a HD hlasovými a video hovormi v svojom jazyku."
    ],
    "privacyKoLabel": "Zásady ochrany súkromia (KR)",
    "privacyEnLabel": "Zásady ochrany súkromia (EN)",
    "deleteAccountLabel": "Odstrániť účet",
    "inviteLinkLabel": "Pozvať"
  }
};

export function normalizeLandingLang(lang?: string): LandingLang {
  const cleaned = (lang ?? '').trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned) return 'en';
  if (cleaned === 'ko' || cleaned.startsWith('ko-')) return 'ko';
  if (cleaned === 'id' || cleaned.startsWith('id-')) return 'id';
  if (cleaned === 'ja' || cleaned.startsWith('ja-')) return 'ja';
  if (cleaned === 'zh' || cleaned.startsWith('zh-')) return 'zh';
  if (cleaned === 'vi' || cleaned.startsWith('vi-')) return 'vi';
  if (cleaned === 'th' || cleaned.startsWith('th-')) return 'th';
  if (cleaned === 'es' || cleaned.startsWith('es-')) return 'es';
  if (cleaned === 'pt' || cleaned.startsWith('pt-')) return 'pt';
  if (cleaned === 'fr' || cleaned.startsWith('fr-')) return 'fr';
  if (cleaned === 'de' || cleaned.startsWith('de-')) return 'de';
  if (cleaned === 'ar' || cleaned.startsWith('ar-')) return 'ar';
  if (cleaned === 'hi' || cleaned.startsWith('hi-')) return 'hi';
  if (cleaned === 'fil' || cleaned.startsWith('fil-') || cleaned === 'tl' || cleaned.startsWith('tl-')) {
    return 'fil';
  }
  if (cleaned === 'it' || cleaned.startsWith('it-')) return 'it';
  if (cleaned === 'ru' || cleaned.startsWith('ru-')) return 'ru';
  if (cleaned === 'tr' || cleaned.startsWith('tr-')) return 'tr';
  if (cleaned === 'nl' || cleaned.startsWith('nl-')) return 'nl';
  if (cleaned === 'pl' || cleaned.startsWith('pl-')) return 'pl';
  if (cleaned === 'uk' || cleaned.startsWith('uk-')) return 'uk';
  if (cleaned === 'ms' || cleaned.startsWith('ms-')) return 'ms';
  if (cleaned === 'sv' || cleaned.startsWith('sv-')) return 'sv';
  if (cleaned === 'da' || cleaned.startsWith('da-')) return 'da';
  if (cleaned === 'no' || cleaned.startsWith('no-') || cleaned === 'nb' || cleaned.startsWith('nb-') || cleaned === 'nn' || cleaned.startsWith('nn-')) return 'no';
  if (cleaned === 'fi' || cleaned.startsWith('fi-')) return 'fi';
  if (cleaned === 'cs' || cleaned.startsWith('cs-')) return 'cs';
  if (cleaned === 'ro' || cleaned.startsWith('ro-')) return 'ro';
  if (cleaned === 'hu' || cleaned.startsWith('hu-')) return 'hu';
  if (cleaned === 'el' || cleaned.startsWith('el-')) return 'el';
  if (cleaned === 'he' || cleaned.startsWith('he-') || cleaned === 'iw' || cleaned.startsWith('iw-')) return 'he';
  if (cleaned === 'fa' || cleaned.startsWith('fa-')) return 'fa';
  if (cleaned === 'ur' || cleaned.startsWith('ur-')) return 'ur';
  if (cleaned === 'bn' || cleaned.startsWith('bn-')) return 'bn';
  if (cleaned === 'ta' || cleaned.startsWith('ta-')) return 'ta';
  if (cleaned === 'hr' || cleaned.startsWith('hr-')) return 'hr';
  if (cleaned === 'sk' || cleaned.startsWith('sk-')) return 'sk';
  return 'en';
}

const SUPPORTED_LANG_SET = new Set<string>(LANDING_LANGS.map((l) => l.code));

export function detectLandingLangFromHeader(acceptLanguage?: string): LandingLang {
  const raw = (acceptLanguage ?? '').trim();
  if (!raw) return 'en';
  const parsed = raw
    .split(',')
    .map((part, idx) => {
      const [tagPart, ...params] = part.trim().split(';');
      let q = 1.0;
      for (const p of params) {
        const m = /^q=([0-9.]+)$/i.exec(p.trim());
        if (m) q = Number.parseFloat(m[1]) || 0;
      }
      return { tag: tagPart.trim().toLowerCase().replace(/_/g, '-'), q, idx };
    })
    .filter((item) => item.tag && item.tag !== '*' && item.q > 0)
    .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.idx - b.idx));

  for (const { tag } of parsed) {
    if (tag === 'en' || tag.startsWith('en-')) return 'en';
    const normalized = normalizeLandingLang(tag);
    if (normalized !== 'en' && SUPPORTED_LANG_SET.has(normalized)) {
      return normalized;
    }
  }
  return 'en';
}
