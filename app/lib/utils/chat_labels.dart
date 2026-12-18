import 'additional_language_labels.dart';
import 'package:flutter/widgets.dart';

abstract final class ChatLabels {
  static String draft(BuildContext context) {
    final code = Localizations.localeOf(context).languageCode;
    return AdditionalLanguageLabels.extraLookup(code, 'draft') ??
        const {
          'ko': '초안',
          'en': 'Draft',
          'ja': '下書き',
          'zh': '草稿',
          'id': 'Draf',
          'vi': 'Bản nháp',
          'es': 'Borrador',
          'pt': 'Rascunho',
          'th': 'ฉบับร่าง',
          'fr': 'Brouillon',
          'de': 'Entwurf',
          'ar': 'مسودة',
          'hi': 'ड्राफ़्ट',
          'fil': 'Burador',
        }[code] ??
        'Draft';
  }

  static String more(BuildContext context) => _label(context, _ChatLabel.more);
  static String attach(BuildContext context) =>
      _label(context, _ChatLabel.attach);
  static String emoji(BuildContext context) =>
      _label(context, _ChatLabel.emoji);
  static String message(BuildContext context) =>
      _label(context, _ChatLabel.message);
  static String finishRecording(BuildContext context) =>
      _label(context, _ChatLabel.finishRecording);
  static String preview(BuildContext context) =>
      _label(context, _ChatLabel.preview);
  static String stopPreview(BuildContext context) =>
      _label(context, _ChatLabel.stopPreview);
  static String recordAgain(BuildContext context) =>
      _label(context, _ChatLabel.recordAgain);
  static String unreadDivider(BuildContext context) =>
      _label(context, _ChatLabel.unreadDivider);
  static String newMessages(BuildContext context, int count) =>
      _label(context, _ChatLabel.newMessages).replaceAll('{count}', '$count');

  static String _label(BuildContext context, _ChatLabel label) {
    final code = Localizations.localeOf(context).languageCode;
    final additional = AdditionalLanguageLabels.lookup(
      code,
      'chat_${label.name}',
    );
    if (additional != null) return additional;
    return (_labels[code] ?? _labels['en']!)[label.index];
  }

  static const _labels = {
    'es': [
      'Más opciones',
      'Adjuntar',
      'Emoji',
      'Mensaje',
      'Finalizar grabación',
      'Reproducir grabación',
      'Detener reproducción',
      'Volver a grabar',
      'Nuevos mensajes a continuación',
      '{count} nuevos',
    ],
    'en': [
      'More actions',
      'Attach',
      'Emoji',
      'Message',
      'Done',
      'Play recording',
      'Stop playback',
      'Record again',
      'New messages below',
      '{count} new',
    ],
    'ko': [
      '더 보기',
      '첨부',
      '이모지',
      '메시지',
      '녹음 완료',
      '녹음 재생',
      '재생 중지',
      '다시 녹음',
      '여기부터 새 메시지',
      '새 메시지 {count}개',
    ],
    'id': [
      'Tindakan lain',
      'Lampirkan',
      'Emoji',
      'Pesan',
      'Selesai',
      'Putar rekaman',
      'Hentikan pemutaran',
      'Rekam ulang',
      'Pesan baru di bawah',
      '{count} baru',
    ],
    'ja': [
      'その他の操作',
      '添付',
      '絵文字',
      'メッセージ',
      '録音終了',
      '録音を再生',
      '再生を停止',
      '録音し直す',
      'ここから新着メッセージ',
      '新着 {count} 件',
    ],
    'zh': [
      '更多操作',
      '添加附件',
      '表情',
      '消息',
      '完成录音',
      '播放录音',
      '停止播放',
      '重新录音',
      '以下是新消息',
      '{count} 条新消息',
    ],
    'pt': [
      'Mais ações',
      'Anexar',
      'Emoji',
      'Mensagem',
      'Concluir',
      'Reproduzir gravação',
      'Parar reprodução',
      'Gravar novamente',
      'Novas mensagens abaixo',
      '{count} novas',
    ],
    'th': [
      'ตัวเลือกเพิ่มเติม',
      'แนบไฟล์',
      'อีโมจิ',
      'ข้อความ',
      'บันทึกเสร็จแล้ว',
      'เล่นเสียงที่บันทึก',
      'หยุดเล่น',
      'บันทึกใหม่',
      'ข้อความใหม่ด้านล่าง',
      'ใหม่ {count} ข้อความ',
    ],
    'fil': [
      'Iba pang aksyon',
      'Maglakip',
      'Emoji',
      'Mensahe',
      'Tapos na',
      'I-play ang recording',
      'Ihinto ang playback',
      'Mag-record muli',
      'Mga bagong mensahe sa ibaba',
      '{count} bago',
    ],
  };
}

enum _ChatLabel {
  more,
  attach,
  emoji,
  message,
  finishRecording,
  preview,
  stopPreview,
  recordAgain,
  unreadDivider,
  newMessages,
}
