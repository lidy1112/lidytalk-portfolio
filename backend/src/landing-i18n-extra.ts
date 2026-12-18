import { LandingLang } from './landing-copy';

export interface DemoChatPair {
  tabLabel: string;
  inSrc: string;
  inTr: string;
  outSrc: string;
  outTr: string;
}

export interface LandingExtraI18n {
  keywords: string;
  screenshotsTitle: string;
  screenshotsSubtitle: string;
  screenshotCaptions: [string, string, string, string];
  demoChat: DemoChatPair;
}

export const LANDING_EXTRA: Record<LandingLang, LandingExtraI18n> = {
  "en": {
    "keywords": "LidyTalk, multilingual chat, chat translator, 36 languages, voice call, video call, language exchange",
    "screenshotsTitle": "Designed for Effortless Global Conversations",
    "screenshotsSubtitle": "Refined rounded interface built for 36-language translated messaging, voice transcription, and HD calls.",
    "screenshotCaptions": [
      "One-tap & Pro auto translation",
      "Speak & translate in 36 languages",
      "HD voice & video call playback",
      "Smart @ID friends & sync"
    ],
    "demoChat": {
      "tabLabel": "English ↔ 한국어",
      "inSrc": "Hello! Are you free for a call today?",
      "inTr": "안녕하세요! 오늘 통화 가능할까요?",
      "outSrc": "네! 리디톡에서 음성이나 영상 통화 바로 시작해요.",
      "outTr": "Yes! Let's start a voice or video call on LidyTalk."
    }
  },
  "ko": {
    "keywords": "리디톡, LidyTalk, 채팅 번역, 36개 언어, 다국어 메신저, 외국어 채팅, 음성통화, 영상통화",
    "screenshotsTitle": "더 부드럽고 직관적인 라운드 디자인",
    "screenshotsSubtitle": "36개 언어 번역 채팅부터 음성·영상 통화까지, 한눈에 편한 새로운 화면을 만나보세요.",
    "screenshotCaptions": [
      "36개 언어 원탭·Pro 자동 번역",
      "36개 언어 음성·텍스트 번역",
      "HD 음성·영상 통화 및 재생",
      "아이디 친구 추가·멀티 기기 동기화"
    ],
    "demoChat": {
      "tabLabel": "한국어 ↔ EN",
      "inSrc": "안녕하세요! 오늘 통화 가능할까요?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "네! 리디톡에서 음성이나 영상 통화 바로 시작해요."
    }
  },
  "id": {
    "keywords": "LidyTalk, obrolan multibahasa, penerjemah chat, 36 bahasa, panggilan suara, panggilan video, pertukaran bahasa",
    "screenshotsTitle": "Tampilan Bulat Modern untuk Obrolan Global",
    "screenshotsSubtitle": "Antarmuka yang diputar halus yang dibangun untuk pesan terjemahan 36 bahasa, transkripsi suara, dan panggilan HD.",
    "screenshotCaptions": [
      "Satu ketukan & terjemahan otomatis Pro",
      "Bicara & terjemahkan 36 bahasa",
      "Panggilan suara & video HD",
      "Tambah teman @ID & sinkronisasi"
    ],
    "demoChat": {
      "tabLabel": "Indonesia ↔ EN",
      "inSrc": "Halo! Apakah kamu sempat menelepon hari ini?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ya! Ayo mulai panggilan suara atau video di LidyTalk."
    }
  },
  "ja": {
    "keywords": "LidyTalk, 多言語チャット, チャット翻訳, 36言語, ボイス通話, ビデオ通話, 言語交換",
    "screenshotsTitle": "直感的でやさしいラウンドデザイン",
    "screenshotsSubtitle": "36言語翻訳されたメッセージング、ボイストランスクリプト、HD通話のための洗練された丸みのあるインターフェース。",
    "screenshotCaptions": [
      "1タップ＆Pro自動翻訳",
      "36言語の音声・文字翻訳",
      "HD音声・ビデオ通話＆再生",
      "@ID友だち追加・複数端末同期"
    ],
    "demoChat": {
      "tabLabel": "日本語 ↔ EN",
      "inSrc": "こんにちは！今日お電話できますか？",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "はい！LidyTalkですぐに音声またはビデオ通話を始めましょう。"
    }
  },
  "zh": {
    "keywords": "LidyTalk, 多语言聊天, 聊天翻译器, 36 种语言, 语音通话, 视频通话, 语言交换",
    "screenshotsTitle": "全新圆润界面设计，畅聊无界",
    "screenshotsSubtitle": "为 36 种语言翻译消息、语音转录和高清通话构建的精细圆角界面。",
    "screenshotCaptions": [
      "一键和 Pro 自动翻译",
      "支持36种语言语音与文字翻译",
      "高清音视频通话与回放",
      "@ID添加好友与多设备同步"
    ],
    "demoChat": {
      "tabLabel": "中文 ↔ EN",
      "inSrc": "你好！今天有空通话吗？",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "好呀！我们现在就在 LidyTalk 开始语音或视频通话吧。"
    }
  },
  "vi": {
    "keywords": "LidyTalk, tin nhắn đa ngôn ngữ, bộ dịch tin nhắn, 36 ngôn ngữ, cuộc gọi giọng, cuộc gọi video, trao đổi ngôn ngữ",
    "screenshotsTitle": "Giao diện Bo Tròn Tinh Tế cho Giao Tiếp Toàn Cầu",
    "screenshotsSubtitle": "Giao diện tròn được tinh chỉnh được xây dựng cho tin nhắn dịch đa ngôn ngữ, phiên âm giọng nói và cuộc gọi HD.",
    "screenshotCaptions": [
      "Một chạm & dịch tự động Pro",
      "Nói & dịch 36 ngôn ngữ",
      "Gọi thoại & video HD rõ nét",
      "Kết bạn @ID & đồng bộ thiết bị"
    ],
    "demoChat": {
      "tabLabel": "Tiếng Việt ↔ EN",
      "inSrc": "Xin chào! Hôm nay bạn có rảnh để gọi điện không?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Có! Hãy bắt đầu cuộc gọi thoại hoặc video trên LidyTalk ngay."
    }
  },
  "th": {
    "keywords": "LidyTalk, การสนทนาหลายภาษา, ตัวแปลภาษาแชท, 36 ภาษา, การโทรด้วยเสียง, การโทรด้วยวิดีโอ, การแลกเปลี่ยนภาษา",
    "screenshotsTitle": "ดีไซน์ขอบมนทันสมัย คุยง่ายไร้กำแพงภาษา",
    "screenshotsSubtitle": "อินเทอร์เฟซที่ปัดแต่งอย่างละเอียดที่สร้างขึ้นสำหรับข้อความที่แปลหลายภาษา การถอดเสียงด้วยเสียง และการโทร HD",
    "screenshotCaptions": [
      "หนึ่งครั้งและแปลอัตโนมัติ",
      "พูดและแปลได้ถึง 36 ภาษา",
      "โทรเสียงและวิดีโอ HD พร้อมเล่นย้อนหลัง",
      "เพิ่มเพื่อนด้วย @ID และซิงก์อุปกรณ์"
    ],
    "demoChat": {
      "tabLabel": "ไทย ↔ EN",
      "inSrc": "สวัสดี! วันนี้สะดวกคุยโทรศัพท์ไหมครับ?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "ได้เลย! มาเริ่มโทรเสียงหรือวิดีโอคอลบน LidyTalk กันเถอะ"
    }
  },
  "es": {
    "keywords": "LidyTalk, chat multilingüe, traductor de chat, 36 idiomas, llamada de voz, llamada de video, intercambio de idiomas",
    "screenshotsTitle": "Diseño Redondeado para Conversar sin Barreras",
    "screenshotsSubtitle": "Interfaz redondeada refinada construida para el envío de mensajes traducidos de 36 idiomas, transcripción de voz y llamadas de alta definición.",
    "screenshotCaptions": [
      "Traducción de un toque y Pro automática",
      "Habla y traduce en 36 idiomas",
      "Llamadas de voz y video HD",
      "Amigos por @ID y sincronización"
    ],
    "demoChat": {
      "tabLabel": "Español ↔ EN",
      "inSrc": "¡Hola! ¿Tienes tiempo para una llamada hoy?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "¡Sí! Empecemos una llamada de voz o videollamada en LidyTalk."
    }
  },
  "pt": {
    "keywords": "LidyTalk, chat multilíngue, tradutor de chat, 36 idiomas, chamada de voz, chamada de vídeo, troca de idiomas",
    "screenshotsTitle": "Visual Arredondado para Conversas Sem Fronteiras",
    "screenshotsSubtitle": "Interface arredondada refinada construída para mensagens traduzidas em 36 idiomas, transcrição de voz e chamadas em HD.",
    "screenshotCaptions": [
      "Tradução com um toque e Pro automática",
      "Fale e traduza em 36 idiomas",
      "Chamadas de voz e vídeo em HD",
      "Conexão por @ID e sincronização"
    ],
    "demoChat": {
      "tabLabel": "Português ↔ EN",
      "inSrc": "Olá! Você tem tempo para uma chamada hoje?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Sim! Vamos começar uma chamada de voz ou vídeo no LidyTalk."
    }
  },
  "fr": {
    "keywords": "LidyTalk, chat multilingue, traducteur de chat, 36 langues, appel vocal, appel vidéo, échange linguistique",
    "screenshotsTitle": "Interface Arrondie Pensée pour Échanger Partout",
    "screenshotsSubtitle": "Interface arrondie affinée conçue pour la traduction de messages multilingues, la transcription vocale et les appels HD.",
    "screenshotCaptions": [
      "Traduction d'un simple clic et Pro auto-traduction",
      "Parlez et traduisez en 36 langues",
      "Appels audio & vidéo HD",
      "Ajout par @ID et multi-appareils"
    ],
    "demoChat": {
      "tabLabel": "Français ↔ EN",
      "inSrc": "Bonjour ! Es-tu disponible pour un appel aujourd'hui ?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Oui ! Lançons un appel audio ou vidéo sur LidyTalk."
    }
  },
  "de": {
    "keywords": "LidyTalk, mehrsprachiger Chat, Chat-Übersetzer, 36 Sprachen, Sprachanruf, Videoanruf, Sprachaustausch",
    "screenshotsTitle": "Abgerundetes Design für Gespräche ohne Grenzen",
    "screenshotsSubtitle": "Verfeinerte abgerundete Oberfläche für 36-Sprachen-übersetztes Messaging, Sprachtranskription und HD-Anrufe.",
    "screenshotCaptions": [
      "Ein Fingertipp & Pro automatische Übersetzung",
      "Sprechen & übersetzen in 36 Sprachen",
      "HD-Sprach- & Videoanrufe",
      "@ID-Freunde & Gerätesync"
    ],
    "demoChat": {
      "tabLabel": "Deutsch ↔ EN",
      "inSrc": "Hallo! Hast du heute Zeit für ein kurzes Telefonat?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ja! Lass uns direkt einen Sprach- oder Videoanruf auf LidyTalk starten."
    }
  },
  "ar": {
    "keywords": "LidyTalk، دردشة متعددة اللغات، مترجم الدردشة، 36 لغة، مكالمة صوتية، مكالمة مرئية، تبادل لغوي",
    "screenshotsTitle": "تصميم دائري عصري لمحادثات بلا حواجز",
    "screenshotsSubtitle": "واجهة مستديرة مُحسّنة مُصممة لترجمة الدردشة متعددة اللغات، والتدقيق الصوتي، والمكالمات عالية الدقة.",
    "screenshotCaptions": [
      "نقرة واحدة و Pro ترجمة تلقائية",
      "تحدث وترجم عبر 36 لغة",
      "مكالمات صوت وفيديو عالية الدقة",
      "إضافة الأصدقاء عبر @ID والمزامنة"
    ],
    "demoChat": {
      "tabLabel": "العربية ↔ EN",
      "inSrc": "مرحبًا! هل أنت متفرغ لإجراء مكالمة اليوم؟",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "نعم! لنبدأ مكالمة صوتية أو مرئية على LidyTalk الآن."
    }
  },
  "hi": {
    "keywords": "LidyTalk, बहुभाषी चैट, चैट अनुवादक, 36 भाषाएँ, आवाज कॉल, वीडियो कॉल, भाषा का आदान-प्रदान",
    "screenshotsTitle": "बेहतर वैश्विक बातचीत के लिए नया राउंड डिज़ाइन",
    "screenshotsSubtitle": "36-भाषा अनुवादित संदेश, आवाज ट्रांसक्रिप्शन और HD कॉल के लिए निर्मित गोल किनारों का इंटरफ़ेस।",
    "screenshotCaptions": [
      "एक-टैप और प्रो ऑटो अनुवाद",
      "36 भाषाओं में बोलें और अनुवाद करें",
      "HD वॉइस और वीडियो कॉल प्लेबैक",
      "@ID मित्र और डिवाइस सिंक"
    ],
    "demoChat": {
      "tabLabel": "हिन्दी ↔ EN",
      "inSrc": "नमस्ते! क्या आप आज कॉल पर बात करने के लिए खाली हैं?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "हाँ! चलिए LidyTalk पर वॉइस या वीडियो कॉल शुरू करते हैं।"
    }
  },
  "fil": {
    "keywords": "LidyTalk, pag-uusap na may salin, tagasalin ng chat, 36 na wika, tawag sa boses, video calling, pagpapalitan ng wika",
    "screenshotsTitle": "Pinong Rounded Design para sa Usapang Walang Hadlang",
    "screenshotsSubtitle": "Pinahusay na bilog na interface na binuo para sa 36-wika na salin sa pagmemensahe, pag-transcribe ng boses, at HD calls.",
    "screenshotCaptions": [
      "Isang tap at Pro auto translation",
      "Magsalita at magsalin sa 36 na wika",
      "HD voice at video call playback",
      "@ID na kaibigan at device sync"
    ],
    "demoChat": {
      "tabLabel": "Filipino ↔ EN",
      "inSrc": "Kumusta! Libre ka ba para sa isang tawag ngayon?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Oo! Simulan natin ang voice o video call sa LidyTalk."
    }
  },
  "it": {
    "keywords": "LidyTalk, chat multilingue, traduttore di chat, 36 lingue, chiamata vocale, chiamata video, scambio linguistico",
    "screenshotsTitle": "Design Arrotondato per Conversazioni Senza Confini",
    "screenshotsSubtitle": "Interfaccia arrotondata raffinata per messaggi tradotti in 36 lingue, trascrizione vocale e chiamate HD.",
    "screenshotCaptions": [
      "Traduzione con un tocco e Pro automatica",
      "Parla e traduci in 36 lingue",
      "Chiamate vocali e video in HD",
      "Amici tramite @ID e sincronizzazione"
    ],
    "demoChat": {
      "tabLabel": "Italiano ↔ EN",
      "inSrc": "Ciao! Hai tempo per una chiamata oggi?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Sì! Iniziamo subito una chiamata vocale o video su LidyTalk."
    }
  },
  "ru": {
    "keywords": "LidyTalk, многоязычный чат, переводчик чата, 36 языков, голосовой звонок, видеозвонок, языковой обмен",
    "screenshotsTitle": "Обновлённый скруглённый дизайн для свободного общения",
    "screenshotsSubtitle": "Улучшенный закругленный интерфейс, разработанный для многоязычного перевода сообщений, транскрипции голоса и HD звонков.",
    "screenshotCaptions": [
      "Перевод в один клик и Pro автоперевод",
      "Голос и перевод на 36 языках",
      "HD аудио- и видеозвонки",
      "Поиск по @ID и синхронизация"
    ],
    "demoChat": {
      "tabLabel": "Русский ↔ EN",
      "inSrc": "Привет! У тебя есть время созвониться сегодня?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Да! Давай начнём голосовой или видеозвонок в LidyTalk."
    }
  },
  "tr": {
    "keywords": "LidyTalk, çoklu dil sohbet, sohbet çevirmeni, 36 dil, sesli arama, görüntülü arama, dil değişimi",
    "screenshotsTitle": "Sınırsız Sohbet için Yenilenen Yuvarlatılmış Tasarım",
    "screenshotsSubtitle": "36 dilde çevrilmiş mesajlaşma, ses transkripsiyonu ve HD aramalar için tasarlanmış, inceltilmiş yuvarlak arayüz.",
    "screenshotCaptions": [
      "Tek tuşla ve Pro otomatik çeviri",
      "36 dilde konuş ve çevir",
      "HD sesli ve görüntülü aramalar",
      "@ID ile arkadaş ekleme ve senkron"
    ],
    "demoChat": {
      "tabLabel": "Türkçe ↔ EN",
      "inSrc": "Merhaba! Bugün görüşme yapmak için müsait misin?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Evet! Hemen LidyTalk üzerinden sesli veya görüntülü arama başlatalım."
    }
  },
  "nl": {
    "keywords": "LidyTalk, meertalige chat, chat-vertaler, 36 talen, stemoproep, videooproep, taaluitwisseling",
    "screenshotsTitle": "Afgerond Design voor Moeiteloze Gesprekken",
    "screenshotsSubtitle": "Verfijnde afgeronde interface gebouwd voor 36-taal vertaalde berichten, stemtranscriptie en HD-oproepen.",
    "screenshotCaptions": [
      "Eén-tap & Pro automatische vertaling",
      "Spreek & vertaal in 36 talen",
      "HD spraak- & videogesprekken",
      "@ID-vrienden & apparaatsync"
    ],
    "demoChat": {
      "tabLabel": "Nederlands ↔ EN",
      "inSrc": "Hallo! Heb je vandaag tijd om even te bellen?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ja! Laten we een spraak- of videogesprek starten op LidyTalk."
    }
  },
  "pl": {
    "keywords": "LidyTalk, multijęzyczny czat, translator czatu, 36 języków, wywołanie głosowe, wywołanie wideo, wymiana językowa",
    "screenshotsTitle": "Zaokrąglony Interfejs do Rozmów Bez Barier",
    "screenshotsSubtitle": "Wyrafinowany, zaokrąglony interfejs zaprojektowany do 36-językowego tłumaczenia wiadomości, transkrypcji głosowej i wywołań w jakości HD.",
    "screenshotCaptions": [
      "Tłumaczenie jednym kliknięciem i automatyczne tłumaczenie",
      "Mów i tłumacz w 36 językach",
      "Rozmowy głosowe i wideo HD",
      "Znajomi po @ID i synchronizacja"
    ],
    "demoChat": {
      "tabLabel": "Polski ↔ EN",
      "inSrc": "Cześć! Masz dziś chwilę na krótką rozmowę?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Tak! Zacznijmy rozmowę głosową lub wideo w LidyTalk."
    }
  },
  "uk": {
    "keywords": "LidyTalk, багатомовний чат, чат-перекладач, 36 мов, голосовий дзвінок, відеодзвінок, обмін мовами",
    "screenshotsTitle": "Оновлений заокруглений дизайн для вільного спілкування",
    "screenshotsSubtitle": "Згладкий закруглений інтерфейс, розроблений для багатомовної розшифровки повідомлень, транскрипції голосу та HD дзвінків.",
    "screenshotCaptions": [
      "Переклад одним дотиком та Pro автоматичний переклад",
      "Голос і переклад 36 мовами",
      "HD голосові та відеодзвінки",
      "Друзі за @ID і синхронізація"
    ],
    "demoChat": {
      "tabLabel": "Українська ↔ EN",
      "inSrc": "Привіт! У тебе є час поговорити сьогодні?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Так! Розпочнімо голосовий або відеодзвінок у LidyTalk."
    }
  },
  "ms": {
    "keywords": "LidyTalk, sembang multibahasa, juruterjemah sembang, 36 bahasa, panggilan suara, panggilan video, pertukaran bahasa",
    "screenshotsTitle": "Reka Bentuk Bulat Moden untuk Perbualan Global",
    "screenshotsSubtitle": "Paparan bulat yang telah disempurnakan dibina untuk penghantaran mesej yang diterjemahkan 36 bahasa, pengecilan suara, dan panggilan HD.",
    "screenshotCaptions": [
      "Satu ketikan & auto-terjemah Pro",
      "Bertutur & terjemah dalam 36 bahasa",
      "Panggilan suara & video HD",
      "Tambah rakan @ID & penyegerakan"
    ],
    "demoChat": {
      "tabLabel": "Melayu ↔ EN",
      "inSrc": "Hai! Adakah anda mempunyai masa untuk berbual hari ini?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ya! Mari mulakan panggilan suara atau video di LidyTalk."
    }
  },
  "sv": {
    "keywords": "LidyTalk, flerspråkig chatt, chattöversättare, 36 språk, röstsamtal, videosamtal, språkbyte",
    "screenshotsTitle": "Rundad Design för Smidiga Samtal Över Gränser",
    "screenshotsSubtitle": "Förfinad rundad gränssnitt byggt för 36-språk flerspråkig meddelandöversättning, rösttranskribering och HD-samtal.",
    "screenshotCaptions": [
      "Översättning med ett knapptryck & Pro auto-översättning",
      "Tala och översätt på 36 språk",
      "HD-röst- och videosamtal",
      "Lägg till vänner via @ID"
    ],
    "demoChat": {
      "tabLabel": "Svenska ↔ EN",
      "inSrc": "Hej! Har du tid för ett samtal i dag?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ja! Låt oss starta ett röst- eller videosamtal i LidyTalk."
    }
  },
  "da": {
    "keywords": "LidyTalk, flerspråklig chat, chat translator, 36 sprog, stemmeopkald, videoopkald, sprogudveksling",
    "screenshotsTitle": "Afrundet Design til Ubesværede Samtaler",
    "screenshotsSubtitle": "Forfinet afrundet interface bygget til 36-sprog oversat besked, stemmetranskription og HD opkald.",
    "screenshotCaptions": [
      "Et tryk & Pro auto oversættelse",
      "Tal og oversæt på 36 sprog",
      "HD-tale- og videoopkald",
      "Venner via @ID & enhedssynk"
    ],
    "demoChat": {
      "tabLabel": "Dansk ↔ EN",
      "inSrc": "Hej! Har du tid til et opkald i dag?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ja! Lad os starte et tale- eller videoopkald i LidyTalk."
    }
  },
  "no": {
    "keywords": "LidyTalk, flerspråklig chat, chat oversettelse, 36 språk, stemmekall, videoanrop, språkutveksling",
    "screenshotsTitle": "Avrundet Design for Sømløse Samtaler",
    "screenshotsSubtitle": "Finpuset rundt grensesnitt bygget for 36-språks oversettelsessending, stemmetranskripsjon og HD anrop.",
    "screenshotCaptions": [
      "Oversettelse med ett trykk & Pro auto-oversettelse",
      "Snakk og oversett på 36 språk",
      "HD-tale- og videosamtaler",
      "Legg til venner med @ID"
    ],
    "demoChat": {
      "tabLabel": "Norsk ↔ EN",
      "inSrc": "Hei! Har du tid til en samtale i dag?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ja! La oss starte en tale- eller videosamtale på LidyTalk."
    }
  },
  "fi": {
    "keywords": "LidyTalk, monikielinen chat, chat-translator, 36 kieltä, ääni-puhelu, videopuhelu, kielenvaihto",
    "screenshotsTitle": "Pyöristetty Ulkoasu Vaivattomiin Keskusteluihin",
    "screenshotsSubtitle": "Hienosäädetty pyöreä käyttöliittymä 36-kieliselle käännetylle viestinnälle, äänen transkriptiolle ja HD-puheluille.",
    "screenshotCaptions": [
      "Yhden napin & Pro automaattinen käännös",
      "Puhu ja käännä 36 kielellä",
      "HD-ääni- ja videopuhelut",
      "Ystävät @ID:llä ja synkronointi"
    ],
    "demoChat": {
      "tabLabel": "Suomi ↔ EN",
      "inSrc": "Hei! Onko sinulla tänään aikaa puhelulle?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Kyllä! Aloitetaan ääni- tai videopuhelu LidyTalkissa."
    }
  },
  "cs": {
    "keywords": "LidyTalk, multijazyčný chat, chatový překladač, 36 jazyků, hlasový hovor, video hovor, jazykový výměnný program",
    "screenshotsTitle": "Zaoblený Design pro Plynulé Konverzace",
    "screenshotsSubtitle": "Zjemněný zaoblený rozhraní navržený pro 36-jazykový překládaný chat, transkripci hlasu a HD hovory.",
    "screenshotCaptions": [
      "Jedním klepnutím a automatický překlad Pro",
      "Mluvte a překládejte ve 36 jazycích",
      "HD hlasové a videohovory",
      "Přátelé přes @ID a synchronizace"
    ],
    "demoChat": {
      "tabLabel": "Čeština ↔ EN",
      "inSrc": "Ahoj! Máš dnes čas na krátký hovor?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ano! Pojďme začít hlasový nebo videohovor na LidyTalk."
    }
  },
  "ro": {
    "keywords": "LidyTalk, chat multilingv, translator de chat, 36 de limbi, apel voce, apel video, schimb de limbi",
    "screenshotsTitle": "Design Rotunjit pentru Conversații Fără Bariere",
    "screenshotsSubtitle": "Interfață rotunjită rafinată construită pentru mesagerie tradusă în 36 de limbi, transcriere vocală și apeluri HD.",
    "screenshotCaptions": [
      "Traducere cu un singur clic și automată Pro",
      "Vorbește și tradu în 36 de limbi",
      "Apeluri audio și video HD",
      "Prieteni prin @ID și sincronizare"
    ],
    "demoChat": {
      "tabLabel": "Română ↔ EN",
      "inSrc": "Salut! Ai timp pentru un apel astăzi?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Da! Hai să începem un apel audio sau video pe LidyTalk."
    }
  },
  "hu": {
    "keywords": "LidyTalk, többnyelvű csevegés, csevegés fordító, 36 nyelven, hanghívás, videohívás, nyelvi csere",
    "screenshotsTitle": "Lekerekített Dizájn a Határtalan Beszélgetésekhez",
    "screenshotsSubtitle": "Finomított lekerekített felület, melyet 36 nyelven fordított üzenetküldéshez, hangszórtáshoz és HD hívásokhoz építették.",
    "screenshotCaptions": [
      "Egy-kattintós és Pro automatikus fordítás",
      "Beszélj és fordíts 36 nyelven",
      "HD hang- és videohívások",
      "Ismerősök @ID alapján és szinkron"
    ],
    "demoChat": {
      "tabLabel": "Magyar ↔ EN",
      "inSrc": "Szia! Ráérsz ma egy hívásra?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Igen! Indítsunk hang- vagy videohívást a LidyTalkon."
    }
  },
  "el": {
    "keywords": "LidyTalk, πολλαγότοπος chat, chat translator, 36 γλώσσες, φωνητική κλήση, βίντεο κλήση, ανταλλαγή γλώσσας",
    "screenshotsTitle": "Στρογγυλεμένος Σχεδιασμός για Εύκολη Επικοινωνία",
    "screenshotsSubtitle": "Βελτιωμένη στρογγυλή διεπαφή κατασκευασμένη για πολλαγότοπο μεταφρασμένη συνομιλία, μεταγραφή φωνής και HD κλήσεις.",
    "screenshotCaptions": [
      "Μετάφραση με ένα άγγιγμα & αυτόματη μετάφραση Pro",
      "Μιλήστε & μεταφράστε σε 36 γλώσσες",
      "Κλήσεις φωνής & βίντεο HD",
      "Φίλοι με @ID & συγχρονισμός"
    ],
    "demoChat": {
      "tabLabel": "Ελληνικά ↔ EN",
      "inSrc": "Γεια! Έχεις χρόνο για μια κλήση σήμερα;",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Ναι! Ας ξεκινήσουμε μια κλήση φωνής ή βίντεο στο LidyTalk."
    }
  },
  "he": {
    "keywords": "LidyTalk, צ'אט רב לשוני, תרגום צ'אט, 36 שפות, קריאה קולית, קריאה ווידאו, חילופי שפה",
    "screenshotsTitle": "עיצוב מעוגל ונוח לשיחות ללא מחסומי שפה",
    "screenshotsSubtitle": "ממשק מעוגל משופר לבניית הודעות צ'אט רב לשוניות, תמלול קולי וקריאות HD.",
    "screenshotCaptions": [
      "תרגום של טצ' אחד & תרגום אוטומטי Pro",
      "דיבור ותרגום ב-36 שפות",
      "שיחות קול ווידאו באיכות HD",
      "הוספת חברים לפי @ID וסנכרון"
    ],
    "demoChat": {
      "tabLabel": "עברית ↔ EN",
      "inSrc": "שלום! יש לך זמן לשיחה היום?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "כן! בוא נתחיל שיחת קול או וידאו ב-LidyTalk."
    }
  },
  "fa": {
    "keywords": "LidyTalk، چت چندزبانه، مترجم چت، 36 زبان، تماس صوتی، تماس تصویری، تبادل زبان",
    "screenshotsTitle": "طراحی گرد و مدرن برای گفتگوی بی‌مرز",
    "screenshotsSubtitle": "رابط کاربری گرد و پالایش شده ساخته شده برای ترجمه چندزبانه پیام‌رسانی، ترنسکریبسی صوتی و تماس‌های HD.",
    "screenshotCaptions": [
      "ترجمه یک لمسی و خودکار Pro",
      "گفتگو و ترجمه به ۳۶ زبان",
      "تماس صوتی و تصویری HD",
      "افزودن دوست با @ID و همگام‌سازی"
    ],
    "demoChat": {
      "tabLabel": "فارسی ↔ EN",
      "inSrc": "سلام! امروز برای یک تماس وقت دارید؟",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "بله! بیایید همین حالا تماس صوتی یا تصویری را در LidyTalk شروع کنیم."
    }
  },
  "ur": {
    "keywords": "LidyTalk, mulṭi-zaban chat, chat translator, 36 languages, voice call, video call, language exchange",
    "screenshotsTitle": "آسان عالمی گفتگو کے لیے نیا راؤنڈ ڈیزائن",
    "screenshotsSubtitle": "Refined rounded interface built for 36-language translated messaging, voice transcription, aur HD calls.",
    "screenshotCaptions": [
      "Ek-tap & Pro auto translation",
      "36 زبانوں میں بولیں اور ترجمہ کریں",
      "HD وائس اور ویڈیو کال پلے بیک",
      "@ID دوست اور ڈیوائس سنک"
    ],
    "demoChat": {
      "tabLabel": "اردو ↔ EN",
      "inSrc": "السلام علیکم! کیا آپ آج کال پر بات کرنے کے لیے فارغ ہیں؟",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "جی ہاں! آئیے LidyTalk پر وائس یا ویڈیو کال شروع کرتے ہیں۔"
    }
  },
  "bn": {
    "keywords": "LidyTalk, বহুভাষিক চ্যাট, চ্যাট অনুবাদক, ৩৬ ভাষা, ভয়েস কল, ভিডিও কল, ভাষা বিনিময়",
    "screenshotsTitle": "সহজ বৈশ্বিক কথোপকথনের জন্য নতুন রাউন্ড ডিজাইন",
    "screenshotsSubtitle": "৩৬ ভাষায় অনুবাদিত মেসেজিং, ভয়েস ট্রান্সক্রিপশন এবং HD কলের জন্য তৈরি করা হয়েছে পরিমার্জিত গোলাকার ইন্টারফেস।",
    "screenshotCaptions": [
      "এক-ট্যাপ ও প্রো অটো অনুবাদ",
      "৩৬টি ভাষায় কথা বলুন ও অনুবাদ করুন",
      "HD ভয়েস ও ভিডিও কল প্লেব্যাক",
      "@ID বন্ধু ও ডিভাইস সিঙ্ক"
    ],
    "demoChat": {
      "tabLabel": "বাংলা ↔ EN",
      "inSrc": "হ্যালো! আজ কি আপনার কথা বলার সময় আছে?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "হ্যাঁ! চলুন LidyTalk-এ ভয়েস বা ভিডিও কল শুরু করি।"
    }
  },
  "ta": {
    "keywords": "LidyTalk, பல மொழி அரட்டை, அரட்டை மொழிபெயர்ப்பாளர், 36 மொழிகள், குரல் அழைப்பு, வீடியோ அழைப்பு, மொழி பரிமாற்றம்",
    "screenshotsTitle": "எளிதான உலகளாவிய உரையாடலுக்கு புதிய வட்ட வடிவமைப்பு",
    "screenshotsSubtitle": "36-மொழி மொழிபெயர்க்கப்பட்ட செய்தியிடல், குரல் டிரான்ஸ்கிரிப்ஷன் மற்றும் HD அழைப்புகளுக்காக வடிவமைக்கப்பட்ட ஒரு நேர்த்தியான வட்ட வடிவ இடைமுகம்.",
    "screenshotCaptions": [
      "ஒரு தொடுதலில் & Pro தானியங்கி மொழிபெயர்ப்பு",
      "36 மொழிகளில் பேசி மொழிபெயர்க்கவும்",
      "HD குரல் மற்றும் வீடியோ அழைப்புகள்",
      "@ID நண்பர்கள் மற்றும் சாதன ஒத்திசைவு"
    ],
    "demoChat": {
      "tabLabel": "தமிழ் ↔ EN",
      "inSrc": "வணக்கம்! இன்று அழைப்பில் பேச உங்களுக்கு நேரம் உள்ளதா?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "ஆம்! LidyTalk இல் குரல் அல்லது வீடியோ அழைப்பைத் தொடங்குவோம்."
    }
  },
  "hr": {
    "keywords": "LidyTalk, višeznačajni chat, chat translator, 36 jezika, glasovni poziv, video poziv, razmjena jezika",
    "screenshotsTitle": "Zaobljeni Dizajn za Razgovore Bez Granica",
    "screenshotsSubtitle": "Rafinirani zaokružen sučelje dizajniran za 36-jezični prevedeni messaging, glasovnu transkripciju i HD pozive.",
    "screenshotCaptions": [
      "Prijevod s jednim dodirom i automatski prijevod Pro",
      "Govorite i prevodite na 36 jezika",
      "HD glasovni i video pozivi",
      "Prijatelji putem @ID-a i sinkronizacija"
    ],
    "demoChat": {
      "tabLabel": "Hrvatski ↔ EN",
      "inSrc": "Bok! Imaš li danas vremena za kratki poziv?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Da! Pokrenimo glasovni ili video poziv na LidyTalku."
    }
  },
  "sk": {
    "keywords": "LidyTalk, multilíngový chat, chatový preklad, 36 jazykov, hlasové volanie, video volanie, jazykový výmenný program",
    "screenshotsTitle": "Zaoblený Dizajn pre Plynulé Rozhovory",
    "screenshotsSubtitle": "Vynovený zaoblený rozhranie vytvorený pre preklad chatu v 36 jazykoch, transkripciu hlasu a HD volania.",
    "screenshotCaptions": [
      "Preklad s jedným klepnutím a Pro automatický preklad",
      "Hovorte a prekladajte v 36 jazykoch",
      "HD hlasové a videohovory",
      "Priatelia cez @ID a synchronizácia"
    ],
    "demoChat": {
      "tabLabel": "Slovenčina ↔ EN",
      "inSrc": "Ahoj! Máš dnes čas na krátky hovor?",
      "inTr": "Hello! Are you free for a call today?",
      "outSrc": "Yes! Let's start a voice or video call on LidyTalk.",
      "outTr": "Áno! Začnime hlasový alebo videohovor na LidyTalk."
    }
  }
};
