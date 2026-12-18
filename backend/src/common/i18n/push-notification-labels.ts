export type SupportedNotificationLocale =
  | 'en'
  | 'ko'
  | 'ja'
  | 'zh'
  | 'es'
  | 'vi'
  | 'fr'
  | 'hi'
  | 'ar'
  | 'de'
  | 'th'
  | 'pt'
  | 'pt_BR'
  | 'fil'
  | 'id'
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

interface PushNotificationTemplateSet {
  someone: string;
  userFallback: string;
  defaultRoomName: string;
  hidePreviewBody: string;
  mentionedTitle: string;
  newMessageTitle: string;
  newMessageFallback: string;
  imageBody: string;
  videoBody: string;
  audioBody: string;
  fileBody: string;
  chatInviteTitle: string;
  chatInviteBody: string;
  voiceCallTitle: string;
  videoCallTitle: string;
  voiceCallBody: string;
  videoCallBody: string;
  callAcceptedTitle: string;
  callAcceptedBody: string;
  callDeclinedTitle: string;
  callDeclinedBody: string;
  callEndedTitle: string;
  callEndedBody: string;
}

export const PUSH_NOTIFICATION_TEMPLATES: Record<
  SupportedNotificationLocale,
  PushNotificationTemplateSet
> = {
  en: {
    someone: 'Someone',
    userFallback: 'User',
    defaultRoomName: 'a chat room',
    hidePreviewBody: 'New message received',
    mentionedTitle: '{sender} mentioned you',
    newMessageTitle: 'New message from {sender}',
    newMessageFallback: 'New message',
    imageBody: '{sender} sent an image',
    videoBody: '{sender} sent a video',
    audioBody: '{sender} sent an audio message',
    fileBody: '{sender} sent a file',
    chatInviteTitle: '{sender} invited you to a chat',
    chatInviteBody: 'You have been invited to join "{room}".',
    voiceCallTitle: 'Voice Call Invitation',
    videoCallTitle: 'Video Call Invitation',
    voiceCallBody: '{sender} is inviting you to a voice call.',
    videoCallBody: '{sender} is inviting you to a video call.',
    callAcceptedTitle: 'Call Accepted',
    callAcceptedBody: '{sender} accepted the call.',
    callDeclinedTitle: 'Call Declined',
    callDeclinedBody: '{sender} declined the call.',
    callEndedTitle: 'Call Ended',
    callEndedBody: 'Call cancelled',
  },
  ko: {
    someone: '상대방',
    userFallback: '사용자',
    defaultRoomName: '채팅방',
    hidePreviewBody: '새 메시지가 도착했습니다.',
    mentionedTitle: '{sender}님이 회원님을 언급했습니다',
    newMessageTitle: '{sender}님의 새 메시지',
    newMessageFallback: '새 메시지',
    imageBody: '{sender}님이 사진을 보냈습니다.',
    videoBody: '{sender}님이 동영상을 보냈습니다.',
    audioBody: '{sender}님이 음성 메시지를 보냈습니다.',
    fileBody: '{sender}님이 파일을 보냈습니다.',
    chatInviteTitle: '{sender}님이 채팅에 초대했습니다',
    chatInviteBody: '"{room}" 채팅방에 초대되었습니다.',
    voiceCallTitle: '음성통화 요청',
    videoCallTitle: '영상통화 요청',
    voiceCallBody: '{sender}님이 음성통화로 초대했습니다.',
    videoCallBody: '{sender}님이 영상통화로 초대했습니다.',
    callAcceptedTitle: '통화 수락됨',
    callAcceptedBody: '{sender}님이 통화를 수락했습니다.',
    callDeclinedTitle: '통화 거절됨',
    callDeclinedBody: '{sender}님이 통화를 거절했습니다.',
    callEndedTitle: '통화 종료',
    callEndedBody: '통화가 취소되었습니다.',
  },
  ja: {
    someone: '相手',
    userFallback: 'ユーザー',
    defaultRoomName: 'チャットルーム',
    hidePreviewBody: '新しいメッセージが届きました。',
    mentionedTitle: '{sender}さんがあなたをメンションしました',
    newMessageTitle: '{sender}さんからの新しいメッセージ',
    newMessageFallback: '新しいメッセージ',
    imageBody: '{sender}さんが画像を送信しました',
    videoBody: '{sender}さんが動画を送信しました',
    audioBody: '{sender}さんが音声メッセージを送信しました',
    fileBody: '{sender}さんがファイルを送信しました',
    chatInviteTitle: '{sender}さんがチャットに招待しました',
    chatInviteBody: '「{room}」に招待されました。',
    voiceCallTitle: '音声通話の着信',
    videoCallTitle: 'ビデオ通話の着信',
    voiceCallBody: '{sender}さんから音声通話の招待が届きました。',
    videoCallBody: '{sender}さんからビデオ通話の招待が届きました。',
    callAcceptedTitle: '通話が応答されました',
    callAcceptedBody: '{sender}さんが通話に応答しました。',
    callDeclinedTitle: '通話が拒否されました',
    callDeclinedBody: '{sender}さんが通話を拒否しました。',
    callEndedTitle: '通話終了',
    callEndedBody: '通話がキャンセルされました',
  },
  zh: {
    someone: '对方',
    userFallback: '用户',
    defaultRoomName: '聊天室',
    hidePreviewBody: '收到新消息。',
    mentionedTitle: '{sender} 提到了你',
    newMessageTitle: '来自 {sender} 的新消息',
    newMessageFallback: '新消息',
    imageBody: '{sender} 发送了一张图片',
    videoBody: '{sender} 发送了一段视频',
    audioBody: '{sender} 发送了一条语音消息',
    fileBody: '{sender} 发送了一个文件',
    chatInviteTitle: '{sender} 邀请你加入聊天',
    chatInviteBody: '你已被邀请加入“{room}”。',
    voiceCallTitle: '语音通话邀请',
    videoCallTitle: '视频通话邀请',
    voiceCallBody: '{sender} 邀请你进行语音通话。',
    videoCallBody: '{sender} 邀请你进行视频通话。',
    callAcceptedTitle: '通话已接听',
    callAcceptedBody: '{sender} 已接听通话。',
    callDeclinedTitle: '通话已拒绝',
    callDeclinedBody: '{sender} 拒绝了通话。',
    callEndedTitle: '通话已结束',
    callEndedBody: '通话已取消',
  },
  es: {
    someone: 'Alguien',
    userFallback: 'Usuario',
    defaultRoomName: 'una sala de chat',
    hidePreviewBody: 'Nuevo mensaje recibido.',
    mentionedTitle: '{sender} te mencionó',
    newMessageTitle: 'Nuevo mensaje de {sender}',
    newMessageFallback: 'Nuevo mensaje',
    imageBody: '{sender} envió una imagen',
    videoBody: '{sender} envió un video',
    audioBody: '{sender} envió un mensaje de audio',
    fileBody: '{sender} envió un archivo',
    chatInviteTitle: '{sender} te invitó a un chat',
    chatInviteBody: 'Has sido invitado a unirte a "{room}".',
    voiceCallTitle: 'Invitación a llamada de voz',
    videoCallTitle: 'Invitación a videollamada',
    voiceCallBody: '{sender} te invita a una llamada de voz.',
    videoCallBody: '{sender} te invita a una videollamada.',
    callAcceptedTitle: 'Llamada aceptada',
    callAcceptedBody: '{sender} aceptó la llamada.',
    callDeclinedTitle: 'Llamada rechazada',
    callDeclinedBody: '{sender} rechazó la llamada.',
    callEndedTitle: 'Llamada finalizada',
    callEndedBody: 'Llamada cancelada',
  },
  vi: {
    someone: 'Ai đó',
    userFallback: 'Người dùng',
    defaultRoomName: 'phòng trò chuyện',
    hidePreviewBody: 'Bạn có tin nhắn mới.',
    mentionedTitle: '{sender} đã nhắc đến bạn',
    newMessageTitle: 'Tin nhắn mới từ {sender}',
    newMessageFallback: 'Tin nhắn mới',
    imageBody: '{sender} đã gửi một hình ảnh',
    videoBody: '{sender} đã gửi một video',
    audioBody: '{sender} đã gửi một tin nhắn thoại',
    fileBody: '{sender} đã gửi một tệp',
    chatInviteTitle: '{sender} đã mời bạn vào cuộc trò chuyện',
    chatInviteBody: 'Bạn đã được mời tham gia "{room}".',
    voiceCallTitle: 'Lời mời gọi thoại',
    videoCallTitle: 'Lời mời gọi video',
    voiceCallBody: '{sender} đang mời bạn tham gia cuộc gọi thoại.',
    videoCallBody: '{sender} đang mời bạn tham gia cuộc gọi video.',
    callAcceptedTitle: 'Cuộc gọi đã được chấp nhận',
    callAcceptedBody: '{sender} đã chấp nhận cuộc gọi.',
    callDeclinedTitle: 'Cuộc gọi bị từ chối',
    callDeclinedBody: '{sender} đã từ chối cuộc gọi.',
    callEndedTitle: 'Cuộc gọi đã kết thúc',
    callEndedBody: 'Cuộc gọi đã bị hủy',
  },
  fr: {
    someone: 'Quelqu’un',
    userFallback: 'Utilisateur',
    defaultRoomName: 'un salon de discussion',
    hidePreviewBody: 'Nouveau message reçu.',
    mentionedTitle: '{sender} vous a mentionné',
    newMessageTitle: 'Nouveau message de {sender}',
    newMessageFallback: 'Nouveau message',
    imageBody: '{sender} a envoyé une image',
    videoBody: '{sender} a envoyé une vidéo',
    audioBody: '{sender} a envoyé un message vocal',
    fileBody: '{sender} a envoyé un fichier',
    chatInviteTitle: '{sender} vous a invité à une discussion',
    chatInviteBody: 'Vous avez été invité à rejoindre "{room}".',
    voiceCallTitle: 'Invitation à un appel vocal',
    videoCallTitle: 'Invitation à un appel vidéo',
    voiceCallBody: '{sender} vous invite à un appel vocal.',
    videoCallBody: '{sender} vous invite à un appel vidéo.',
    callAcceptedTitle: 'Appel accepté',
    callAcceptedBody: '{sender} a accepté l’appel.',
    callDeclinedTitle: 'Appel refusé',
    callDeclinedBody: '{sender} a refusé l’appel.',
    callEndedTitle: 'Appel terminé',
    callEndedBody: 'Appel annulé',
  },
  hi: {
    someone: 'कोई व्यक्ति',
    userFallback: 'उपयोगकर्ता',
    defaultRoomName: 'चैट रूम',
    hidePreviewBody: 'नया संदेश प्राप्त हुआ।',
    mentionedTitle: '{sender} ने आपका उल्लेख किया',
    newMessageTitle: '{sender} से नया संदेश',
    newMessageFallback: 'नया संदेश',
    imageBody: '{sender} ने एक छवि भेजी',
    videoBody: '{sender} ने एक वीडियो भेजा',
    audioBody: '{sender} ने एक ऑडियो संदेश भेजा',
    fileBody: '{sender} ने एक फ़ाइल भेजी',
    chatInviteTitle: '{sender} ने आपको चैट में आमंत्रित किया',
    chatInviteBody: 'आपको "{room}" में शामिल होने के लिए आमंत्रित किया गया है।',
    voiceCallTitle: 'वॉयस कॉल आमंत्रण',
    videoCallTitle: 'वीडियो कॉल आमंत्रण',
    voiceCallBody: '{sender} आपको वॉयस कॉल के लिए आमंत्रित कर रहे हैं।',
    videoCallBody: '{sender} आपको वीडियो कॉल के लिए आमंत्रित कर रहे हैं।',
    callAcceptedTitle: 'कॉल स्वीकार की गई',
    callAcceptedBody: '{sender} ने कॉल स्वीकार की।',
    callDeclinedTitle: 'कॉल अस्वीकार की गई',
    callDeclinedBody: '{sender} ने कॉल अस्वीकार की।',
    callEndedTitle: 'कॉल समाप्त हुई',
    callEndedBody: 'कॉल रद्द की गई',
  },
  ar: {
    someone: 'شخص ما',
    userFallback: 'مستخدم',
    defaultRoomName: 'غرفة دردشة',
    hidePreviewBody: 'تم استلام رسالة جديدة.',
    mentionedTitle: 'ذكرك {sender}',
    newMessageTitle: 'رسالة جديدة من {sender}',
    newMessageFallback: 'رسالة جديدة',
    imageBody: 'أرسل {sender} صورة',
    videoBody: 'أرسل {sender} مقطع فيديو',
    audioBody: 'أرسل {sender} رسالة صوتية',
    fileBody: 'أرسل {sender} ملفًا',
    chatInviteTitle: 'دعاك {sender} إلى محادثة',
    chatInviteBody: 'تمت دعوتك للانضمام إلى "{room}".',
    voiceCallTitle: 'دعوة لمكالمة صوتية',
    videoCallTitle: 'دعوة لمكالمة فيديو',
    voiceCallBody: 'يدعوك {sender} إلى مكالمة صوتية.',
    videoCallBody: 'يدعوك {sender} إلى مكالمة فيديو.',
    callAcceptedTitle: 'تم قبول المكالمة',
    callAcceptedBody: 'قبل {sender} المكالمة.',
    callDeclinedTitle: 'تم رفض المكالمة',
    callDeclinedBody: 'رفض {sender} المكالمة.',
    callEndedTitle: 'انتهت المكالمة',
    callEndedBody: 'تم إلغاء المكالمة',
  },
  de: {
    someone: 'Jemand',
    userFallback: 'Benutzer',
    defaultRoomName: 'einem Chatraum',
    hidePreviewBody: 'Neue Nachricht erhalten.',
    mentionedTitle: '{sender} hat dich erwähnt',
    newMessageTitle: 'Neue Nachricht von {sender}',
    newMessageFallback: 'Neue Nachricht',
    imageBody: '{sender} hat ein Bild gesendet',
    videoBody: '{sender} hat ein Video gesendet',
    audioBody: '{sender} hat eine Sprachnachricht gesendet',
    fileBody: '{sender} hat eine Datei gesendet',
    chatInviteTitle: '{sender} hat dich zu einem Chat eingeladen',
    chatInviteBody: 'Du wurdest eingeladen, „{room}“ beizutreten.',
    voiceCallTitle: 'Sprachanruf-Einladung',
    videoCallTitle: 'Videoanruf-Einladung',
    voiceCallBody: '{sender} lädt dich zu einem Sprachanruf ein.',
    videoCallBody: '{sender} lädt dich zu einem Videoanruf ein.',
    callAcceptedTitle: 'Anruf angenommen',
    callAcceptedBody: '{sender} hat den Anruf angenommen.',
    callDeclinedTitle: 'Anruf abgelehnt',
    callDeclinedBody: '{sender} hat den Anruf abgelehnt.',
    callEndedTitle: 'Anruf beendet',
    callEndedBody: 'Anruf abgebrochen',
  },
  th: {
    someone: 'มีคน',
    userFallback: 'ผู้ใช้',
    defaultRoomName: 'ห้องแชท',
    hidePreviewBody: 'ได้รับข้อความใหม่แล้ว',
    mentionedTitle: '{sender} ได้กล่าวถึงคุณ',
    newMessageTitle: 'ข้อความใหม่จาก {sender}',
    newMessageFallback: 'ข้อความใหม่',
    imageBody: '{sender} ได้ส่งรูปภาพ',
    videoBody: '{sender} ได้ส่งวิดีโอ',
    audioBody: '{sender} ได้ส่งข้อความเสียง',
    fileBody: '{sender} ได้ส่งไฟล์',
    chatInviteTitle: '{sender} ได้เชิญคุณเข้าร่วมแชท',
    chatInviteBody: 'คุณได้รับเชิญให้เข้าร่วม "{room}"',
    voiceCallTitle: 'คำเชิญโทรด้วยเสียง',
    videoCallTitle: 'คำเชิญวิดีโอคอล',
    voiceCallBody: '{sender} กำลังเชิญคุณเข้าร่วมการโทรด้วยเสียง',
    videoCallBody: '{sender} กำลังเชิญคุณเข้าร่วมวิดีโอคอล',
    callAcceptedTitle: 'รับสายแล้ว',
    callAcceptedBody: '{sender} รับสายแล้ว',
    callDeclinedTitle: 'ปฏิเสธสาย',
    callDeclinedBody: '{sender} ปฏิเสธสาย',
    callEndedTitle: 'สิ้นสุดการโทร',
    callEndedBody: 'ยกเลิกการโทรแล้ว',
  },
  pt: {
    someone: 'Alguém',
    userFallback: 'Utilizador',
    defaultRoomName: 'uma sala de chat',
    hidePreviewBody: 'Nova mensagem recebida.',
    mentionedTitle: '{sender} mencionou-te',
    newMessageTitle: 'Nova mensagem de {sender}',
    newMessageFallback: 'Nova mensagem',
    imageBody: '{sender} enviou uma imagem',
    videoBody: '{sender} enviou um vídeo',
    audioBody: '{sender} enviou uma mensagem de áudio',
    fileBody: '{sender} enviou um ficheiro',
    chatInviteTitle: '{sender} convidou-te para um chat',
    chatInviteBody: 'Foste convidado para te juntares a "{room}".',
    voiceCallTitle: 'Convite de chamada de voz',
    videoCallTitle: 'Convite de videochamada',
    voiceCallBody: '{sender} está a convidar-te para uma chamada de voz.',
    videoCallBody: '{sender} está a convidar-te para uma videochamada.',
    callAcceptedTitle: 'Chamada aceite',
    callAcceptedBody: '{sender} aceitou a chamada.',
    callDeclinedTitle: 'Chamada recusada',
    callDeclinedBody: '{sender} recusou a chamada.',
    callEndedTitle: 'Chamada terminada',
    callEndedBody: 'Chamada cancelada',
  },
  pt_BR: {
    someone: 'Alguém',
    userFallback: 'Usuário',
    defaultRoomName: 'uma sala de bate-papo',
    hidePreviewBody: 'Nova mensagem recebida.',
    mentionedTitle: '{sender} mencionou você',
    newMessageTitle: 'Nova mensagem de {sender}',
    newMessageFallback: 'Nova mensagem',
    imageBody: '{sender} enviou uma imagem',
    videoBody: '{sender} enviou um vídeo',
    audioBody: '{sender} enviou uma mensagem de áudio',
    fileBody: '{sender} enviou um arquivo',
    chatInviteTitle: '{sender} convidou você para um bate-papo',
    chatInviteBody: 'Você foi convidado para entrar em "{room}".',
    voiceCallTitle: 'Convite de chamada de voz',
    videoCallTitle: 'Convite de chamada de vídeo',
    voiceCallBody: '{sender} está convidando você para uma chamada de voz.',
    videoCallBody: '{sender} está convidando você para uma chamada de vídeo.',
    callAcceptedTitle: 'Chamada aceita',
    callAcceptedBody: '{sender} aceitou a chamada.',
    callDeclinedTitle: 'Chamada recusada',
    callDeclinedBody: '{sender} recusou a chamada.',
    callEndedTitle: 'Chamada encerrada',
    callEndedBody: 'Chamada cancelada',
  },
  fil: {
    someone: 'May isang tao',
    userFallback: 'User',
    defaultRoomName: 'isang chat room',
    hidePreviewBody: 'May bagong mensahe.',
    mentionedTitle: 'Binanggit ka ni {sender}',
    newMessageTitle: 'Bagong mensahe mula kay {sender}',
    newMessageFallback: 'Bagong mensahe',
    imageBody: 'Nagpadala si {sender} ng larawan',
    videoBody: 'Nagpadala si {sender} ng video',
    audioBody: 'Nagpadala si {sender} ng mensaheng audio',
    fileBody: 'Nagpadala si {sender} ng file',
    chatInviteTitle: 'Inimbitahan ka ni {sender} sa isang chat',
    chatInviteBody: 'Inimbitahan kang sumali sa "{room}".',
    voiceCallTitle: 'Imbitasyon sa Voice Call',
    videoCallTitle: 'Imbitasyon sa Video Call',
    voiceCallBody: 'Iniimbitahan ka ni {sender} sa isang voice call.',
    videoCallBody: 'Iniimbitahan ka ni {sender} sa isang video call.',
    callAcceptedTitle: 'Tinanggap ang Tawag',
    callAcceptedBody: 'Tinanggap ni {sender} ang tawag.',
    callDeclinedTitle: 'Tinanggihan ang Tawag',
    callDeclinedBody: 'Tinanggihan ni {sender} ang tawag.',
    callEndedTitle: 'Natapos ang Tawag',
    callEndedBody: 'Kinansela ang tawag',
  },
  id: {
    someone: 'Seseorang',
    userFallback: 'Pengguna',
    defaultRoomName: 'ruang obrolan',
    hidePreviewBody: 'Pesan baru diterima.',
    mentionedTitle: '{sender} menyebut Anda',
    newMessageTitle: 'Pesan baru dari {sender}',
    newMessageFallback: 'Pesan baru',
    imageBody: '{sender} mengirim gambar',
    videoBody: '{sender} mengirim video',
    audioBody: '{sender} mengirim pesan suara',
    fileBody: '{sender} mengirim berkas',
    chatInviteTitle: '{sender} mengundang Anda ke obrolan',
    chatInviteBody: 'Anda diundang untuk bergabung ke "{room}".',
    voiceCallTitle: 'Undangan Panggilan Suara',
    videoCallTitle: 'Undangan Panggilan Video',
    voiceCallBody: '{sender} mengundang Anda ke panggilan suara.',
    videoCallBody: '{sender} mengundang Anda ke panggilan video.',
    callAcceptedTitle: 'Panggilan Diterima',
    callAcceptedBody: '{sender} menerima panggilan.',
    callDeclinedTitle: 'Panggilan Ditolak',
    callDeclinedBody: '{sender} menolak panggilan.',
    callEndedTitle: 'Panggilan Berakhir',
    callEndedBody: 'Panggilan dibatalkan',
  },
  it: {
    someone: 'Qualcuno',
    userFallback: 'Utente',
    defaultRoomName: 'una chat',
    hidePreviewBody: 'Nuovo messaggio ricevuto.',
    mentionedTitle: '{sender} ti ha menzionato',
    newMessageTitle: 'Nuovo messaggio da {sender}',
    newMessageFallback: 'Nuovo messaggio',
    imageBody: '{sender} ha inviato un’immagine',
    videoBody: '{sender} ha inviato un video',
    audioBody: '{sender} ha inviato un messaggio audio',
    fileBody: '{sender} ha inviato un file',
    chatInviteTitle: '{sender} ti ha invitato a una chat',
    chatInviteBody: 'Sei stato invitato a unirti a "{room}".',
    voiceCallTitle: 'Invito a chiamata vocale',
    videoCallTitle: 'Invito a videochiamata',
    voiceCallBody: '{sender} ti sta invitando a una chiamata vocale.',
    videoCallBody: '{sender} ti sta invitando a una videochiamata.',
    callAcceptedTitle: 'Chiamata accettata',
    callAcceptedBody: '{sender} ha accettato la chiamata.',
    callDeclinedTitle: 'Chiamata rifiutata',
    callDeclinedBody: '{sender} ha rifiutato la chiamata.',
    callEndedTitle: 'Chiamata terminata',
    callEndedBody: 'Chiamata annullata',
  },
  ru: {
    someone: 'Кто-то',
    userFallback: 'Пользователь',
    defaultRoomName: 'чат',
    hidePreviewBody: 'Получено новое сообщение.',
    mentionedTitle: '{sender} упомянул(а) вас',
    newMessageTitle: 'Новое сообщение от {sender}',
    newMessageFallback: 'Новое сообщение',
    imageBody: '{sender} отправил(а) изображение',
    videoBody: '{sender} отправил(а) видео',
    audioBody: '{sender} отправил(а) голосовое сообщение',
    fileBody: '{sender} отправил(а) файл',
    chatInviteTitle: '{sender} пригласил(а) вас в чат',
    chatInviteBody: 'Вас пригласили присоединиться к «{room}».',
    voiceCallTitle: 'Приглашение на голосовой звонок',
    videoCallTitle: 'Приглашение на видеозвонок',
    voiceCallBody: '{sender} приглашает вас на голосовой звонок.',
    videoCallBody: '{sender} приглашает вас на видеозвонок.',
    callAcceptedTitle: 'Звонок принят',
    callAcceptedBody: '{sender} принял(а) звонок.',
    callDeclinedTitle: 'Звонок отклонён',
    callDeclinedBody: '{sender} отклонил(а) звонок.',
    callEndedTitle: 'Звонок завершён',
    callEndedBody: 'Звонок отменён',
  },
  tr: {
    someone: 'Birisi',
    userFallback: 'Kullanıcı',
    defaultRoomName: 'bir sohbet odası',
    hidePreviewBody: 'Yeni mesaj alındı.',
    mentionedTitle: '{sender} sizden bahsetti',
    newMessageTitle: '{sender} kişisinden yeni mesaj',
    newMessageFallback: 'Yeni mesaj',
    imageBody: '{sender} bir görsel gönderdi',
    videoBody: '{sender} bir video gönderdi',
    audioBody: '{sender} bir sesli mesaj gönderdi',
    fileBody: '{sender} bir dosya gönderdi',
    chatInviteTitle: '{sender} sizi bir sohbete davet etti',
    chatInviteBody: '"{room}" sohbetine katılmaya davet edildiniz.',
    voiceCallTitle: 'Sesli Arama Daveti',
    videoCallTitle: 'Görüntülü Arama Daveti',
    voiceCallBody: '{sender} sizi sesli aramaya davet ediyor.',
    videoCallBody: '{sender} sizi görüntülü aramaya davet ediyor.',
    callAcceptedTitle: 'Arama Kabul Edildi',
    callAcceptedBody: '{sender} aramayı kabul etti.',
    callDeclinedTitle: 'Arama Reddedildi',
    callDeclinedBody: '{sender} aramayı reddetti.',
    callEndedTitle: 'Arama Sonlandı',
    callEndedBody: 'Arama iptal edildi',
  },
  nl: {
    someone: 'Iemand',
    userFallback: 'Gebruiker',
    defaultRoomName: 'een chatroom',
    hidePreviewBody: 'Nieuw bericht ontvangen.',
    mentionedTitle: '{sender} heeft je genoemd',
    newMessageTitle: 'Nieuw bericht van {sender}',
    newMessageFallback: 'Nieuw bericht',
    imageBody: '{sender} heeft een afbeelding gestuurd',
    videoBody: '{sender} heeft een video gestuurd',
    audioBody: '{sender} heeft een spraakbericht gestuurd',
    fileBody: '{sender} heeft een bestand gestuurd',
    chatInviteTitle: '{sender} heeft je uitgenodigd voor een chat',
    chatInviteBody: 'Je bent uitgenodigd om deel te nemen aan "{room}".',
    voiceCallTitle: 'Uitnodiging voor spraakoproep',
    videoCallTitle: 'Uitnodiging voor video-oproep',
    voiceCallBody: '{sender} nodigt je uit voor een spraakoproep.',
    videoCallBody: '{sender} nodigt je uit voor een video-oproep.',
    callAcceptedTitle: 'Oproep geaccepteerd',
    callAcceptedBody: '{sender} heeft de oproep geaccepteerd.',
    callDeclinedTitle: 'Oproep geweigerd',
    callDeclinedBody: '{sender} heeft de oproep geweigerd.',
    callEndedTitle: 'Oproep beëindigd',
    callEndedBody: 'Oproep geannuleerd',
  },
  pl: {
    someone: 'Ktoś',
    userFallback: 'Użytkownik',
    defaultRoomName: 'czat',
    hidePreviewBody: 'Otrzymano nową wiadomość.',
    mentionedTitle: '{sender} wspomniał(a) o Tobie',
    newMessageTitle: 'Nowa wiadomość od {sender}',
    newMessageFallback: 'Nowa wiadomość',
    imageBody: '{sender} wysłał(a) obraz',
    videoBody: '{sender} wysłał(a) wideo',
    audioBody: '{sender} wysłał(a) wiadomość głosową',
    fileBody: '{sender} wysłał(a) plik',
    chatInviteTitle: '{sender} zaprosił(a) Cię na czat',
    chatInviteBody: 'Zaproszono Cię do dołączenia do „{room}”.',
    voiceCallTitle: 'Zaproszenie na rozmowę głosową',
    videoCallTitle: 'Zaproszenie na rozmowę wideo',
    voiceCallBody: '{sender} zaprasza Cię na rozmowę głosową.',
    videoCallBody: '{sender} zaprasza Cię na rozmowę wideo.',
    callAcceptedTitle: 'Połączenie odebrane',
    callAcceptedBody: '{sender} odebrał(a) połączenie.',
    callDeclinedTitle: 'Połączenie odrzucone',
    callDeclinedBody: '{sender} odrzucił(a) połączenie.',
    callEndedTitle: 'Połączenie zakończone',
    callEndedBody: 'Połączenie anulowane',
  },
  uk: {
    someone: 'Хтось',
    userFallback: 'Користувач',
    defaultRoomName: 'чат',
    hidePreviewBody: 'Отримано нове повідомлення.',
    mentionedTitle: '{sender} згадав(ла) вас',
    newMessageTitle: 'Нове повідомлення від {sender}',
    newMessageFallback: 'Нове повідомлення',
    imageBody: '{sender} надіслав(ла) зображення',
    videoBody: '{sender} надіслав(ла) відео',
    audioBody: '{sender} надіслав(ла) голосове повідомлення',
    fileBody: '{sender} надіслав(ла) файл',
    chatInviteTitle: '{sender} запросив(ла) вас у чат',
    chatInviteBody: 'Вас запрошено приєднатися до «{room}».',
    voiceCallTitle: 'Запрошення на голосовий дзвінок',
    videoCallTitle: 'Запрошення на відеодзвінок',
    voiceCallBody: '{sender} запрошує вас на голосовий дзвінок.',
    videoCallBody: '{sender} запрошує вас на відеодзвінок.',
    callAcceptedTitle: 'Дзвінок прийнято',
    callAcceptedBody: '{sender} прийняв(ла) дзвінок.',
    callDeclinedTitle: 'Дзвінок відхилено',
    callDeclinedBody: '{sender} відхилив(ла) дзвінок.',
    callEndedTitle: 'Дзвінок завершено',
    callEndedBody: 'Дзвінок скасовано',
  },
  ms: {
    someone: 'Seseorang',
    userFallback: 'Pengguna',
    defaultRoomName: 'bilik sembang',
    hidePreviewBody: 'Mesej baharu diterima.',
    mentionedTitle: '{sender} menyebut anda',
    newMessageTitle: 'Mesej baharu daripada {sender}',
    newMessageFallback: 'Mesej baharu',
    imageBody: '{sender} menghantar imej',
    videoBody: '{sender} menghantar video',
    audioBody: '{sender} menghantar mesej suara',
    fileBody: '{sender} menghantar fail',
    chatInviteTitle: '{sender} menjemput anda ke sembang',
    chatInviteBody: 'Anda telah dijemput untuk menyertai "{room}".',
    voiceCallTitle: 'Jemputan Panggilan Suara',
    videoCallTitle: 'Jemputan Panggilan Video',
    voiceCallBody: '{sender} menjemput anda ke panggilan suara.',
    videoCallBody: '{sender} menjemput anda ke panggilan video.',
    callAcceptedTitle: 'Panggilan Diterima',
    callAcceptedBody: '{sender} menerima panggilan.',
    callDeclinedTitle: 'Panggilan Ditolak',
    callDeclinedBody: '{sender} menolak panggilan.',
    callEndedTitle: 'Panggilan Tamat',
    callEndedBody: 'Panggilan dibatalkan',
  },
  sv: {
    someone: 'Någon',
    userFallback: 'Användare',
    defaultRoomName: 'ett chattrum',
    hidePreviewBody: 'Nytt meddelande mottaget.',
    mentionedTitle: '{sender} nämnde dig',
    newMessageTitle: 'Nytt meddelande från {sender}',
    newMessageFallback: 'Nytt meddelande',
    imageBody: '{sender} skickade en bild',
    videoBody: '{sender} skickade en video',
    audioBody: '{sender} skickade ett ljudmeddelande',
    fileBody: '{sender} skickade en fil',
    chatInviteTitle: '{sender} bjöd in dig till en chatt',
    chatInviteBody: 'Du har blivit inbjuden att gå med i "{room}".',
    voiceCallTitle: 'Inbjudan till röstsamtal',
    videoCallTitle: 'Inbjudan till videosamtal',
    voiceCallBody: '{sender} bjuder in dig till ett röstsamtal.',
    videoCallBody: '{sender} bjuder in dig till ett videosamtal.',
    callAcceptedTitle: 'Samtal besvarat',
    callAcceptedBody: '{sender} besvarade samtalet.',
    callDeclinedTitle: 'Samtal avvisat',
    callDeclinedBody: '{sender} avvisade samtalet.',
    callEndedTitle: 'Samtal avslutat',
    callEndedBody: 'Samtal avbrutet',
  },
  da: {
    someone: 'Nogen',
    userFallback: 'Bruger',
    defaultRoomName: 'et chatrum',
    hidePreviewBody: 'Ny besked modtaget.',
    mentionedTitle: '{sender} nævnte dig',
    newMessageTitle: 'Ny besked fra {sender}',
    newMessageFallback: 'Ny besked',
    imageBody: '{sender} sendte et billede',
    videoBody: '{sender} sendte en video',
    audioBody: '{sender} sendte en lydbesked',
    fileBody: '{sender} sendte en fil',
    chatInviteTitle: '{sender} inviterede dig til en chat',
    chatInviteBody: 'Du er blevet inviteret til at deltage i "{room}".',
    voiceCallTitle: 'Invitation til taleopkald',
    videoCallTitle: 'Invitation til videoopkald',
    voiceCallBody: '{sender} inviterer dig til et taleopkald.',
    videoCallBody: '{sender} inviterer dig til et videoopkald.',
    callAcceptedTitle: 'Opkald accepteret',
    callAcceptedBody: '{sender} accepterede opkaldet.',
    callDeclinedTitle: 'Opkald afvist',
    callDeclinedBody: '{sender} afviste opkaldet.',
    callEndedTitle: 'Opkald afsluttet',
    callEndedBody: 'Opkald annulleret',
  },
  no: {
    someone: 'Noen',
    userFallback: 'Bruker',
    defaultRoomName: 'et chatterom',
    hidePreviewBody: 'Ny melding mottatt.',
    mentionedTitle: '{sender} nevnte deg',
    newMessageTitle: 'Ny melding fra {sender}',
    newMessageFallback: 'Ny melding',
    imageBody: '{sender} sendte et bilde',
    videoBody: '{sender} sendte en video',
    audioBody: '{sender} sendte en lydmelding',
    fileBody: '{sender} sendte en fil',
    chatInviteTitle: '{sender} inviterte deg til en chat',
    chatInviteBody: 'Du har blitt invitert til å bli med i "{room}".',
    voiceCallTitle: 'Invitasjon til taleanrop',
    videoCallTitle: 'Invitasjon til videoanrop',
    voiceCallBody: '{sender} inviterer deg til et taleanrop.',
    videoCallBody: '{sender} inviterer deg til et videoanrop.',
    callAcceptedTitle: 'Anrop godtatt',
    callAcceptedBody: '{sender} godtok anropet.',
    callDeclinedTitle: 'Anrop avslått',
    callDeclinedBody: '{sender} avslo anropet.',
    callEndedTitle: 'Anrop avsluttet',
    callEndedBody: 'Anrop avbrutt',
  },
  fi: {
    someone: 'Joku',
    userFallback: 'Käyttäjä',
    defaultRoomName: 'keskusteluhuone',
    hidePreviewBody: 'Uusi viesti vastaanotettu.',
    mentionedTitle: '{sender} mainitsi sinut',
    newMessageTitle: 'Uusi viesti käyttäjältä {sender}',
    newMessageFallback: 'Uusi viesti',
    imageBody: '{sender} lähetti kuvan',
    videoBody: '{sender} lähetti videon',
    audioBody: '{sender} lähetti ääniviestin',
    fileBody: '{sender} lähetti tiedoston',
    chatInviteTitle: '{sender} kutsui sinut keskusteluun',
    chatInviteBody: 'Sinut on kutsuttu liittymään huoneeseen "{room}".',
    voiceCallTitle: 'Äänipuhelukutsu',
    videoCallTitle: 'Videopuhelukutsu',
    voiceCallBody: '{sender} kutsuu sinut äänipuheluun.',
    videoCallBody: '{sender} kutsuu sinut videopuheluun.',
    callAcceptedTitle: 'Puheluun vastattiin',
    callAcceptedBody: '{sender} vastasi puheluun.',
    callDeclinedTitle: 'Puhelu hylättiin',
    callDeclinedBody: '{sender} hylkäsi puhelun.',
    callEndedTitle: 'Puhelu päättyi',
    callEndedBody: 'Puhelu peruutettu',
  },
  cs: {
    someone: 'Někdo',
    userFallback: 'Uživatel',
    defaultRoomName: 'chatovací místnost',
    hidePreviewBody: 'Přijata nová zpráva.',
    mentionedTitle: '{sender} vás zmínil(a)',
    newMessageTitle: 'Nová zpráva od {sender}',
    newMessageFallback: 'Nová zpráva',
    imageBody: '{sender} poslal(a) obrázek',
    videoBody: '{sender} poslal(a) video',
    audioBody: '{sender} poslal(a) hlasovou zprávu',
    fileBody: '{sender} poslal(a) soubor',
    chatInviteTitle: '{sender} vás pozval(a) do chatu',
    chatInviteBody: 'Byli jste pozváni do místnosti „{room}“.',
    voiceCallTitle: 'Pozvánka k hlasovému hovoru',
    videoCallTitle: 'Pozvánka k videohovoru',
    voiceCallBody: '{sender} vás zve k hlasovému hovoru.',
    videoCallBody: '{sender} vás zve k videohovoru.',
    callAcceptedTitle: 'Hovor přijat',
    callAcceptedBody: '{sender} přijal(a) hovor.',
    callDeclinedTitle: 'Hovor odmítnut',
    callDeclinedBody: '{sender} odmítl(a) hovor.',
    callEndedTitle: 'Hovor ukončen',
    callEndedBody: 'Hovor zrušen',
  },
  ro: {
    someone: 'Cineva',
    userFallback: 'Utilizator',
    defaultRoomName: 'o cameră de chat',
    hidePreviewBody: 'Mesaj nou primit.',
    mentionedTitle: '{sender} te-a menționat',
    newMessageTitle: 'Mesaj nou de la {sender}',
    newMessageFallback: 'Mesaj nou',
    imageBody: '{sender} a trimis o imagine',
    videoBody: '{sender} a trimis un videoclip',
    audioBody: '{sender} a trimis un mesaj audio',
    fileBody: '{sender} a trimis un fișier',
    chatInviteTitle: '{sender} te-a invitat într-un chat',
    chatInviteBody: 'Ai fost invitat să te alături conversației "{room}".',
    voiceCallTitle: 'Invitație la apel vocal',
    videoCallTitle: 'Invitație la apel video',
    voiceCallBody: '{sender} te invită la un apel vocal.',
    videoCallBody: '{sender} te invită la un apel video.',
    callAcceptedTitle: 'Apel acceptat',
    callAcceptedBody: '{sender} a acceptat apelul.',
    callDeclinedTitle: 'Apel refuzat',
    callDeclinedBody: '{sender} a refuzat apelul.',
    callEndedTitle: 'Apel încheiat',
    callEndedBody: 'Apel anulat',
  },
  hu: {
    someone: 'Valaki',
    userFallback: 'Felhasználó',
    defaultRoomName: 'egy csevegőszoba',
    hidePreviewBody: 'Új üzenet érkezett.',
    mentionedTitle: '{sender} megemlített téged',
    newMessageTitle: 'Új üzenet tőle: {sender}',
    newMessageFallback: 'Új üzenet',
    imageBody: '{sender} képet küldött',
    videoBody: '{sender} videót küldött',
    audioBody: '{sender} hangüzenetet küldött',
    fileBody: '{sender} fájlt küldött',
    chatInviteTitle: '{sender} meghívott egy csevegésbe',
    chatInviteBody: 'Meghívást kaptál a(z) "{room}" szobába.',
    voiceCallTitle: 'Hanghívás-meghívó',
    videoCallTitle: 'Videohívás-meghívó',
    voiceCallBody: '{sender} hanghívásra hív téged.',
    videoCallBody: '{sender} videohívásra hív téged.',
    callAcceptedTitle: 'Hívás elfogadva',
    callAcceptedBody: '{sender} elfogadta a hívást.',
    callDeclinedTitle: 'Hívás elutasítva',
    callDeclinedBody: '{sender} elutasította a hívást.',
    callEndedTitle: 'Hívás véget ért',
    callEndedBody: 'Hívás megszakítva',
  },
  el: {
    someone: 'Κάποιος',
    userFallback: 'Χρήστης',
    defaultRoomName: 'μια συνομιλία',
    hidePreviewBody: 'Ελήφθη νέο μήνυμα.',
    mentionedTitle: 'Ο/Η {sender} σας ανέφερε',
    newMessageTitle: 'Νέο μήνυμα από {sender}',
    newMessageFallback: 'Νέο μήνυμα',
    imageBody: 'Ο/Η {sender} έστειλε μια εικόνα',
    videoBody: 'Ο/Η {sender} έστειλε ένα βίντεο',
    audioBody: 'Ο/Η {sender} έστειλε ένα ηχητικό μήνυμα',
    fileBody: 'Ο/Η {sender} έστειλε ένα αρχείο',
    chatInviteTitle: 'Ο/Η {sender} σας προσκάλεσε σε συνομιλία',
    chatInviteBody: 'Προσκληθήκατε να συμμετάσχετε στο "{room}".',
    voiceCallTitle: 'Πρόσκληση φωνητικής κλήσης',
    videoCallTitle: 'Πρόσκληση βιντεοκλήσης',
    voiceCallBody: 'Ο/Η {sender} σας καλεί σε φωνητική κλήση.',
    videoCallBody: 'Ο/Η {sender} σας καλεί σε βιντεοκλήση.',
    callAcceptedTitle: 'Η κλήση έγινε δεκτή',
    callAcceptedBody: 'Ο/Η {sender} αποδέχτηκε την κλήση.',
    callDeclinedTitle: 'Η κλήση απορρίφθηκε',
    callDeclinedBody: 'Ο/Η {sender} απέρριψε την κλήση.',
    callEndedTitle: 'Η κλήση έληξε',
    callEndedBody: 'Η κλήση ακυρώθηκε',
  },
  he: {
    someone: 'מישהו',
    userFallback: 'משתמש',
    defaultRoomName: 'חדר צ’אט',
    hidePreviewBody: 'התקבלה הודעה חדשה.',
    mentionedTitle: '{sender} הזכיר/ה אותך',
    newMessageTitle: 'הודעה חדשה מאת {sender}',
    newMessageFallback: 'הודעה חדשה',
    imageBody: '{sender} שלח/ה תמונה',
    videoBody: '{sender} שלח/ה סרטון',
    audioBody: '{sender} שלח/ה הודעה קולית',
    fileBody: '{sender} שלח/ה קובץ',
    chatInviteTitle: '{sender} הזמין/ה אותך לצ’אט',
    chatInviteBody: 'הוזמנת להצטרף אל "{room}".',
    voiceCallTitle: 'הזמנה לשיחה קולית',
    videoCallTitle: 'הזמנה לשיחת וידאו',
    voiceCallBody: '{sender} מזמין/ה אותך לשיחה קולית.',
    videoCallBody: '{sender} מזמין/ה אותך לשיחת וידאו.',
    callAcceptedTitle: 'השיחה נענתה',
    callAcceptedBody: '{sender} קיבל/ה את השיחה.',
    callDeclinedTitle: 'השיחה נדחתה',
    callDeclinedBody: '{sender} דחה/תה את השיחה.',
    callEndedTitle: 'השיחה הסתיימה',
    callEndedBody: 'השיחה בוטלה',
  },
  fa: {
    someone: 'شخصی',
    userFallback: 'کاربر',
    defaultRoomName: 'اتاق گفتگو',
    hidePreviewBody: 'پیام جدید دریافت شد.',
    mentionedTitle: '{sender} به شما اشاره کرد',
    newMessageTitle: 'پیام جدید از {sender}',
    newMessageFallback: 'پیام جدید',
    imageBody: '{sender} یک تصویر ارسال کرد',
    videoBody: '{sender} یک ویدیو ارسال کرد',
    audioBody: '{sender} یک پیام صوتی ارسال کرد',
    fileBody: '{sender} یک فایل ارسال کرد',
    chatInviteTitle: '{sender} شما را به گفتگو دعوت کرد',
    chatInviteBody: 'شما به عضویت در «{room}» دعوت شده‌اید.',
    voiceCallTitle: 'دعوت به تماس صوتی',
    videoCallTitle: 'دعوت به تماس تصویری',
    voiceCallBody: '{sender} شما را به یک تماس صوتی دعوت می‌کند.',
    videoCallBody: '{sender} شما را به یک تماس تصویری دعوت می‌کند.',
    callAcceptedTitle: 'تماس پذیرفته شد',
    callAcceptedBody: '{sender} تماس را پذیرفت.',
    callDeclinedTitle: 'تماس رد شد',
    callDeclinedBody: '{sender} تماس را رد کرد.',
    callEndedTitle: 'تماس پایان یافت',
    callEndedBody: 'تماس لغو شد',
  },
  ur: {
    someone: 'کوئی',
    userFallback: 'صارف',
    defaultRoomName: 'چیٹ روم',
    hidePreviewBody: 'نیا پیغام موصول ہوا۔',
    mentionedTitle: '{sender} نے آپ کا ذکر کیا',
    newMessageTitle: '{sender} کی طرف سے نیا پیغام',
    newMessageFallback: 'نیا پیغام',
    imageBody: '{sender} نے ایک تصویر بھیجی',
    videoBody: '{sender} نے ایک ویڈیو بھیجی',
    audioBody: '{sender} نے ایک آڈیو پیغام بھیجا',
    fileBody: '{sender} نے ایک فائل بھیجی',
    chatInviteTitle: '{sender} نے آپ کو چیٹ میں مدعو کیا',
    chatInviteBody: 'آپ کو "{room}" میں شامل ہونے کی دعوت دی گئی ہے۔',
    voiceCallTitle: 'وائس کال کی دعوت',
    videoCallTitle: 'ویڈیو کال کی دعوت',
    voiceCallBody: '{sender} آپ کو وائس کال پر مدعو کر رہے ہیں۔',
    videoCallBody: '{sender} آپ کو ویڈیو کال پر مدعو کر رہے ہیں۔',
    callAcceptedTitle: 'کال قبول کر لی گئی',
    callAcceptedBody: '{sender} نے کال قبول کر لی۔',
    callDeclinedTitle: 'کال مسترد کر دی گئی',
    callDeclinedBody: '{sender} نے کال مسترد کر دی۔',
    callEndedTitle: 'کال ختم ہو گئی',
    callEndedBody: 'کال منسوخ کر دی گئی',
  },
  bn: {
    someone: 'কেউ',
    userFallback: 'ব্যবহারকারী',
    defaultRoomName: 'একটি চ্যাট রুম',
    hidePreviewBody: 'নতুন বার্তা এসেছে।',
    mentionedTitle: '{sender} আপনাকে উল্লেখ করেছেন',
    newMessageTitle: '{sender} থেকে নতুন বার্তা',
    newMessageFallback: 'নতুন বার্তা',
    imageBody: '{sender} একটি ছবি পাঠিয়েছেন',
    videoBody: '{sender} একটি ভিডিও পাঠিয়েছেন',
    audioBody: '{sender} একটি অডিও বার্তা পাঠিয়েছেন',
    fileBody: '{sender} একটি ফাইল পাঠিয়েছেন',
    chatInviteTitle: '{sender} আপনাকে একটি চ্যাটে আমন্ত্রণ জানিয়েছেন',
    chatInviteBody: 'আপনাকে "{room}"-এ যোগ দেওয়ার জন্য আমন্ত্রণ জানানো হয়েছে।',
    voiceCallTitle: 'ভয়েস কলের আমন্ত্রণ',
    videoCallTitle: 'ভিডিও কলের আমন্ত্রণ',
    voiceCallBody: '{sender} আপনাকে একটি ভয়েস কলে আমন্ত্রণ জানাচ্ছেন।',
    videoCallBody: '{sender} আপনাকে একটি ভিডিও কলে আমন্ত্রণ জানাচ্ছেন।',
    callAcceptedTitle: 'কল গৃহীত হয়েছে',
    callAcceptedBody: '{sender} কলটি গ্রহণ করেছেন।',
    callDeclinedTitle: 'কল প্রত্যাখ্যান করা হয়েছে',
    callDeclinedBody: '{sender} কলটি প্রত্যাখ্যান করেছেন।',
    callEndedTitle: 'কল শেষ হয়েছে',
    callEndedBody: 'কল বাতিল করা হয়েছে',
  },
  ta: {
    someone: 'யாரோ ஒருவர்',
    userFallback: 'பயனர்',
    defaultRoomName: 'அரட்டை அறை',
    hidePreviewBody: 'புதிய செய்தி வந்துள்ளது.',
    mentionedTitle: '{sender} உங்களைக் குறிப்பிட்டார்',
    newMessageTitle: '{sender} இடமிருந்து புதிய செய்தி',
    newMessageFallback: 'புதிய செய்தி',
    imageBody: '{sender} ஒரு படத்தை அனுப்பினார்',
    videoBody: '{sender} ஒரு வீடியோவை அனுப்பினார்',
    audioBody: '{sender} ஒரு குரல் செய்தியை அனுப்பினார்',
    fileBody: '{sender} ஒரு கோப்பை அனுப்பினார்',
    chatInviteTitle: '{sender} உங்களை அரட்டைக்கு அழைத்தார்',
    chatInviteBody: '"{room}" அறையில் சேர உங்களுக்கு அழைப்பு வந்துள்ளது.',
    voiceCallTitle: 'குரல் அழைப்பு அழைப்பு',
    videoCallTitle: 'வீடியோ அழைப்பு அழைப்பு',
    voiceCallBody: '{sender} உங்களை குரல் அழைப்பிற்கு அழைக்கிறார்.',
    videoCallBody: '{sender} உங்களை வீடியோ அழைப்பிற்கு அழைக்கிறார்.',
    callAcceptedTitle: 'அழைப்பு ஏற்கப்பட்டது',
    callAcceptedBody: '{sender} அழைப்பை ஏற்றார்.',
    callDeclinedTitle: 'அழைப்பு நிராகரிக்கப்பட்டது',
    callDeclinedBody: '{sender} அழைப்பை நிராகரித்தார்.',
    callEndedTitle: 'அழைப்பு முடிந்தது',
    callEndedBody: 'அழைப்பு ரத்து செய்யப்பட்டது',
  },
  hr: {
    someone: 'Netko',
    userFallback: 'Korisnik',
    defaultRoomName: 'sobu za razgovor',
    hidePreviewBody: 'Primljena je nova poruka.',
    mentionedTitle: '{sender} vas je spomenuo/la',
    newMessageTitle: 'Nova poruka od {sender}',
    newMessageFallback: 'Nova poruka',
    imageBody: '{sender} je poslao/la sliku',
    videoBody: '{sender} je poslao/la videozapis',
    audioBody: '{sender} je poslao/la glasovnu poruku',
    fileBody: '{sender} je poslao/la datoteku',
    chatInviteTitle: '{sender} vas je pozvao/la u razgovor',
    chatInviteBody: 'Pozvani ste da se pridružite grupi "{room}".',
    voiceCallTitle: 'Poziv na glasovni poziv',
    videoCallTitle: 'Poziv na videopoziv',
    voiceCallBody: '{sender} vas poziva na glasovni poziv.',
    videoCallBody: '{sender} vas poziva na videopoziv.',
    callAcceptedTitle: 'Poziv prihvaćen',
    callAcceptedBody: '{sender} je prihvatio/la poziv.',
    callDeclinedTitle: 'Poziv odbijen',
    callDeclinedBody: '{sender} je odbio/la poziv.',
    callEndedTitle: 'Poziv završen',
    callEndedBody: 'Poziv otkazan',
  },
  sk: {
    someone: 'Niekto',
    userFallback: 'Používateľ',
    defaultRoomName: 'četovacia miestnosť',
    hidePreviewBody: 'Prijatá nová správa.',
    mentionedTitle: '{sender} vás spomenul(a)',
    newMessageTitle: 'Nová správa od {sender}',
    newMessageFallback: 'Nová správa',
    imageBody: '{sender} poslal(a) obrázok',
    videoBody: '{sender} poslal(a) video',
    audioBody: '{sender} poslal(a) zvukovú správu',
    fileBody: '{sender} poslal(a) súbor',
    chatInviteTitle: '{sender} vás pozval(a) do četu',
    chatInviteBody: 'Boli ste pozvaní do miestnosti „{room}“.',
    voiceCallTitle: 'Pozvánka na hlasový hovor',
    videoCallTitle: 'Pozvánka na videohovor',
    voiceCallBody: '{sender} vás pozýva na hlasový hovor.',
    videoCallBody: '{sender} vás pozýva na videohovor.',
    callAcceptedTitle: 'Hovor prijatý',
    callAcceptedBody: '{sender} prijal(a) hovor.',
    callDeclinedTitle: 'Hovor odmietnutý',
    callDeclinedBody: '{sender} odmietol(a) hovor.',
    callEndedTitle: 'Hovor ukončený',
    callEndedBody: 'Hovor zrušený',
  },
};

const SUPPORTED_SET = new Set<string>(Object.keys(PUSH_NOTIFICATION_TEMPLATES));

const ALIAS_MAP: Record<string, SupportedNotificationLocale> = {
  tl: 'fil',
  iw: 'he',
  in: 'id',
  nb: 'no',
  nn: 'no',
  zh_cn: 'zh',
  zh_hans: 'zh',
  zh_tw: 'zh',
  zh_hant: 'zh',
  pt_br: 'pt_BR',
};

/** Normalizes a client/BCP-47 locale tag to a supported push notification locale. */
export function normalizeNotificationLocale(raw?: string | null): SupportedNotificationLocale | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[-.@]+/g, '_');
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  if (ALIAS_MAP[lower]) {
    return ALIAS_MAP[lower];
  }
  if (SUPPORTED_SET.has(cleaned)) {
    return cleaned as SupportedNotificationLocale;
  }

  const base = lower.split('_')[0];
  if (ALIAS_MAP[base]) {
    return ALIAS_MAP[base];
  }
  if (SUPPORTED_SET.has(base)) {
    return base as SupportedNotificationLocale;
  }
  return null;
}

/** Resolves any stored or device locale to a concrete notification template locale, defaulting to English. */
export function resolveNotificationLocale(raw?: string | null): SupportedNotificationLocale {
  return normalizeNotificationLocale(raw) ?? 'en';
}

function interpolate(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    out = out.replaceAll(`{${key}}`, value);
  }
  return out;
}

export function formatChatMessagePushNotification(
  rawLocale: string | null | undefined,
  options: {
    senderName?: string | null;
    messageType: string;
    content?: string | null;
    isMentioned?: boolean;
    hidePreview?: boolean;
  },
): { title: string; body: string } {
  const t = PUSH_NOTIFICATION_TEMPLATES[resolveNotificationLocale(rawLocale)];
  if (options.hidePreview) {
    return {
      title: 'LidyTalk',
      body: t.hidePreviewBody,
    };
  }

  const sender = options.senderName?.trim() || t.someone;
  const title = interpolate(options.isMentioned ? t.mentionedTitle : t.newMessageTitle, { sender });

  let body: string;
  switch (options.messageType) {
    case 'text':
      body = options.content ?? t.newMessageFallback;
      break;
    case 'image':
      body = interpolate(t.imageBody, { sender });
      break;
    case 'video':
      body = interpolate(t.videoBody, { sender });
      break;
    case 'audio':
      body = options.content?.trim() || interpolate(t.audioBody, { sender });
      break;
    case 'file':
      body = interpolate(t.fileBody, { sender });
      break;
    default:
      body = t.hidePreviewBody;
  }

  return { title, body };
}

export function formatChatInvitePushNotification(
  rawLocale: string | null | undefined,
  options: {
    inviterName?: string | null;
    roomName?: string | null;
  },
): { title: string; body: string } {
  const t = PUSH_NOTIFICATION_TEMPLATES[resolveNotificationLocale(rawLocale)];
  const sender = options.inviterName?.trim() || t.someone;
  const room = options.roomName?.trim() || t.defaultRoomName;
  return {
    title: interpolate(t.chatInviteTitle, { sender }),
    body: interpolate(t.chatInviteBody, { room }),
  };
}

export function formatCallSignalPushNotification(
  rawLocale: string | null | undefined,
  event: 'invite' | 'accepted' | 'declined' | 'ended',
  options: {
    actorName?: string | null;
    callType?: 'audio' | 'video';
  } = {},
): { title: string; body: string } {
  const t = PUSH_NOTIFICATION_TEMPLATES[resolveNotificationLocale(rawLocale)];
  const sender =
    options.actorName?.trim() || (event === 'invite' ? t.someone : t.userFallback);

  switch (event) {
    case 'invite':
      return options.callType === 'audio'
        ? {
            title: t.voiceCallTitle,
            body: interpolate(t.voiceCallBody, { sender }),
          }
        : {
            title: t.videoCallTitle,
            body: interpolate(t.videoCallBody, { sender }),
          };
    case 'accepted':
      return {
        title: t.callAcceptedTitle,
        body: interpolate(t.callAcceptedBody, { sender }),
      };
    case 'declined':
      return {
        title: t.callDeclinedTitle,
        body: interpolate(t.callDeclinedBody, { sender }),
      };
    case 'ended':
      return {
        title: t.callEndedTitle,
        body: t.callEndedBody,
      };
  }
}
