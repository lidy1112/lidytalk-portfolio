import 'package:flutter/widgets.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/utils/voice_message_labels.dart';

/// Localized formatters for structured chat system events, attachment previews,
/// and call connection status strings across all supported locales.
abstract final class SystemMessageLabels {
  static String _langCode(BuildContext context) {
    final locale = Localizations.localeOf(context);
    if (locale.languageCode == 'pt' &&
        locale.countryCode?.toUpperCase() == 'BR') {
      return 'pt-BR';
    }
    if (locale.languageCode == 'zh' &&
        (locale.scriptCode == 'Hant' ||
            locale.countryCode?.toUpperCase() == 'TW' ||
            locale.countryCode?.toUpperCase() == 'HK')) {
      return 'zh-TW';
    }
    return locale.languageCode;
  }

  static bool isSystemMessage(ChatMessage message) =>
      message.senderId == null || message.messageType == 'system';

  static String formatChatSystemMessage(
    BuildContext context,
    ChatMessage message,
  ) {
    final lang = _langCode(context);
    return formatFromMetadata(
      lang: lang,
      content: message.content,
      metadata: message.metadata,
    );
  }

  static String formatFromMetadata({
    required String lang,
    required String content,
    Map<String, dynamic>? metadata,
  }) {
    final event = metadata?['systemEvent'];
    if (event is Map) {
      final kind = event['kind']?.toString() ?? '';
      final actor = event['actorName']?.toString().trim() ?? '';
      switch (kind) {
        case 'invite':
          final rawTargets = event['targets'];
          final targets = rawTargets is List
              ? rawTargets
                  .map((e) => e.toString().trim())
                  .where((e) => e.isNotEmpty)
                  .join(', ')
              : (event['targetNames']?.toString().trim() ?? '');
          if (targets.isNotEmpty) {
            return actor.isNotEmpty
                ? _lookup(lang, 'invitedBy')
                    .replaceAll('{actor}', actor)
                    .replaceAll('{targets}', targets)
                : _lookup(lang, 'invited').replaceAll('{targets}', targets);
          }
          break;
        case 'leave':
          if (actor.isNotEmpty) {
            return _lookup(lang, 'left').replaceAll('{actor}', actor);
          }
          break;
        case 'room_renamed':
          final roomName = event['roomName']?.toString().trim() ?? '';
          if (roomName.isNotEmpty) {
            return actor.isNotEmpty
                ? _lookup(lang, 'renamedBy')
                    .replaceAll('{actor}', actor)
                    .replaceAll('{name}', roomName)
                : _lookup(lang, 'renamed').replaceAll('{name}', roomName);
          }
          break;
        case 'pin':
          if (actor.isNotEmpty) {
            return _lookup(lang, 'pinnedBy').replaceAll('{actor}', actor);
          }
          return _lookup(lang, 'pinned');
      }
    }

    // Legacy fallback matching English/Korean backend text
    final trimmed = content.trim();
    if (trimmed.isEmpty) return '';
    final invitedEn = RegExp(r'^Invited\s+(.+)\.?$').firstMatch(trimmed);
    if (invitedEn != null) {
      return _lookup(lang, 'invited')
          .replaceAll('{targets}', invitedEn.group(1)!.replaceAll(RegExp(r'\.$'), ''));
    }
    final invitedByEn = RegExp(r'^(.+?)\s+invited\s+(.+)\.?$').firstMatch(trimmed);
    if (invitedByEn != null) {
      return _lookup(lang, 'invitedBy')
          .replaceAll('{actor}', invitedByEn.group(1)!.trim())
          .replaceAll(
            '{targets}',
            invitedByEn.group(2)!.replaceAll(RegExp(r'\.$'), '').trim(),
          );
    }
    final leftEn = RegExp(r'^(.+?)\s+left the chatroom\.?$').firstMatch(trimmed);
    if (leftEn != null) {
      return _lookup(lang, 'left').replaceAll('{actor}', leftEn.group(1)!.trim());
    }
    final pinnedEn = RegExp(r'^(.+?)\s+pinned a notice\.?$').firstMatch(trimmed);
    if (pinnedEn != null) {
      return _lookup(lang, 'pinnedBy').replaceAll('{actor}', pinnedEn.group(1)!.trim());
    }
    return trimmed;
  }

  static String attachmentPreview(BuildContext context, ChatMessage message) {
    final lang = _langCode(context);
    final type = (message.messageType ?? '').toLowerCase();
    final name = (message.fileName ?? message.filePath ?? '').toLowerCase();
    final mime = (message.mimeType ?? '').toLowerCase();
    if (type == 'image' ||
        mime.startsWith('image/') ||
        RegExp(r'\.(jpg|jpeg|png|gif|webp|bmp|heic)(\?|$)').hasMatch(name)) {
      return _lookup(lang, 'photo');
    }
    if (type == 'video' ||
        mime.startsWith('video/') ||
        RegExp(r'\.(mp4|mov|m4v|webm|avi)(\?|$)').hasMatch(name)) {
      return _lookup(lang, 'video');
    }
    if (type == 'audio' || mime.startsWith('audio/')) {
      return VoiceMessageLabels.preview(context);
    }
    final cleanName = message.fileName?.trim();
    if (cleanName != null && cleanName.isNotEmpty) {
      return '${_lookup(lang, 'file')}: $cleanName';
    }
    return _lookup(lang, 'file');
  }

  static String callConnecting(
    BuildContext context, {
    String? callerName,
    required bool audioOnly,
  }) {
    final lang = _langCode(context);
    if (callerName != null && callerName.trim().isNotEmpty) {
      return _lookup(lang, 'connectingWith').replaceAll('{name}', callerName.trim());
    }
    return _lookup(lang, audioOnly ? 'voiceConnecting' : 'waitingVideo');
  }

  static String permissionRequiredForCall(
    BuildContext context, {
    required bool audioOnly,
  }) {
    final lang = _langCode(context);
    return _lookup(lang, audioOnly ? 'micPermissionRequired' : 'callPermissionsRequired');
  }

  static String callConnectTimeout(BuildContext context) =>
      _lookup(_langCode(context), 'callTimeout');

  static String callConnectFailed(BuildContext context, String error) =>
      _lookup(_langCode(context), 'callFailed').replaceAll('{error}', error);

  static String callServerConfigError(BuildContext context) =>
      _lookup(_langCode(context), 'callConfigError');

  static String markAllReadLabel(BuildContext context) =>
      _lookup(_langCode(context), 'markAllRead');

  static String openedFileMessage(BuildContext context, String fileName) =>
      _lookup(_langCode(context), 'openedFile').replaceAll('{name}', fileName);

  static String savedFileMessage(
    BuildContext context,
    String fileName,
    String location,
  ) =>
      _lookup(_langCode(context), 'savedFile')
          .replaceAll('{name}', fileName)
          .replaceAll('{location}', location);

  static String _lookup(String lang, String key) {
    final table = _translations[lang] ??
        _translations[lang.split('-').first] ??
        _translations['en']!;
    return table[key] ?? _translations['en']![key] ?? key;
  }

  static const Map<String, Map<String, String>> _translations = {
    'en': {
      'invited': 'Invited {targets}.',
      'invitedBy': '{actor} invited {targets}.',
      'left': '{actor} left the chat.',
      'renamed': 'Chat name changed to "{name}".',
      'renamedBy': '{actor} changed the chat name to "{name}".',
      'pinned': 'Notice pinned.',
      'pinnedBy': '{actor} pinned a notice.',
      'photo': 'Photo',
      'video': 'Video',
      'file': 'File',
      'connectingWith': '{name} is connecting...',
      'voiceConnecting': 'Voice call connecting...',
      'waitingVideo': 'Waiting for video...',
      'micPermissionRequired': 'Microphone permission is required for voice calls.',
      'callPermissionsRequired': 'Camera and microphone permissions are required for video calls.',
      'callTimeout': 'Connection timed out. Please check your network.',
      'callFailed': 'Connection failed: {error}',
      'callConfigError': 'Call server configuration error. Please contact the administrator.',
      'markAllRead': 'Mark all as read',
      'openedFile': 'Opened {name}',
      'savedFile': 'Saved {name} to {location}',
    },
    'ko': {
      'invited': '{targets}님을 초대했습니다.',
      'invitedBy': '{actor}님이 {targets}님을 초대했습니다.',
      'left': '{actor}님이 채팅방을 나갔습니다.',
      'renamed': '채팅방 이름이 "{name}"(으)로 변경되었습니다.',
      'renamedBy': '{actor}님이 채팅방 이름을 "{name}"(으)로 변경했습니다.',
      'pinned': '공지가 고정되었습니다.',
      'pinnedBy': '{actor}님이 공지를 고정했습니다.',
      'photo': '사진',
      'video': '동영상',
      'file': '파일',
      'connectingWith': '{name}님과 연결 중...',
      'voiceConnecting': '음성통화 연결 중...',
      'waitingVideo': '상대방 영상을 기다리는 중...',
      'micPermissionRequired': '음성통화를 위해 마이크 권한이 필요합니다.',
      'callPermissionsRequired': '영상통화를 위해 카메라와 마이크 권한이 필요합니다.',
      'callTimeout': '연결 시간이 초과되었습니다. 네트워크 상태를 확인해주세요.',
      'callFailed': '연결 실패: {error}',
      'callConfigError': '통화 서버 설정 오류입니다. 관리자에게 문의하세요.',
      'markAllRead': '모두 읽음 처리',
      'openedFile': '{name} 파일을 열었습니다.',
      'savedFile': '{name} 파일을 {location}에 저장했습니다.',
    },
    'ja': {
      'invited': '{targets}を招待しました。',
      'invitedBy': '{actor}が{targets}を招待しました。',
      'left': '{actor}がチャットを退出しました。',
      'renamed': 'チャット名が「{name}」に変更されました。',
      'renamedBy': '{actor}がチャット名を「{name}」に変更しました。',
      'pinned': 'お知らせが固定されました。',
      'pinnedBy': '{actor}がお知らせを固定しました。',
      'photo': '写真',
      'video': '動画',
      'file': 'ファイル',
      'connectingWith': '{name}と接続中...',
      'voiceConnecting': '音声通話に接続中...',
      'waitingVideo': '映像を待っています...',
      'micPermissionRequired': '音声通話にはマイクの権限が必要です。',
      'callPermissionsRequired': 'ビデオ通話にはカメラとマイクの権限が必要です。',
      'callTimeout': '接続がタイムアウトしました。ネットワークを確認してください。',
      'callFailed': '接続に失敗しました: {error}',
      'callConfigError': '通話サーバーの設定エラーです。管理者にお問い合わせください。',
      'markAllRead': 'すべて既読にする',
      'openedFile': '{name}を開きました',
      'savedFile': '{name}を{location}に保存しました',
    },
    'zh': {
      'invited': '已邀请 {targets}。',
      'invitedBy': '{actor} 邀请了 {targets}。',
      'left': '{actor} 退出了群聊。',
      'renamed': '群名称已更改为“{name}”。',
      'renamedBy': '{actor} 将群名称更改为“{name}”。',
      'pinned': '已置顶公告。',
      'pinnedBy': '{actor} 置顶了公告。',
      'photo': '图片',
      'video': '视频',
      'file': '文件',
      'connectingWith': '正在连接 {name}...',
      'voiceConnecting': '正在连接语音通话...',
      'waitingVideo': '等待对方视频画面...',
      'micPermissionRequired': '语音通话需要麦克风权限。',
      'callPermissionsRequired': '视频通话需要相机和麦克风权限。',
      'callTimeout': '连接超时，请检查网络状态。',
      'callFailed': '连接失败：{error}',
      'callConfigError': '通话服务器配置错误，请联系管理员。',
      'markAllRead': '全部标为已读',
      'openedFile': '已打开 {name}',
      'savedFile': '已将 {name} 保存到 {location}',
    },
    'zh-TW': {
      'invited': '已邀請 {targets}。',
      'invitedBy': '{actor} 邀請了 {targets}。',
      'left': '{actor} 離開了聊天室。',
      'renamed': '聊天室名稱已變更為「{name}」。',
      'renamedBy': '{actor} 將聊天室名稱變更為「{name}」。',
      'pinned': '已置頂公告。',
      'pinnedBy': '{actor} 置頂了公告。',
      'photo': '照片',
      'video': '影片',
      'file': '檔案',
      'connectingWith': '正在連線 {name}...',
      'voiceConnecting': '正在連線語音通話...',
      'waitingVideo': '等待視訊畫面...',
      'micPermissionRequired': '語音通話需要麥克風權限。',
      'callPermissionsRequired': '視訊通話需要相機與麥克風權限。',
      'callTimeout': '連線逾時，請檢查網路狀態。',
      'callFailed': '連線失敗：{error}',
      'callConfigError': '通話伺服器設定錯誤，請聯絡管理員。',
      'markAllRead': '全部標為已讀',
      'openedFile': '已開啟 {name}',
      'savedFile': '已將 {name} 儲存至 {location}',
    },
    'es': {
      'invited': 'Se invitó a {targets}.',
      'invitedBy': '{actor} invitó a {targets}.',
      'left': '{actor} salió del chat.',
      'renamed': 'El chat cambió de nombre a "{name}".',
      'renamedBy': '{actor} cambió el nombre del chat a "{name}".',
      'pinned': 'Aviso fijado.',
      'pinnedBy': '{actor} fijó un aviso.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'Archivo',
      'connectingWith': 'Conectando con {name}...',
      'voiceConnecting': 'Conectando llamada de voz...',
      'waitingVideo': 'Esperando video...',
      'micPermissionRequired': 'Se requiere permiso de micrófono para llamadas de voz.',
      'callPermissionsRequired': 'Se requieren permisos de cámara y micrófono para videollamadas.',
      'callTimeout': 'Tiempo de conexión agotado. Verifica tu red.',
      'callFailed': 'Error de conexión: {error}',
      'callConfigError': 'Error de configuración del servidor de llamadas.',
      'markAllRead': 'Marcar todo como leído',
      'openedFile': 'Se abrió {name}',
      'savedFile': 'Se guardó {name} en {location}',
    },
    'fr': {
      'invited': '{targets} invité(s).',
      'invitedBy': '{actor} a invité {targets}.',
      'left': '{actor} a quitté la discussion.',
      'renamed': 'Nom de discussion changé en « {name} ».',
      'renamedBy': '{actor} a renommé la discussion « {name} ».',
      'pinned': 'Annonce épinglée.',
      'pinnedBy': '{actor} a épinglé une annonce.',
      'photo': 'Photo',
      'video': 'Vidéo',
      'file': 'Fichier',
      'connectingWith': 'Connexion avec {name}...',
      'voiceConnecting': 'Connexion de l’appel vocal...',
      'waitingVideo': 'En attente de la vidéo...',
      'micPermissionRequired': 'L’autorisation du microphone est requise pour les appels vocaux.',
      'callPermissionsRequired': 'Les autorisations caméra et microphone sont requises pour les appels vidéo.',
      'callTimeout': 'Délai de connexion dépassé. Vérifiez votre réseau.',
      'callFailed': 'Échec de connexion : {error}',
      'callConfigError': 'Erreur de configuration du serveur d’appel.',
      'markAllRead': 'Tout marquer comme lu',
      'openedFile': '{name} ouvert',
      'savedFile': '{name} enregistré dans {location}',
    },
    'de': {
      'invited': '{targets} eingeladen.',
      'invitedBy': '{actor} hat {targets} eingeladen.',
      'left': '{actor} hat den Chat verlassen.',
      'renamed': 'Chatname geändert in „{name}“.',
      'renamedBy': '{actor} hat den Chatnamen in „{name}“ geändert.',
      'pinned': 'Hinweis angepinnt.',
      'pinnedBy': '{actor} hat einen Hinweis angepinnt.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'Datei',
      'connectingWith': 'Verbindung mit {name}...',
      'voiceConnecting': 'Sprachanruf wird verbunden...',
      'waitingVideo': 'Warten auf Video...',
      'micPermissionRequired': 'Mikrofonberechtigung für Sprachanrufe erforderlich.',
      'callPermissionsRequired': 'Kamera- und Mikrofonberechtigung für Videoanrufe erforderlich.',
      'callTimeout': 'Zeitüberschreitung. Bitte Netzwerk prüfen.',
      'callFailed': 'Verbindung fehlgeschlagen: {error}',
      'callConfigError': 'Anrufserver-Konfigurationsfehler.',
      'markAllRead': 'Alle als gelesen markieren',
      'openedFile': '{name} geöffnet',
      'savedFile': '{name} in {location} gespeichert',
    },
    'pt': {
      'invited': '{targets} convidado(s).',
      'invitedBy': '{actor} convidou {targets}.',
      'left': '{actor} saiu do chat.',
      'renamed': 'Nome do chat alterado para "{name}".',
      'renamedBy': '{actor} alterou o nome do chat para "{name}".',
      'pinned': 'Aviso fixado.',
      'pinnedBy': '{actor} fixou um aviso.',
      'photo': 'Foto',
      'video': 'Vídeo',
      'file': 'Arquivo',
      'connectingWith': 'Conectando com {name}...',
      'voiceConnecting': 'Conectando chamada de voz...',
      'waitingVideo': 'Aguardando vídeo...',
      'micPermissionRequired': 'Permissão de microfone necessária para chamadas de voz.',
      'callPermissionsRequired': 'Permissões de câmera e microfone necessárias para chamadas de vídeo.',
      'callTimeout': 'Tempo limite de conexão esgotado.',
      'callFailed': 'Falha na conexão: {error}',
      'callConfigError': 'Erro de configuração do servidor de chamadas.',
      'markAllRead': 'Marcar tudo como lido',
      'openedFile': '{name} aberto',
      'savedFile': '{name} salvo em {location}',
    },
    'id': {
      'invited': 'Mengundang {targets}.',
      'invitedBy': '{actor} mengundang {targets}.',
      'left': '{actor} keluar dari obrolan.',
      'renamed': 'Nama obrolan diubah menjadi "{name}".',
      'renamedBy': '{actor} mengubah nama obrolan menjadi "{name}".',
      'pinned': 'Pengumuman disematkan.',
      'pinnedBy': '{actor} menyematkan pengumuman.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'File',
      'connectingWith': 'Menghubungkan dengan {name}...',
      'voiceConnecting': 'Menghubungkan panggilan suara...',
      'waitingVideo': 'Menunggu video...',
      'micPermissionRequired': 'Izin mikrofon diperlukan untuk panggilan suara.',
      'callPermissionsRequired': 'Izin kamera dan mikrofon diperlukan untuk panggilan video.',
      'callTimeout': 'Koneksi habis waktu. Periksa jaringan Anda.',
      'callFailed': 'Koneksi gagal: {error}',
      'callConfigError': 'Kesalahan konfigurasi server panggilan.',
      'markAllRead': 'Tandai semua dibaca',
      'openedFile': 'Membuka {name}',
      'savedFile': 'Menyimpan {name} ke {location}',
    },
    'vi': {
      'invited': 'Đã mời {targets}.',
      'invitedBy': '{actor} đã mời {targets}.',
      'left': '{actor} đã rời cuộc trò chuyện.',
      'renamed': 'Tên cuộc trò chuyện đổi thành "{name}".',
      'renamedBy': '{actor} đã đổi tên cuộc trò chuyện thành "{name}".',
      'pinned': 'Đã ghim thông báo.',
      'pinnedBy': '{actor} đã ghim thông báo.',
      'photo': 'Ảnh',
      'video': 'Video',
      'file': 'Tệp',
      'connectingWith': 'Đang kết nối với {name}...',
      'voiceConnecting': 'Đang kết nối cuộc gọi thoại...',
      'waitingVideo': 'Đang chờ video...',
      'micPermissionRequired': 'Cần quyền micro cho cuộc gọi thoại.',
      'callPermissionsRequired': 'Cần quyền camera và micro cho cuộc gọi video.',
      'callTimeout': 'Hết thời gian kết nối. Kiểm tra mạng.',
      'callFailed': 'Kết nối thất bại: {error}',
      'callConfigError': 'Lỗi cấu hình máy chủ cuộc gọi.',
      'markAllRead': 'Đánh dấu tất cả đã đọc',
      'openedFile': 'Đã mở {name}',
      'savedFile': 'Đã lưu {name} vào {location}',
    },
    'th': {
      'invited': 'เชิญ {targets} แล้ว',
      'invitedBy': '{actor} ได้เชิญ {targets}',
      'left': '{actor} ออกจากแชทแล้ว',
      'renamed': 'เปลี่ยนชื่อแชทเป็น "{name}" แล้ว',
      'renamedBy': '{actor} เปลี่ยนชื่อแชทเป็น "{name}"',
      'pinned': 'ปักหมุดประกาศแล้ว',
      'pinnedBy': '{actor} ปักหมุดประกาศ',
      'photo': 'รูปภาพ',
      'video': 'วิดีโอ',
      'file': 'ไฟล์',
      'connectingWith': 'กำลังเชื่อมต่อกับ {name}...',
      'voiceConnecting': 'กำลังเชื่อมต่อสายโทรเสียง...',
      'waitingVideo': 'กำลังรอวิดีโอ...',
      'micPermissionRequired': 'ต้องได้รับสิทธิ์ไมโครโฟนสำหรับการโทรเสียง',
      'callPermissionsRequired': 'ต้องได้รับสิทธิ์กล้องและไมโครโฟนสำหรับวิดีโอคอล',
      'callTimeout': 'หมดเวลาการเชื่อมต่อ โปรดตรวจสอบเครือข่าย',
      'callFailed': 'การเชื่อมต่อล้มเหลว: {error}',
      'callConfigError': 'ข้อผิดพลาดการตั้งค่าเซิร์ฟเวอร์การโทร',
      'markAllRead': 'ทำเครื่องหมายว่าอ่านแล้วทั้งหมด',
      'openedFile': 'เปิด {name} แล้ว',
      'savedFile': 'บันทึก {name} ไปยัง {location} แล้ว',
    },
    'hi': {
      'invited': '{targets} को आमंत्रित किया।',
      'invitedBy': '{actor} ने {targets} को आमंत्रित किया।',
      'left': '{actor} चैट से बाहर निकल गए।',
      'renamed': 'चैट का नाम "{name}" बदला गया।',
      'renamedBy': '{actor} ने चैट का नाम "{name}" किया।',
      'pinned': 'सूचना पिन की गई।',
      'pinnedBy': '{actor} ने सूचना पिन की।',
      'photo': 'फ़ोटो',
      'video': 'वीडियो',
      'file': 'फ़ाइल',
      'connectingWith': '{name} से जुड़ रहे हैं...',
      'voiceConnecting': 'वॉइस कॉल जुड़ रहा है...',
      'waitingVideo': 'वीडियो की प्रतीक्षा...',
      'micPermissionRequired': 'वॉइस कॉल के लिए माइक्रोफ़ोन अनुमति आवश्यक है।',
      'callPermissionsRequired': 'वीडियो कॉल के लिए कैमरा और माइक्रोफ़ोन अनुमति आवश्यक है।',
      'callTimeout': 'कनेक्शन समय समाप्त। नेटवर्क जांचें।',
      'callFailed': 'कनेक्शन विफल: {error}',
      'callConfigError': 'कॉल सर्वर कॉन्फ़िगरेशन त्रुटि।',
      'markAllRead': 'सभी को पढ़ा हुआ चिह्नित करें',
      'openedFile': '{name} खोला गया',
      'savedFile': '{name} को {location} में सहेजा गया',
    },
    'ar': {
      'invited': 'تمت دعوة {targets}.',
      'invitedBy': 'قام {actor} بدعوة {targets}.',
      'left': 'غادر {actor} الدردشة.',
      'renamed': 'تم تغيير اسم الدردشة إلى "{name}".',
      'renamedBy': 'غيّر {actor} اسم الدردشة إلى "{name}".',
      'pinned': 'تم تثبيت إشعار.',
      'pinnedBy': 'ثبّت {actor} إشعارًا.',
      'photo': 'صورة',
      'video': 'فيديو',
      'file': 'ملف',
      'connectingWith': 'جارٍ الاتصال بـ {name}...',
      'voiceConnecting': 'جارٍ توصيل المكالمة الصوتية...',
      'waitingVideo': 'في انتظار الفيديو...',
      'micPermissionRequired': 'إذن الميكروفون مطلوب للمكالمات الصوتية.',
      'callPermissionsRequired': 'أذونات الكاميرا والميكروفون مطلوبة لمكالمات الفيديو.',
      'callTimeout': 'انتهت مهلة الاتصال. تحقق من الشبكة.',
      'callFailed': 'فشل الاتصال: {error}',
      'callConfigError': 'خطأ في إعدادات خادم المكالمات.',
      'markAllRead': 'تحديد الكل كمقروء',
      'openedFile': 'تم فتح {name}',
      'savedFile': 'تم حفظ {name} في {location}',
    },
    'fil': {
      'invited': 'Inimbitahan sina {targets}.',
      'invitedBy': 'Inimbitahan ni {actor} sina {targets}.',
      'left': 'Umalis si {actor} sa chat.',
      'renamed': 'Pinalitan ang pangalan ng chat sa "{name}".',
      'renamedBy': 'Pinalitan ni {actor} ang pangalan ng chat sa "{name}".',
      'pinned': 'Naka-pin ang paunawa.',
      'pinnedBy': 'Nag-pin ng paunawa si {actor}.',
      'photo': 'Larawan',
      'video': 'Video',
      'file': 'File',
      'connectingWith': 'Kumokonekta kay {name}...',
      'voiceConnecting': 'Kumokonekta ang voice call...',
      'waitingVideo': 'Naghihintay ng video...',
      'micPermissionRequired': 'Kailangan ng pahintulot sa mikropono para sa voice call.',
      'callPermissionsRequired': 'Kailangan ng pahintulot sa camera at mikropono para sa video call.',
      'callTimeout': 'Nag-time out ang koneksyon. Pakisuri ang network.',
      'callFailed': 'Nabigo ang koneksyon: {error}',
      'callConfigError': 'Error sa configuration ng call server.',
      'markAllRead': 'Markahan lahat bilang nabasa',
      'openedFile': 'Nabuksan ang {name}',
      'savedFile': 'Na-save ang {name} sa {location}',
    },
    'it': {
      'invited': '{targets} invitati.',
      'invitedBy': '{actor} ha invitato {targets}.',
      'left': '{actor} ha lasciato la chat.',
      'renamed': 'Nome chat cambiato in "{name}".',
      'renamedBy': '{actor} ha cambiato il nome della chat in "{name}".',
      'pinned': 'Avviso fissato.',
      'pinnedBy': '{actor} ha fissato un avviso.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'File',
      'connectingWith': 'Connessione con {name}...',
      'voiceConnecting': 'Connessione chiamata vocale...',
      'waitingVideo': 'In attesa del video...',
      'micPermissionRequired': 'Autorizzazione microfono richiesta per le chiamate vocali.',
      'callPermissionsRequired': 'Autorizzazioni fotocamera e microfono richieste per le videochiamate.',
      'callTimeout': 'Timeout di connessione. Controlla la rete.',
      'callFailed': 'Connessione non riuscita: {error}',
      'callConfigError': 'Errore di configurazione del server chiamate.',
      'markAllRead': 'Segna tutto come letto',
      'openedFile': '{name} aperto',
      'savedFile': '{name} salvato in {location}',
    },
    'ru': {
      'invited': 'Приглашены: {targets}.',
      'invitedBy': '{actor} пригласил(а) {targets}.',
      'left': '{actor} покинул(а) чат.',
      'renamed': 'Название чата изменено на «{name}».',
      'renamedBy': '{actor} изменил(а) название чата на «{name}».',
      'pinned': 'Объявление закреплено.',
      'pinnedBy': '{actor} закрепил(а) объявление.',
      'photo': 'Фото',
      'video': 'Видео',
      'file': 'Файл',
      'connectingWith': 'Соединение с {name}...',
      'voiceConnecting': 'Подключение голосового вызова...',
      'waitingVideo': 'Ожидание видео...',
      'micPermissionRequired': 'Для голосовых звонков требуется доступ к микрофону.',
      'callPermissionsRequired': 'Для видеозвонков требуется доступ к камере и микрофону.',
      'callTimeout': 'Время ожидания истекло. Проверьте сеть.',
      'callFailed': 'Ошибка подключения: {error}',
      'callConfigError': 'Ошибка конфигурации сервера звонков.',
      'markAllRead': 'Отметить все как прочитанные',
      'openedFile': 'Открыт файл {name}',
      'savedFile': 'Файл {name} сохранён в {location}',
    },
    'tr': {
      'invited': '{targets} davet edildi.',
      'invitedBy': '{actor}, {targets} kişisini davet etti.',
      'left': '{actor} sohbetten ayrıldı.',
      'renamed': 'Sohbet adı "{name}" olarak değiştirildi.',
      'renamedBy': '{actor} sohbet adını "{name}" olarak değiştirdi.',
      'pinned': 'Duyuru sabitlendi.',
      'pinnedBy': '{actor} bir duyuru sabitledi.',
      'photo': 'Fotoğraf',
      'video': 'Video',
      'file': 'Dosya',
      'connectingWith': '{name} bağlanıyor...',
      'voiceConnecting': 'Sesli arama bağlanıyor...',
      'waitingVideo': 'Video bekleniyor...',
      'micPermissionRequired': 'Sesli aramalar için mikrofon izni gerekir.',
      'callPermissionsRequired': 'Görüntülü aramalar için kamera ve mikrofon izni gerekir.',
      'callTimeout': 'Bağlantı zaman aşımına uğradı. Ağınızı kontrol edin.',
      'callFailed': 'Bağlantı başarısız: {error}',
      'callConfigError': 'Arama sunucusu yapılandırma hatası.',
      'markAllRead': 'Tümünü okundu işaretle',
      'openedFile': '{name} açıldı',
      'savedFile': '{name}, {location} konumuna kaydedildi',
    },
    'nl': {
      'invited': '{targets} uitgenodigd.',
      'invitedBy': '{actor} heeft {targets} uitgenodigd.',
      'left': '{actor} heeft de chat verlaten.',
      'renamed': 'Chatnaam gewijzigd in "{name}".',
      'renamedBy': '{actor} heeft de chatnaam gewijzigd in "{name}".',
      'pinned': 'Melding vastgezet.',
      'pinnedBy': '{actor} heeft een melding vastgezet.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'Bestand',
      'connectingWith': 'Verbinden met {name}...',
      'voiceConnecting': 'Spraakoproep verbinden...',
      'waitingVideo': 'Wachten op video...',
      'micPermissionRequired': 'Microfoontoestemming vereist voor spraakoproepen.',
      'callPermissionsRequired': 'Camera- en microfoontoestemming vereist voor video-oproepen.',
      'callTimeout': 'Verbinding verlopen. Controleer het netwerk.',
      'callFailed': 'Verbinding mislukt: {error}',
      'callConfigError': 'Configuratiefout belserver.',
      'markAllRead': 'Alles als gelezen markeren',
      'openedFile': '{name} geopend',
      'savedFile': '{name} opgeslagen in {location}',
    },
    'pl': {
      'invited': 'Zaproszono: {targets}.',
      'invitedBy': '{actor} zaprosił(a) {targets}.',
      'left': '{actor} opuścił(a) czat.',
      'renamed': 'Nazwa czatu zmieniona na „{name}”.',
      'renamedBy': '{actor} zmienił(a) nazwę czatu na „{name}”.',
      'pinned': 'Przypięto ogłoszenie.',
      'pinnedBy': '{actor} przypiął(ęła) ogłoszenie.',
      'photo': 'Zdjęcie',
      'video': 'Wideo',
      'file': 'Plik',
      'connectingWith': 'Łączenie z {name}...',
      'voiceConnecting': 'Łączenie rozmowy głosowej...',
      'waitingVideo': 'Oczekiwanie na wideo...',
      'micPermissionRequired': 'Do połączeń głosowych wymagane jest uprawnienie mikrofonu.',
      'callPermissionsRequired': 'Do połączeń wideo wymagane są uprawnienia kamery i mikrofonu.',
      'callTimeout': 'Przekroczono limit czasu połączenia.',
      'callFailed': 'Błąd połączenia: {error}',
      'callConfigError': 'Błąd konfiguracji serwera połączeń.',
      'markAllRead': 'Oznacz wszystko jako przeczytane',
      'openedFile': 'Otwarto {name}',
      'savedFile': 'Zapisano {name} w {location}',
    },
    'uk': {
      'invited': 'Запрошено: {targets}.',
      'invitedBy': '{actor} запросив(ла) {targets}.',
      'left': '{actor} покинув(ла) чат.',
      'renamed': 'Назву чату змінено на «{name}».',
      'renamedBy': '{actor} змінив(ла) назву чату на «{name}».',
      'pinned': 'Оголошення закріплено.',
      'pinnedBy': '{actor} закріпив(ла) оголошення.',
      'photo': 'Фото',
      'video': 'Відео',
      'file': 'Файл',
      'connectingWith': 'З’єднання з {name}...',
      'voiceConnecting': 'Підключення голосового дзвінка...',
      'waitingVideo': 'Очікування відео...',
      'micPermissionRequired': 'Для голосових дзвінків потрібен доступ до мікрофона.',
      'callPermissionsRequired': 'Для відеодзвінків потрібен доступ до камери й мікрофона.',
      'callTimeout': 'Час очікування минув. Перевірте мережу.',
      'callFailed': 'Помилка з’єднання: {error}',
      'callConfigError': 'Помилка конфігурації сервера дзвінків.',
      'markAllRead': 'Позначити все як прочитане',
      'openedFile': 'Відкрито {name}',
      'savedFile': 'Збережено {name} у {location}',
    },
    'ms': {
      'invited': 'Menjemput {targets}.',
      'invitedBy': '{actor} menjemput {targets}.',
      'left': '{actor} telah keluar dari sembang.',
      'renamed': 'Nama sembang ditukar kepada "{name}".',
      'renamedBy': '{actor} menukar nama sembang kepada "{name}".',
      'pinned': 'Notis disematkan.',
      'pinnedBy': '{actor} menyematkan notis.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'Fail',
      'connectingWith': 'Menyambung dengan {name}...',
      'voiceConnecting': 'Menyambung panggilan suara...',
      'waitingVideo': 'Menunggu video...',
      'micPermissionRequired': 'Kebenaran mikrofon diperlukan untuk panggilan suara.',
      'callPermissionsRequired': 'Kebenaran kamera dan mikrofon diperlukan untuk panggilan video.',
      'callTimeout': 'Sambungan tamat masa. Sila semak rangkaian.',
      'callFailed': 'Sambungan gagal: {error}',
      'callConfigError': 'Ralat konfigurasi pelayan panggilan.',
      'markAllRead': 'Tandakan semua sebagai dibaca',
      'openedFile': 'Membuka {name}',
      'savedFile': 'Menyimpan {name} ke {location}',
    },
    'sv': {
      'invited': 'Bjöd in {targets}.',
      'invitedBy': '{actor} bjöd in {targets}.',
      'left': '{actor} lämnade chatten.',
      'renamed': 'Chattnamn ändrat till "{name}".',
      'renamedBy': '{actor} ändrade chattnamnet till "{name}".',
      'pinned': 'Meddelande fäst.',
      'pinnedBy': '{actor} fäste ett meddelande.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'Fil',
      'connectingWith': 'Ansluter till {name}...',
      'voiceConnecting': 'Ansluter röstsamtal...',
      'waitingVideo': 'Väntar på video...',
      'micPermissionRequired': 'Mikrofonbehörighet krävs för röstsamtal.',
      'callPermissionsRequired': 'Kamera- och mikrofonbehörighet krävs för videosamtal.',
      'callTimeout': 'Anslutningen tog för lång tid.',
      'callFailed': 'Anslutningen misslyckades: {error}',
      'callConfigError': 'Konfigurationsfel på samtalsservern.',
      'markAllRead': 'Markera alla som lästa',
      'openedFile': 'Öppnade {name}',
      'savedFile': 'Sparade {name} till {location}',
    },
    'da': {
      'invited': 'Inviterede {targets}.',
      'invitedBy': '{actor} inviterede {targets}.',
      'left': '{actor} forlod chatten.',
      'renamed': 'Chatnavn ændret til "{name}".',
      'renamedBy': '{actor} ændrede chatnavnet til "{name}".',
      'pinned': 'Meddelelse fastgjort.',
      'pinnedBy': '{actor} fastgjorde en meddelelse.',
      'photo': 'Foto',
      'video': 'Video',
      'file': 'Fil',
      'connectingWith': 'Forbinder til {name}...',
      'voiceConnecting': 'Forbinder stemmeopkald...',
      'waitingVideo': 'Venter på video...',
      'micPermissionRequired': 'Mikrofontilladelse kræves til stemmeopkald.',
      'callPermissionsRequired': 'Kamera- og mikrofontilladelse kræves til videoopkald.',
      'callTimeout': 'Forbindelsen fik timeout.',
      'callFailed': 'Forbindelse mislykkedes: {error}',
      'callConfigError': 'Konfigurationsfejl på opkaldsserver.',
      'markAllRead': 'Marker alle som læst',
      'openedFile': 'Åbnede {name}',
      'savedFile': 'Gemte {name} i {location}',
    },
    'no': {
      'invited': 'Inviterte {targets}.',
      'invitedBy': '{actor} inviterte {targets}.',
      'left': '{actor} forlot chatten.',
      'renamed': 'Chattenavn endret til "{name}".',
      'renamedBy': '{actor} endret chattenavnet til "{name}".',
      'pinned': 'Kunngjøring festet.',
      'pinnedBy': '{actor} festet en kunngjøring.',
      'photo': 'Bilde',
      'video': 'Video',
      'file': 'Fil',
      'connectingWith': 'Kobler til {name}...',
      'voiceConnecting': 'Kobler til taleanrop...',
      'waitingVideo': 'Venter på video...',
      'micPermissionRequired': 'Mikrofontillatelse kreves for taleanrop.',
      'callPermissionsRequired': 'Kamera- og mikrofontillatelse kreves for videosamtaler.',
      'callTimeout': 'Tilkoblingen ble tidsavbrutt.',
      'callFailed': 'Tilkobling mislyktes: {error}',
      'callConfigError': 'Konfigurasjonsfeil for samtaleserver.',
      'markAllRead': 'Merk alle som lest',
      'openedFile': 'Åpnet {name}',
      'savedFile': 'Lagret {name} til {location}',
    },
    'fi': {
      'invited': 'Kutsuttiin {targets}.',
      'invitedBy': '{actor} kutsui henkilöt {targets}.',
      'left': '{actor} poistui keskustelusta.',
      'renamed': 'Keskustelun nimeksi vaihdettiin "{name}".',
      'renamedBy': '{actor} vaihtoi keskustelun nimeksi "{name}".',
      'pinned': 'Ilmoitus kiinnitetty.',
      'pinnedBy': '{actor} kiinnitti ilmoituksen.',
      'photo': 'Kuva',
      'video': 'Video',
      'file': 'Tiedosto',
      'connectingWith': 'Yhdistetään käyttäjään {name}...',
      'voiceConnecting': 'Yhdistetään äänipuhelua...',
      'waitingVideo': 'Odotetaan videota...',
      'micPermissionRequired': 'Mikrofonin käyttöoikeus vaaditaan äänipuheluihin.',
      'callPermissionsRequired': 'Kameran ja mikrofonin käyttöoikeudet vaaditaan videopuheluihin.',
      'callTimeout': 'Yhteys aikakatkaistiin.',
      'callFailed': 'Yhteys epäonnistui: {error}',
      'callConfigError': 'Puhelupalvelimen määritysvirhe.',
      'markAllRead': 'Merkitse kaikki luetuiksi',
      'openedFile': 'Avattiin {name}',
      'savedFile': 'Tallennettiin {name} kohteeseen {location}',
    },
    'cs': {
      'invited': 'Pozváno: {targets}.',
      'invitedBy': '{actor} pozval(a) {targets}.',
      'left': '{actor} opustil(a) chat.',
      'renamed': 'Název chatu změněn na „{name}“.',
      'renamedBy': '{actor} změnil(a) název chatu na „{name}“.',
      'pinned': 'Oznámení připnuto.',
      'pinnedBy': '{actor} připnul(a) oznámení.',
      'photo': 'Fotografie',
      'video': 'Video',
      'file': 'Soubor',
      'connectingWith': 'Připojování k {name}...',
      'voiceConnecting': 'Připojování hlasového hovoru...',
      'waitingVideo': 'Čekání na video...',
      'micPermissionRequired': 'Pro hlasové hovory je vyžadováno oprávnění k mikrofonu.',
      'callPermissionsRequired': 'Pro videohovory jsou vyžadována oprávnění ke kameře a mikrofonu.',
      'callTimeout': 'Vypršel časový limit připojení.',
      'callFailed': 'Připojení selhalo: {error}',
      'callConfigError': 'Chyba konfigurace serveru hovorů.',
      'markAllRead': 'Označit vše jako přečtené',
      'openedFile': 'Otevřeno {name}',
      'savedFile': 'Uloženo {name} do {location}',
    },
    'ro': {
      'invited': '{targets} invitat(ți).',
      'invitedBy': '{actor} a invitat {targets}.',
      'left': '{actor} a părăsit chatul.',
      'renamed': 'Numele chatului a fost schimbat în „{name}”.',
      'renamedBy': '{actor} a schimbat numele chatului în „{name}”.',
      'pinned': 'Anunț fixat.',
      'pinnedBy': '{actor} a fixat un anunț.',
      'photo': 'Fotografie',
      'video': 'Video',
      'file': 'Fișier',
      'connectingWith': 'Se conectează cu {name}...',
      'voiceConnecting': 'Se conectează apelul vocal...',
      'waitingVideo': 'Se așteaptă videoclipul...',
      'micPermissionRequired': 'Permisiunea pentru microfon este necesară pentru apeluri vocale.',
      'callPermissionsRequired': 'Permisiunile pentru cameră și microfon sunt necesare pentru apeluri video.',
      'callTimeout': 'Conexiunea a expirat.',
      'callFailed': 'Conexiune eșuată: {error}',
      'callConfigError': 'Eroare de configurare a serverului de apeluri.',
      'markAllRead': 'Marchează totul ca citit',
      'openedFile': 'S-a deschis {name}',
      'savedFile': 'S-a salvat {name} în {location}',
    },
    'hu': {
      'invited': 'Meghívva: {targets}.',
      'invitedBy': '{actor} meghívta: {targets}.',
      'left': '{actor} kilépett a csevegésből.',
      'renamed': 'A csevegés neve megváltozott: "{name}".',
      'renamedBy': '{actor} megváltoztatta a csevegés nevét erre: "{name}".',
      'pinned': 'Közlemény kitűzve.',
      'pinnedBy': '{actor} kitűzött egy közleményt.',
      'photo': 'Fotó',
      'video': 'Videó',
      'file': 'Fájl',
      'connectingWith': 'Csatlakozás: {name}...',
      'voiceConnecting': 'Hanghívás csatlakozik...',
      'waitingVideo': 'Várakozás videóra...',
      'micPermissionRequired': 'Hanghíváshoz mikrofonengedély szükséges.',
      'callPermissionsRequired': 'Videóhíváshoz kamera- és mikrofonengedély szükséges.',
      'callTimeout': 'Kapcsolódási időtúllépés.',
      'callFailed': 'Sikertelen csatlakozás: {error}',
      'callConfigError': 'Hívásszerver-beállítási hiba.',
      'markAllRead': 'Összes megjelölése olvasottként',
      'openedFile': 'Megnyitva: {name}',
      'savedFile': '{name} mentve ide: {location}',
    },
    'el': {
      'invited': 'Προσκλήθηκαν: {targets}.',
      'invitedBy': 'Ο/Η {actor} προσκάλεσε: {targets}.',
      'left': 'Ο/Η {actor} αποχώρησε από τη συνομιλία.',
      'renamed': 'Το όνομα συνομιλίας άλλαξε σε "{name}".',
      'renamedBy': 'Ο/Η {actor} άλλαξε το όνομα συνομιλίας σε "{name}".',
      'pinned': 'Η ειδοποίηση καρφιτσώθηκε.',
      'pinnedBy': 'Ο/Η {actor} καρφίτσωσε μια ειδοποίηση.',
      'photo': 'Φωτογραφία',
      'video': 'Βίντεο',
      'file': 'Αρχείο',
      'connectingWith': 'Σύνδεση με {name}...',
      'voiceConnecting': 'Σύνδεση φωνητικής κλήσης...',
      'waitingVideo': 'Αναμονή για βίντεο...',
      'micPermissionRequired': 'Απαιτείται άδεια μικροφώνου για φωνητικές κλήσεις.',
      'callPermissionsRequired': 'Απαιτούνται άδειες κάμερας και μικροφώνου για βιντεοκλήσεις.',
      'callTimeout': 'Λήξη χρονικού ορίου σύνδεσης.',
      'callFailed': 'Αποτυχία σύνδεσης: {error}',
      'callConfigError': 'Σφάλμα ρύθμισης διακομιστή κλήσεων.',
      'markAllRead': 'Σήμανση όλων ως αναγνωσμένων',
      'openedFile': 'Άνοιξε το {name}',
      'savedFile': 'Αποθηκεύτηκε το {name} στο {location}',
    },
    'he': {
      'invited': '{targets} הוזמנו.',
      'invitedBy': '{actor} הזמין/ה את {targets}.',
      'left': '{actor} עזב/ה את הצ׳אט.',
      'renamed': 'שם הצ׳אט שונה ל-"{name}".',
      'renamedBy': '{actor} שינה/תה את שם הצ׳אט ל-"{name}".',
      'pinned': 'ההודעה ננעצה.',
      'pinnedBy': '{actor} נעץ/ה הודעה.',
      'photo': 'תמונה',
      'video': 'וידאו',
      'file': 'קובץ',
      'connectingWith': 'מתחבר ל-{name}...',
      'voiceConnecting': 'מתחבר לשיחה קולית...',
      'waitingVideo': 'ממתין לווידאו...',
      'micPermissionRequired': 'נדרשת הרשאת מיקרופון לשיחות קוליות.',
      'callPermissionsRequired': 'נדרשות הרשאות מצלמה ומיקרופון לשיחות וידאו.',
      'callTimeout': 'פג הזמן הקצוב לחיבור.',
      'callFailed': 'החיבור נכשל: {error}',
      'callConfigError': 'שגיאת הגדרות שרת שיחות.',
      'markAllRead': 'סמן הכל כנקרא',
      'openedFile': '{name} נפתח',
      'savedFile': '{name} נשמר אל {location}',
    },
    'fa': {
      'invited': '{targets} دعوت شدند.',
      'invitedBy': '{actor} کاربر {targets} را دعوت کرد.',
      'left': '{actor} گفتگو را ترک کرد.',
      'renamed': 'نام گفتگو به «{name}» تغییر یافت.',
      'renamedBy': '{actor} نام گفتگو را به «{name}» تغییر داد.',
      'pinned': 'اطلاعیه سنجاق شد.',
      'pinnedBy': '{actor} اطلاعیه‌ای را سنجاق کرد.',
      'photo': 'عکس',
      'video': 'ویدیو',
      'file': 'فایل',
      'connectingWith': 'در حال اتصال به {name}...',
      'voiceConnecting': 'در حال برقراری تماس صوتی...',
      'waitingVideo': 'در انتظار تصویر...',
      'micPermissionRequired': 'برای تماس صوتی مجوز میکروفون لازم است.',
      'callPermissionsRequired': 'برای تماس تصویری مجوز دوربین و میکروفون لازم است.',
      'callTimeout': 'زمان اتصال به پایان رسید.',
      'callFailed': 'اتصال ناموفق بود: {error}',
      'callConfigError': 'خطای پیکربندی سرور تماس.',
      'markAllRead': 'علامت‌گذاری همه به‌عنوان خوانده‌شده',
      'openedFile': '{name} باز شد',
      'savedFile': '{name} در {location} ذخیره شد',
    },
    'ur': {
      'invited': '{targets} کو مدعو کیا گیا۔',
      'invitedBy': '{actor} نے {targets} کو مدعو کیا۔',
      'left': '{actor} چیٹ چھوڑ گئے۔',
      'renamed': 'چیٹ کا نام "{name}" کر دیا گیا۔',
      'renamedBy': '{actor} نے چیٹ کا نام "{name}" کر دیا۔',
      'pinned': 'اطلاع پن کر دی گئی۔',
      'pinnedBy': '{actor} نے اطلاع پن کی۔',
      'photo': 'تصویر',
      'video': 'ویڈیو',
      'file': 'فائل',
      'connectingWith': '{name} سے منسلک ہو رہا ہے...',
      'voiceConnecting': 'وائس کال منسلک ہو رہی ہے...',
      'waitingVideo': 'ویڈیو کا انتظار ہے...',
      'micPermissionRequired': 'وائس کال کے لیے مائیکروفون کی اجازت درکار ہے۔',
      'callPermissionsRequired': 'ویڈیو کال کے لیے کیمرہ اور مائیکروفون کی اجازت درکار ہے۔',
      'callTimeout': 'کنکشن کا وقت ختم ہو گیا۔',
      'callFailed': 'کنکشن ناکام: {error}',
      'callConfigError': 'کال سرور کنفیگریشن کی خرابی۔',
      'markAllRead': 'سب کو پڑھا ہوا نشان زد کریں',
      'openedFile': '{name} کھل گئی',
      'savedFile': '{name} کو {location} میں محفوظ کر دیا گیا',
    },
    'bn': {
      'invited': '{targets}-কে আমন্ত্রণ জানানো হয়েছে।',
      'invitedBy': '{actor} {targets}-কে আমন্ত্রণ জানিয়েছেন।',
      'left': '{actor} চ্যাট ছেড়েছেন।',
      'renamed': 'চ্যাটের নাম "{name}" করা হয়েছে।',
      'renamedBy': '{actor} চ্যাটের নাম "{name}" করেছেন।',
      'pinned': 'বিজ্ঞপ্তি পিন করা হয়েছে।',
      'pinnedBy': '{actor} একটি বিজ্ঞপ্তি পিন করেছেন।',
      'photo': 'ছবি',
      'video': 'ভিডিও',
      'file': 'ফাইল',
      'connectingWith': '{name}-এর সাথে সংযুক্ত হচ্ছে...',
      'voiceConnecting': 'ভয়েস কল সংযুক্ত হচ্ছে...',
      'waitingVideo': 'ভিডিওর জন্য অপেক্ষা করা হচ্ছে...',
      'micPermissionRequired': 'ভয়েস কলের জন্য মাইক্রোফোনের অনুমতি প্রয়োজন।',
      'callPermissionsRequired': 'ভিডিও কলের জন্য ক্যামেরা ও মাইক্রোফোনের অনুমতি প্রয়োজন।',
      'callTimeout': 'সংযোগের সময় শেষ হয়েছে।',
      'callFailed': 'সংযোগ ব্যর্থ: {error}',
      'callConfigError': 'কল সার্ভার কনফিগারেশন ত্রুটি।',
      'markAllRead': 'সব পঠিত হিসেবে চিহ্নিত করুন',
      'openedFile': '{name} খোলা হয়েছে',
      'savedFile': '{name} {location}-এ সংরক্ষিত হয়েছে',
    },
    'ta': {
      'invited': '{targets} அழைக்கப்பட்டனர்.',
      'invitedBy': '{actor} {targets}-ஐ அழைத்தார்.',
      'left': '{actor} அரட்டையிலிருந்து வெளியேறினார்.',
      'renamed': 'அரட்டைப் பெயர் "{name}" என மாற்றப்பட்டது.',
      'renamedBy': '{actor} அரட்டைப் பெயரை "{name}" என மாற்றினார்.',
      'pinned': 'அறிவிப்பு பின் செய்யப்பட்டது.',
      'pinnedBy': '{actor} அறிவிப்பைப் பின் செய்தார்.',
      'photo': 'புகைப்படம்',
      'video': 'வீடியோ',
      'file': 'கோப்பு',
      'connectingWith': '{name} உடன் இணைகிறது...',
      'voiceConnecting': 'குரல் அழைப்பு இணைகிறது...',
      'waitingVideo': 'வீடியோவிற்காகக் காத்திருக்கிறது...',
      'micPermissionRequired': 'குரல் அழைப்பிற்கு மைக்ரோஃபோன் அனுமதி தேவை.',
      'callPermissionsRequired': 'வீடியோ அழைப்பிற்கு கேமரா மற்றும் மைக்ரோஃபோன் அனுமதி தேவை.',
      'callTimeout': 'இணைப்பு நேரம் முடிந்தது.',
      'callFailed': 'இணைப்பு தோல்வி: {error}',
      'callConfigError': 'அழைப்பு சேவையக அமைப்பு பிழை.',
      'markAllRead': 'அனைத்தையும் படித்ததாகக் குறி',
      'openedFile': '{name} திறக்கப்பட்டது',
      'savedFile': '{name} {location}-இல் சேமிக்கப்பட்டது',
    },
    'hr': {
      'invited': 'Pozvani: {targets}.',
      'invitedBy': '{actor} je pozvao/la {targets}.',
      'left': '{actor} je napustio/la razgovor.',
      'renamed': 'Naziv razgovora promijenjen u "{name}".',
      'renamedBy': '{actor} je promijenio/la naziv razgovora u "{name}".',
      'pinned': 'Obavijest prikvačena.',
      'pinnedBy': '{actor} je prikvačio/la obavijest.',
      'photo': 'Fotografija',
      'video': 'Video',
      'file': 'Datoteka',
      'connectingWith': 'Povezivanje s {name}...',
      'voiceConnecting': 'Povezivanje glasovnog poziva...',
      'waitingVideo': 'Čekanje videa...',
      'micPermissionRequired': 'Za glasovne pozive potrebno je dopuštenje mikrofona.',
      'callPermissionsRequired': 'Za videopozive potrebna su dopuštenja kamere i mikrofona.',
      'callTimeout': 'Veza je istekla.',
      'callFailed': 'Povezivanje nije uspjelo: {error}',
      'callConfigError': 'Pogreška konfiguracije poslužitelja poziva.',
      'markAllRead': 'Označi sve kao pročitano',
      'openedFile': 'Otvoreno: {name}',
      'savedFile': '{name} spremljeno u {location}',
    },
    'sk': {
      'invited': 'Pozvaní: {targets}.',
      'invitedBy': '{actor} pozval(a) {targets}.',
      'left': '{actor} opustil(a) čet.',
      'renamed': 'Názov četu zmenený na „{name}“.',
      'renamedBy': '{actor} zmenil(a) názov četu na „{name}“.',
      'pinned': 'Oznámenie pripnuté.',
      'pinnedBy': '{actor} pripol(la) oznámenie.',
      'photo': 'Fotka',
      'video': 'Video',
      'file': 'Súbor',
      'connectingWith': 'Pripájanie k {name}...',
      'voiceConnecting': 'Pripájanie hlasového hovoru...',
      'waitingVideo': 'Čakanie na video...',
      'micPermissionRequired': 'Na hlasové hovory je potrebné povolenie mikrofónu.',
      'callPermissionsRequired': 'Na videohovory sú potrebné povolenia kamery a mikrofónu.',
      'callTimeout': 'Časový limit pripojenia vypršal.',
      'callFailed': 'Pripojenie zlyhalo: {error}',
      'callConfigError': 'Chyba konfigurácie servera hovorov.',
      'markAllRead': 'Označiť všetko ako prečítané',
      'openedFile': 'Otvorené {name}',
      'savedFile': 'Uložené {name} do {location}',
    },
    'pt-BR': {
      'invited': '{targets} convidado(s).',
      'invitedBy': '{actor} convidou {targets}.',
      'left': '{actor} saiu da conversa.',
      'renamed': 'Nome da conversa alterado para "{name}".',
      'renamedBy': '{actor} alterou o nome da conversa para "{name}".',
      'pinned': 'Aviso fixado.',
      'pinnedBy': '{actor} fixou um aviso.',
      'photo': 'Foto',
      'video': 'Vídeo',
      'file': 'Arquivo',
      'connectingWith': 'Conectando com {name}...',
      'voiceConnecting': 'Conectando chamada de voz...',
      'waitingVideo': 'Aguardando vídeo...',
      'micPermissionRequired': 'Permissão de microfone necessária para chamadas de voz.',
      'callPermissionsRequired': 'Permissões de câmera e microfone necessárias para chamadas de vídeo.',
      'callTimeout': 'Tempo limite de conexão esgotado.',
      'callFailed': 'Falha na conexão: {error}',
      'callConfigError': 'Erro de configuração do servidor de chamadas.',
      'markAllRead': 'Marcar tudo como lido',
      'openedFile': '{name} aberto',
      'savedFile': '{name} salvo em {location}',
    },
  };
}
