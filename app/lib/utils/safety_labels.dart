import 'additional_language_labels.dart';
import 'package:flutter/material.dart';

String safetyLabel(BuildContext context, String key) {
  final lang = Localizations.localeOf(context).languageCode;
  if (key == 'audio') {
    return AdditionalLanguageLabels.extraLookup(lang, 'safety_audio') ??
        const {
          'ko': '음성',
          'en': 'Voice',
          'id': 'Suara',
          'ja': '音声',
          'zh': '语音',
          'th': 'เสียง',
          'pt': 'Áudio',
          'fil': 'Boses',
          'es': 'Voz',
          'vi': 'Giọng nói',
          'fr': 'Audio',
          'hi': 'आवाज़',
          'ar': 'صوت',
          'de': 'Sprache',
        }[lang] ??
        'Voice';
  }
  final additional = AdditionalLanguageLabels.lookup(lang, 'safety_$key');
  if (additional != null) return additional;
  if (lang == 'es') {
    const spanish = {
      "search": "Buscar mensajes",
      "attachments": "Fotos, vídeos y archivos",
      "report": "Denunciar",
      "block": "Bloquear usuario",
      "unblock": "Desbloquear",
      "blocks": "Usuarios bloqueados",
      "reason": "Motivo de la denuncia",
      "spam": "Spam",
      "harassment": "Acoso",
      "sexual": "Contenido sexual",
      "fraud": "Estafa",
      "violence": "Violencia o amenazas",
      "other": "Otro",
      "details": "Detalles (opcional)",
      "cancel": "Cancelar",
      "send": "Enviar denuncia",
      "sent": "Denuncia enviada para su revisión.",
      "error": "No se pudo completar. Inténtalo de nuevo.",
      "empty": "No hay resultados.",
      "all": "Todo",
      "image": "Fotos",
      "video": "Vídeos",
      "file": "Archivos",
      "more": "Cargar más",
      "blocked":
          "Usuario bloqueado. No recibirás sus mensajes directos ni sus notificaciones.",
      "confirmBlock": "¿Quieres bloquear a este usuario?",
    };
    return spanish[key] ?? key;
  }
  const values = {
    'search': ['대화 검색', 'Search messages', 'Cari pesan'],
    'attachments': [
      '사진 · 동영상 · 파일',
      'Photos, videos & files',
      'Foto, video & file',
    ],
    'report': ['신고', 'Report', 'Laporkan'],
    'block': ['사용자 차단', 'Block user', 'Blokir pengguna'],
    'unblock': ['차단 해제', 'Unblock', 'Buka blokir'],
    'blocks': ['차단한 사용자', 'Blocked users', 'Pengguna diblokir'],
    'reason': ['신고 사유', 'Reason', 'Alasan'],
    'spam': ['스팸', 'Spam', 'Spam'],
    'harassment': ['괴롭힘', 'Harassment', 'Pelecehan'],
    'sexual': ['성적 콘텐츠', 'Sexual content', 'Konten seksual'],
    'fraud': ['사기', 'Fraud', 'Penipuan'],
    'violence': ['폭력·위협', 'Violence or threats', 'Kekerasan atau ancaman'],
    'other': ['기타', 'Other', 'Lainnya'],
    'details': ['상세 내용 (선택)', 'Details (optional)', 'Rincian (opsional)'],
    'cancel': ['취소', 'Cancel', 'Batal'],
    'send': ['신고 접수', 'Submit report', 'Kirim laporan'],
    'sent': [
      '신고가 접수되었습니다. 관리자가 검토합니다.',
      'Report submitted for administrator review.',
      'Laporan dikirim untuk ditinjau administrator.',
    ],
    'error': [
      '처리하지 못했습니다. 다시 시도해 주세요.',
      'Unable to complete. Please try again.',
      'Gagal. Silakan coba lagi.',
    ],
    'empty': ['결과가 없습니다.', 'No results.', 'Tidak ada hasil.'],
    'all': ['전체', 'All', 'Semua'],
    'image': ['사진', 'Photos', 'Foto'],
    'video': ['동영상', 'Videos', 'Video'],
    'file': ['파일', 'Files', 'File'],
    'more': ['더 보기', 'Load more', 'Muat lainnya'],
    'blocked': [
      '차단했습니다. 이 사용자와의 1:1 메시지와 알림이 차단됩니다.',
      'Blocked. Direct messages and notifications from this user are blocked.',
      'Diblokir. Pesan langsung dan notifikasi dari pengguna ini diblokir.',
    ],
    'confirmBlock': [
      '이 사용자를 차단하시겠습니까?',
      'Block this user?',
      'Blokir pengguna ini?',
    ],
  };
  final entry = values[key];
  return entry == null
      ? key
      : entry[lang == 'ko'
            ? 0
            : lang == 'id'
            ? 2
            : 1];
}
