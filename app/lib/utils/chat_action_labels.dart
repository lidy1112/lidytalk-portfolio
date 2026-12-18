import 'additional_language_labels.dart';
import 'package:flutter/material.dart';

String chatActionLabel(BuildContext context, String key) {
  final additional = AdditionalLanguageLabels.lookup(
    Localizations.localeOf(context).languageCode,
    'action_$key',
  );
  if (additional != null) return additional;
  if (Localizations.localeOf(context).languageCode == 'es') {
    const spanish = {
      "pin": "Fijar",
      "unpin": "Desfijar",
      "mute": "Silenciar",
      "unmute": "Activar notificaciones",
      "export": "Exportar conversación",
      "exporting": "Preparando conversación…",
      "saved": "Conversación guardada.",
      "error": "No se pudo completar. Inténtalo de nuevo.",
      "exportInfo":
          "Guarda los mensajes originales y las referencias a los archivos adjuntos en un archivo de texto. No incluye las fotos, los vídeos ni los archivos de audio.",
    };
    return spanish[key] ?? key;
  }
  const languages = ['en', 'ko', 'id', 'ja', 'zh', 'th', 'pt', 'fil'];
  const text = {
    'pin': [
      'Pin',
      '상단 고정',
      'Sematkan',
      'ピン留め',
      '置顶',
      'ปักหมุด',
      'Fixar',
      'I-pin',
    ],
    'unpin': [
      'Unpin',
      '고정 해제',
      'Lepas sematan',
      '固定解除',
      '取消置顶',
      'เลิกปักหมุด',
      'Desafixar',
      'Alisin ang pin',
    ],
    'mute': [
      'Mute',
      '알림 끄기',
      'Bisukan',
      '通知オフ',
      '关闭通知',
      'ปิดแจ้งเตือน',
      'Silenciar',
      'I-mute',
    ],
    'unmute': [
      'Unmute',
      '알림 켜기',
      'Aktifkan notifikasi',
      '通知オン',
      '开启通知',
      'เปิดแจ้งเตือน',
      'Ativar notificações',
      'I-unmute',
    ],
    'export': [
      'Export conversation',
      '대화 내보내기',
      'Ekspor percakapan',
      '会話を保存',
      '导出聊天',
      'ส่งออกแชต',
      'Exportar conversa',
      'I-export ang usapan',
    ],
    'exporting': [
      'Preparing conversation…',
      '대화 파일 준비 중…',
      'Menyiapkan percakapan…',
      '会話を準備中…',
      '正在准备聊天…',
      'กำลังเตรียมแชต…',
      'Preparando conversa…',
      'Inihahanda ang usapan…',
    ],
    'saved': [
      'Conversation saved.',
      '대화를 저장했습니다.',
      'Percakapan disimpan.',
      '会話を保存しました。',
      '聊天已保存。',
      'บันทึกแชตแล้ว',
      'Conversa salva.',
      'Nai-save ang usapan.',
    ],
    'error': [
      'Unable to complete. Please try again.',
      '처리하지 못했습니다. 다시 시도해 주세요.',
      'Gagal. Silakan coba lagi.',
      '失敗しました。再試行してください。',
      '操作失败，请重试。',
      'ไม่สำเร็จ โปรดลองอีกครั้ง',
      'Falha. Tente novamente.',
      'Hindi nagtagumpay. Subukan muli.',
    ],
    'exportInfo': [
      'Save original messages and attachment references as a text file. Photos, videos and audio files are not included.',
      '원문 메시지와 첨부파일 정보를 텍스트 파일로 저장합니다. 사진·동영상·음성 파일 자체는 포함되지 않습니다.',
      'Simpan pesan asli dan informasi lampiran sebagai teks. Foto, video, dan audio tidak disertakan.',
      '原文と添付情報をテキストで保存します。写真・動画・音声本体は含みません。',
      '保存原始消息和附件信息为文本，不包含照片、视频和音频文件本身。',
      'บันทึกข้อความต้นฉบับและข้อมูลไฟล์แนบเป็นข้อความ ไม่รวมไฟล์ภาพ วิดีโอ และเสียง',
      'Salva mensagens originais e referências a anexos em texto. Fotos, vídeos e áudios não são incluídos.',
      'I-save ang orihinal na mensahe at impormasyon ng attachment bilang text. Hindi kasama ang mga larawan, video, at audio.',
    ],
  };
  final index = languages.indexOf(Localizations.localeOf(context).languageCode);
  return text[key]?[index < 0 ? 0 : index] ?? key;
}
