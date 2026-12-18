import 'additional_language_labels.dart';
import 'package:flutter/widgets.dart';

abstract final class VoiceMessageLabels {
  static const recordingLimit = Duration(minutes: 1);

  static String formatDuration(int seconds) =>
      '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';

  static String remaining(BuildContext context) =>
      AdditionalLanguageLabels.lookup(
        Localizations.localeOf(context).languageCode,
        'voice_remaining',
      ) ??
      switch (Localizations.localeOf(context).languageCode) {
        "vi" => "Thời gian còn lại",
        "fr" => "Temps restant",
        "hi" => "बाकी समय",
        "ar" => "الوقت المتبقي",
        "de" => "Verbleibende Zeit",
        'ko' => '남은 시간',
        'ja' => '残り時間',
        'zh' => '剩余时间',
        'th' => 'เวลาที่เหลือ',
        'pt' => 'Tempo restante',
        'fil' => 'Natitirang oras',
        'id' => 'Waktu tersisa',
        'es' => 'Tiempo restante',
        _ => 'Time remaining',
      };

  static String blockedConversation(
    BuildContext context,
  ) =>
      AdditionalLanguageLabels.extraLookup(
        Localizations.localeOf(context).languageCode,
        'voice_blockedConversation',
      ) ??
      switch (Localizations.localeOf(context).languageCode) {
    'ko' => '차단된 대화에는 음성 메시지를 보낼 수 없습니다.',
    'id' => 'Pesan suara tidak dapat dikirim karena percakapan ini diblokir.',
    'vi' => 'Không thể gửi tin nhắn thoại vì cuộc trò chuyện này bị chặn.',
    'fr' =>
      'Impossible d’envoyer un message vocal dans cette conversation bloquée.',
    'hi' => 'इस ब्लॉक की गई चैट में वॉइस मैसेज नहीं भेज सकते।',
    'ar' => 'لا يمكن إرسال رسالة صوتية في هذه المحادثة المحظورة.',
    'de' =>
      'In diesem blockierten Chat können keine Sprachnachrichten gesendet werden.',
    'ja' => 'ブロックされた会話には音声メッセージを送信できません。',
    'zh' => '无法在已屏蔽的对话中发送语音消息。',
    'th' => 'ไม่สามารถส่งข้อความเสียงในแชตที่ถูกบล็อกได้',
    'pt' => 'Não é possível enviar mensagens de voz nesta conversa bloqueada.',
    'fil' =>
      'Hindi makapagpadala ng mensaheng boses sa naka-block na pag-uusap na ito.',
    'es' =>
      'No se pueden enviar mensajes de voz en esta conversación bloqueada.',
    _ => 'Voice messages cannot be sent in this blocked conversation.',
  };

  static String defaultLanguage(BuildContext context) {
    final language = Localizations.localeOf(context).languageCode;
    return language == 'fil' ? 'tl' : language;
  }

  /// Speech-recognition language choices forwarded to Whisper.
  static const List<MapEntry<String, String>> speechLanguageOptions = [
    MapEntry('en', 'English'),
    MapEntry('ko', '한국어'),
    MapEntry('ja', '日本語'),
    MapEntry('zh', '中文'),
    MapEntry('es', 'Español'),
    MapEntry('fr', 'Français'),
    MapEntry('de', 'Deutsch'),
    MapEntry('pt', 'Português'),
    MapEntry('vi', 'Tiếng Việt'),
    MapEntry('th', 'ไทย'),
    MapEntry('id', 'Bahasa Indonesia'),
    MapEntry('tl', 'Filipino'),
    MapEntry('hi', 'हिन्दी'),
    MapEntry('ar', 'العربية'),
    MapEntry('it', 'Italiano'),
    MapEntry('ru', 'Русский'),
    MapEntry('tr', 'Türkçe'),
    MapEntry('nl', 'Nederlands'),
    MapEntry('pl', 'Polski'),
    MapEntry('uk', 'Українська'),
    MapEntry('ms', 'Bahasa Melayu'),
    MapEntry('sv', 'Svenska'),
    MapEntry('da', 'Dansk'),
    MapEntry('no', 'Norsk'),
    MapEntry('fi', 'Suomi'),
    MapEntry('cs', 'Čeština'),
    MapEntry('ro', 'Română'),
    MapEntry('hu', 'Magyar'),
    MapEntry('el', 'Ελληνικά'),
    MapEntry('he', 'עברית'),
    MapEntry('fa', 'فارسی'),
    MapEntry('ur', 'اردو'),
    MapEntry('bn', 'বাংলা'),
    MapEntry('ta', 'தமிழ்'),
    MapEntry('hr', 'Hrvatski'),
    MapEntry('sk', 'Slovenčina'),
  ];

  static String _lookupVoice(
    BuildContext context,
    String key,
    String Function(String code) fallback,
  ) {
    final code = Localizations.localeOf(context).languageCode;
    return AdditionalLanguageLabels.lookup(code, 'voice_$key') ?? fallback(code);
  }

  static String preview(BuildContext context) => _lookupVoice(
    context,
    'preview',
    (code) => switch (code) {
      "vi" => "Tin nhắn thoại",
      "fr" => "Message vocal",
      "hi" => "वॉइस मैसेज",
      "ar" => "رسالة صوتية",
      "de" => "Sprachnachricht",
      'fil' => 'Mensaheng boses',
      'id' => 'Pesan suara',
      'ja' => '音声メッセージ',
      'ko' => '음성 메시지',
      'pt' => 'Mensagem de voz',
      'th' => 'ข้อความเสียง',
      'zh' => '语音消息',
      'es' => 'Mensaje de voz',
      _ => 'Voice message',
    },
  );

  static String record(BuildContext context) => _lookupVoice(
    context,
    'record',
    (code) => switch (code) {
      "vi" => "Ghi tin nhắn thoại",
      "fr" => "Enregistrer un message vocal",
      "hi" => "वॉइस मैसेज रिकॉर्ड करें",
      "ar" => "تسجيل رسالة صوتية",
      "de" => "Sprachnachricht aufnehmen",
      'fil' => 'Mag-record ng mensahe',
      'id' => 'Rekam pesan suara',
      'ja' => '音声を録音',
      'ko' => '음성 녹음',
      'pt' => 'Gravar mensagem de voz',
      'th' => 'บันทึกข้อความเสียง',
      'zh' => '录制语音',
      'es' => 'Grabar mensaje de voz',
      _ => 'Record voice message',
    },
  );

  static String recognitionLanguage(BuildContext context) => _lookupVoice(
    context,
    'recognitionLanguage',
    (code) => switch (code) {
      "vi" => "Ngôn ngữ giọng nói",
      "fr" => "Langue parlée",
      "hi" => "बोली जाने वाली भाषा",
      "ar" => "لغة الكلام",
      "de" => "Gesprochene Sprache",
      'fil' => 'Wika ng pagsasalita',
      'id' => 'Bahasa ucapan',
      'ja' => '音声認識の言語',
      'ko' => '음성 인식 언어',
      'pt' => 'Idioma da fala',
      'th' => 'ภาษาพูด',
      'zh' => '语音识别语言',
      'es' => 'Idioma del habla',
      _ => 'Speech language',
    },
  );

  static String autoDetect(BuildContext context) => _lookupVoice(
    context,
    'autoDetect',
    (code) => switch (code) {
      "vi" => "Tự động nhận diện",
      "fr" => "Détection automatique",
      "hi" => "अपने आप पहचानें",
      "ar" => "الكشف التلقائي",
      "de" => "Automatisch erkennen",
      'fil' => 'Awtomatikong tukuyin',
      'id' => 'Deteksi otomatis',
      'ja' => '自動検出',
      'ko' => '자동 감지',
      'pt' => 'Detectar automaticamente',
      'th' => 'ตรวจจับอัตโนมัติ',
      'zh' => '自动检测',
      'es' => 'Detectar automáticamente',
      _ => 'Auto-detect',
    },
  );

  static String microphonePermission(BuildContext context) => _lookupVoice(
    context,
    'microphonePermission',
    (code) => switch (code) {
      "vi" => "Cho phép truy cập micro để ghi tin nhắn thoại.",
      "fr" =>
        "Autorisez l’accès au microphone pour enregistrer un message vocal.",
      "hi" => "वॉइस मैसेज रिकॉर्ड करने के लिए माइक्रोफ़ोन की अनुमति दें।",
      "ar" => "اسمح بالوصول إلى الميكروفون لتسجيل رسالة صوتية.",
      "de" =>
        "Erlaube den Mikrofonzugriff, um eine Sprachnachricht aufzunehmen.",
      'fil' => 'Payagan ang paggamit ng mikropono para makapag-record.',
      'id' => 'Izinkan akses mikrofon untuk merekam pesan.',
      'ja' => '録音するにはマイクへのアクセスを許可してください。',
      'ko' => '녹음하려면 마이크 접근을 허용해 주세요.',
      'pt' => 'Permita o acesso ao microfone para gravar.',
      'th' => 'อนุญาตให้ใช้ไมโครโฟนเพื่อบันทึกเสียง',
      'zh' => '请允许访问麦克风以录制语音。',
      'es' => 'Permite el acceso al micrófono para grabar un mensaje de voz.',
      _ => 'Allow microphone access to record a voice message.',
    },
  );
}
