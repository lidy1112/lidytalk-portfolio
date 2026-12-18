import 'additional_language_labels.dart';
import 'package:flutter/material.dart';

/// A utility class that provides manual translations for strings that aren't in the generated localization files.
class ManualLocalizations {
  /// Returns the appropriate translation for the given string based on the current locale.
  static String getTranslation(
    BuildContext context,
    String key, {
    Map<String, dynamic>? args,
  }) {
    final currentLocale = Localizations.localeOf(context);
    final locale = currentLocale.languageCode;

    final additional = AdditionalLanguageLabels.lookup(locale, key, args: args);
    if (additional != null) return additional;

    // English translations
    final Map<String, dynamic> enTranslations = {
      'autoPlayAudioMessages': 'Auto-play Audio Messages',
      'autoPlayAlways': 'Always',
      'autoPlayHeadphonesOnly': 'Headphones/Bluetooth Only',
      'autoPlayOff': 'Off',
      'termsOfService': 'Terms of Service',
      'language': 'Language',
      'couldNotLaunchUrl': args != null
          ? 'Could not launch ${args['url']}'
          : 'Could not launch URL',
      'englishLanguage': 'English',
      'koreanLanguage': '한국어',
      'japaneseLanguage': '日本語',
      'chineseLanguage': '中文',
      'thaiLanguage': 'ไทย (Thai)',
      'portugueseLanguage': 'Português',
      'portugueseBrazilLanguage': 'Português (Brasil)',
      'filipinoLanguage': 'Filipino',
      'translate': 'Translate',
      'pickPhoto': 'Pick Photo',
      'pickPhotoOrVideo': 'Pick Photo/Video',
      'pickFile': 'Pick File',
      'uploadingFile': args != null
          ? "Uploading ${args['fileName']}..."
          : 'Uploading...',
      'failedToUploadFile': args != null
          ? "Failed to upload ${args['fileName']}."
          : 'Failed to upload file.',
      'errorHandlingImage': args != null
          ? "Error handling image: ${args['error']}"
          : 'Error handling image.',
      'errorHandlingFile': args != null
          ? "Error handling file: ${args['error']}"
          : 'Error handling file.',
      'errorHandlingMedia': args != null
          ? "Error handling media: ${args['error']}"
          : 'Error handling media.',
      'translationFailed': args != null
          ? "Translation failed: ${args['error']}"
          : 'Translation failed.',
      'userIdNotFound': 'User ID not found. Cannot start chat.',
      'failedToCreateChatroom': 'Failed to create or get chatroom.',
      'errorStartingChat': args != null
          ? 'Error starting chat: ${args['error']}'
          : 'Error starting chat',
      'failedToOpenContacts': args != null
          ? 'Failed to open add from contacts: ${args['error']}'
          : 'Failed to open add from contacts',
      'unknown': 'Unknown',
      'accountDeletedLogoutFailed': args != null
          ? 'Account deleted, but logout failed: ${args['error']}'
          : 'Account deleted, but logout failed',
      'failedToDeleteAccount': 'Failed to delete account. Please try again.',
      'errorDeletingAccount': args != null
          ? 'Error deleting account: ${args['error']}'
          : 'Error deleting account',
      'passwordResetEmailSent':
          'Password reset email sent (if account exists).',
      'passwordResetEmailFailed': 'Failed to send password reset email.',
    };

    // Korean translations
    final Map<String, dynamic> koTranslations = {
      'autoPlayAudioMessages': '오디오 메시지 자동 재생',
      'autoPlayAlways': '항상',
      'autoPlayHeadphonesOnly': '헤드폰/블루투스만',
      'autoPlayOff': '끄기',
      'termsOfService': '서비스 이용약관',
      'language': '언어',
      'couldNotLaunchUrl': args != null
          ? '${args['url']}을(를) 열 수 없습니다'
          : 'URL을 열 수 없습니다',
      'englishLanguage': 'English',
      'koreanLanguage': '한국어',
      'japaneseLanguage': '日本語',
      'chineseLanguage': '中文',
      'thaiLanguage': '태국어',
      'portugueseLanguage': '포르투갈어',
      'portugueseBrazilLanguage': '포르투갈어(브라질)',
      'filipinoLanguage': '필리핀어',
      'translate': '번역',
      'pickPhoto': '사진 선택',
      'pickPhotoOrVideo': '사진/동영상 선택',
      'pickFile': '파일 선택',
      'uploadingFile': args != null
          ? "${args['fileName']} 업로드 중..."
          : '업로드 중...',
      'failedToUploadFile': args != null
          ? "${args['fileName']} 업로드에 실패했습니다."
          : '업로드에 실패했습니다.',
      'errorHandlingImage': args != null
          ? "이미지 처리 오류: ${args['error']}"
          : '이미지 처리 오류.',
      'errorHandlingFile': args != null
          ? "파일 처리 오류: ${args['error']}"
          : '파일 처리 오류.',
      'errorHandlingMedia': args != null
          ? "미디어 처리 오류: ${args['error']}"
          : '미디어 처리 오류.',
      'translationFailed': args != null ? "번역 실패: ${args['error']}" : '번역 실패.',
      'userIdNotFound': '사용자 ID를 찾을 수 없습니다. 채팅을 시작할 수 없습니다.',
      'failedToCreateChatroom': '채팅방을 생성하거나 가져오는데 실패했습니다.',
      'errorStartingChat': args != null
          ? '채팅 시작 중 오류가 발생했습니다: ${args['error']}'
          : '채팅 시작 중 오류가 발생했습니다',
      'failedToOpenContacts': args != null
          ? '연락처에서 친구 추가를 열지 못했습니다: ${args['error']}'
          : '연락처에서 친구 추가를 열지 못했습니다',
      'unknown': '알 수 없음',
      'accountDeletedLogoutFailed': args != null
          ? '계정이 삭제되었지만 로그아웃에 실패했습니다: ${args['error']}'
          : '계정이 삭제되었지만 로그아웃에 실패했습니다',
      'failedToDeleteAccount': '계정 삭제에 실패했습니다. 다시 시도해주세요.',
      'errorDeletingAccount': args != null
          ? '계정 삭제 중 오류가 발생했습니다: ${args['error']}'
          : '계정 삭제 중 오류가 발생했습니다',
      'passwordResetEmailSent': '비밀번호 재설정 이메일이 발송되었습니다. 받은편지함을 확인해주세요.',
      'passwordResetEmailFailed':
          '비밀번호 재설정 이메일 발송에 실패했습니다. 이메일을 확인하고 다시 시도해주세요.',
    };

    if (locale == 'es') {
      const translations = {
        "autoPlayAudioMessages": "Reproducir mensajes de voz automáticamente",
        "autoPlayAlways": "Siempre",
        "autoPlayHeadphonesOnly": "Solo con auriculares o Bluetooth",
        "autoPlayOff": "Desactivado",
        "termsOfService": "Términos del servicio",
        "language": "Idioma",
        "couldNotLaunchUrl": "No se pudo abrir {url}",
        "englishLanguage": "English",
        "koreanLanguage": "한국어",
        "japaneseLanguage": "日本語",
        "chineseLanguage": "中文",
        "thaiLanguage": "ไทย",
        "portugueseLanguage": "Português",
        "portugueseBrazilLanguage": "Português (Brasil)",
        "filipinoLanguage": "Filipino",
        "translate": "Traducir",
        "pickPhoto": "Elegir foto",
        "pickPhotoOrVideo": "Elegir foto o vídeo",
        "pickFile": "Elegir archivo",
        "uploadingFile": "Subiendo {fileName}…",
        "failedToUploadFile": "No se pudo subir {fileName}.",
        "errorHandlingImage": "Error al procesar la imagen: {error}",
        "errorHandlingFile": "Error al procesar el archivo: {error}",
        "errorHandlingMedia":
            "Error al procesar el contenido multimedia: {error}",
        "translationFailed": "No se pudo traducir: {error}",
        "userIdNotFound":
            "No se encontró el ID del usuario. No se puede iniciar el chat.",
        "failedToCreateChatroom": "No se pudo crear o abrir el chat.",
        "errorStartingChat": "Error al iniciar el chat: {error}",
        "failedToOpenContacts":
            "No se pudo abrir la opción para añadir desde contactos: {error}",
        "unknown": "Desconocido",
        "accountDeletedLogoutFailed":
            "La cuenta se ha eliminado, pero no se pudo cerrar sesión: {error}",
        "failedToDeleteAccount":
            "No se pudo eliminar la cuenta. Inténtalo de nuevo.",
        "errorDeletingAccount": "Error al eliminar la cuenta: {error}",
        "passwordResetEmailSent":
            "Si la cuenta existe, se ha enviado un correo para restablecer la contraseña.",
        "passwordResetEmailFailed":
            "No se pudo enviar el correo para restablecer la contraseña.",
      };
      var value = translations[key] ?? enTranslations[key] ?? key;
      for (final entry in (args ?? <String, dynamic>{}).entries) {
        value = value.replaceAll('{${entry.key}}', '${entry.value}');
      }
      return value;
    }

    if (locale == 'id') {
      final translations = {
        'autoPlayAudioMessages': 'Putar pesan suara otomatis',
        'autoPlayAlways': 'Selalu',
        'autoPlayHeadphonesOnly': 'Hanya dengan headphone atau Bluetooth',
        'autoPlayOff': 'Nonaktif',
        'termsOfService': 'Ketentuan layanan',
        'language': 'Bahasa',
        'couldNotLaunchUrl': args != null
            ? 'Tidak dapat membuka ${args['url']}'
            : 'Tidak dapat membuka URL',
        'translate': 'Terjemahkan',
        'pickPhoto': 'Pilih foto',
        'pickPhotoOrVideo': 'Pilih foto atau video',
        'pickFile': 'Pilih berkas',
        'uploadingFile': args != null
            ? "Mengunggah ${args['fileName']}..."
            : 'Mengunggah...',
        'failedToUploadFile': args != null
            ? "Gagal mengunggah ${args['fileName']}."
            : 'Gagal mengunggah berkas.',
        'errorHandlingImage': args != null
            ? "Terjadi kesalahan saat memproses gambar: ${args['error']}"
            : 'Terjadi kesalahan saat memproses gambar.',
        'errorHandlingFile': args != null
            ? "Terjadi kesalahan saat memproses berkas: ${args['error']}"
            : 'Terjadi kesalahan saat memproses berkas.',
        'errorHandlingMedia': args != null
            ? "Terjadi kesalahan saat memproses media: ${args['error']}"
            : 'Terjadi kesalahan saat memproses media.',
        'translationFailed': args != null
            ? "Terjemahan gagal: ${args['error']}"
            : 'Terjemahan gagal.',
        'userIdNotFound':
            'ID pengguna tidak ditemukan. Chat tidak dapat dimulai.',
        'failedToCreateChatroom': 'Gagal membuat atau membuka ruang chat.',
        'errorStartingChat': args != null
            ? "Terjadi kesalahan saat memulai chat: ${args['error']}"
            : 'Terjadi kesalahan saat memulai chat.',
        'failedToOpenContacts': args != null
            ? "Gagal membuka fitur tambah dari kontak: ${args['error']}"
            : 'Gagal membuka fitur tambah dari kontak.',
        'unknown': 'Tidak diketahui',
        'accountDeletedLogoutFailed': args != null
            ? "Akun telah dihapus, tetapi gagal keluar: ${args['error']}"
            : 'Akun telah dihapus, tetapi gagal keluar.',
        'failedToDeleteAccount': 'Gagal menghapus akun. Coba lagi.',
        'errorDeletingAccount': args != null
            ? "Terjadi kesalahan saat menghapus akun: ${args['error']}"
            : 'Terjadi kesalahan saat menghapus akun.',
        'passwordResetEmailSent':
            'Jika akun terdaftar, email pengaturan ulang kata sandi telah dikirim.',
        'passwordResetEmailFailed':
            'Gagal mengirim email pengaturan ulang kata sandi.',
      };
      return translations[key] ?? enTranslations[key] ?? key;
    }

    const extraCoreLocales = <String, Map<String, String>>{
      'ja': {
        'autoPlayAudioMessages': '音声メッセージを自動再生',
        'autoPlayAlways': '常に',
        'autoPlayHeadphonesOnly': 'ヘッドホン・Bluetoothのみ',
        'autoPlayOff': 'オフ',
        'termsOfService': '利用規約',
        'language': '言語',
        'couldNotLaunchUrl': '{url}を開けませんでした',
        'englishLanguage': 'English',
        'koreanLanguage': '한국어',
        'japaneseLanguage': '日本語',
        'chineseLanguage': '中文',
        'thaiLanguage': 'ไทย',
        'portugueseLanguage': 'Português',
        'portugueseBrazilLanguage': 'Português (Brasil)',
        'filipinoLanguage': 'Filipino',
        'translate': '翻訳',
        'pickPhoto': '写真を選択',
        'pickPhotoOrVideo': '写真・動画を選択',
        'pickFile': 'ファイルを選択',
        'uploadingFile': '{fileName}をアップロード中…',
        'failedToUploadFile': '{fileName}のアップロードに失敗しました。',
        'errorHandlingImage': '画像の処理中にエラーが発生しました: {error}',
        'errorHandlingFile': 'ファイルの処理中にエラーが発生しました: {error}',
        'errorHandlingMedia': 'メディアの処理中にエラーが発生しました: {error}',
        'translationFailed': '翻訳に失敗しました: {error}',
        'userIdNotFound': 'ユーザーIDが見つかりません。チャットを開始できません。',
        'failedToCreateChatroom': 'チャットルームを作成または開けませんでした。',
        'errorStartingChat': 'チャットの開始中にエラーが発生しました: {error}',
        'failedToOpenContacts': '連絡先からの追加を開けませんでした: {error}',
        'unknown': '不明',
        'accountDeletedLogoutFailed': 'アカウントは削除されましたが、ログアウトに失敗しました: {error}',
        'failedToDeleteAccount': 'アカウントの削除に失敗しました。もう一度お試しください。',
        'errorDeletingAccount': 'アカウント削除中にエラーが発生しました: {error}',
        'passwordResetEmailSent': '登録されている場合はパスワード再設定メールを送信しました。',
        'passwordResetEmailFailed': 'パスワード再設定メールの送信に失敗しました。',
      },
      'zh': {
        'autoPlayAudioMessages': '自动播放语音消息',
        'autoPlayAlways': '始终',
        'autoPlayHeadphonesOnly': '仅耳机或蓝牙',
        'autoPlayOff': '关闭',
        'termsOfService': '服务条款',
        'language': '语言',
        'couldNotLaunchUrl': '无法打开 {url}',
        'englishLanguage': 'English',
        'koreanLanguage': '한국어',
        'japaneseLanguage': '日本語',
        'chineseLanguage': '中文',
        'thaiLanguage': 'ไทย',
        'portugueseLanguage': 'Português',
        'portugueseBrazilLanguage': 'Português (Brasil)',
        'filipinoLanguage': 'Filipino',
        'translate': '翻译',
        'pickPhoto': '选择照片',
        'pickPhotoOrVideo': '选择照片或视频',
        'pickFile': '选择文件',
        'uploadingFile': '正在上传 {fileName}…',
        'failedToUploadFile': '上传 {fileName} 失败。',
        'errorHandlingImage': '处理图片时出错：{error}',
        'errorHandlingFile': '处理文件时出错：{error}',
        'errorHandlingMedia': '处理媒体时出错：{error}',
        'translationFailed': '翻译失败：{error}',
        'userIdNotFound': '未找到用户 ID，无法发起聊天。',
        'failedToCreateChatroom': '无法创建或打开聊天室。',
        'errorStartingChat': '发起聊天时出错：{error}',
        'failedToOpenContacts': '无法打开从通讯录添加：{error}',
        'unknown': '未知',
        'accountDeletedLogoutFailed': '账号已注销，但退出登录失败：{error}',
        'failedToDeleteAccount': '注销账号失败，请重试。',
        'errorDeletingAccount': '注销账号时出错：{error}',
        'passwordResetEmailSent': '如果账号存在，已发送重置密码邮件。',
        'passwordResetEmailFailed': '发送重置密码邮件失败。',
      },
      'th': {
        'autoPlayAudioMessages': 'เล่นข้อความเสียงอัตโนมัติ',
        'autoPlayAlways': 'เสมอ',
        'autoPlayHeadphonesOnly': 'เฉพาะหูฟังหรือบลูทูธ',
        'autoPlayOff': 'ปิด',
        'termsOfService': 'ข้อกำหนดการใช้งาน',
        'language': 'ภาษา',
        'couldNotLaunchUrl': 'ไม่สามารถเปิด {url} ได้',
        'englishLanguage': 'English',
        'koreanLanguage': '한국어',
        'japaneseLanguage': '日本語',
        'chineseLanguage': '中文',
        'thaiLanguage': 'ไทย',
        'portugueseLanguage': 'Português',
        'portugueseBrazilLanguage': 'Português (Brasil)',
        'filipinoLanguage': 'Filipino',
        'translate': 'แปล',
        'pickPhoto': 'เลือกรูปภาพ',
        'pickPhotoOrVideo': 'เลือกรูปภาพหรือวิดีโอ',
        'pickFile': 'เลือกไฟล์',
        'uploadingFile': 'กำลังอัปโหลด {fileName}…',
        'failedToUploadFile': 'อัปโหลด {fileName} ไม่สำเร็จ',
        'errorHandlingImage': 'เกิดข้อผิดพลาดในการจัดการรูปภาพ: {error}',
        'errorHandlingFile': 'เกิดข้อผิดพลาดในการจัดการไฟล์: {error}',
        'errorHandlingMedia': 'เกิดข้อผิดพลาดในการจัดการสื่อ: {error}',
        'translationFailed': 'แปลไม่สำเร็จ: {error}',
        'userIdNotFound': 'ไม่พบ ID ผู้ใช้ ไม่สามารถเริ่มแชทได้',
        'failedToCreateChatroom': 'ไม่สามารถสร้างหรือเปิดห้องแชทได้',
        'errorStartingChat': 'เกิดข้อผิดพลาดในการเริ่มแชท: {error}',
        'failedToOpenContacts': 'ไม่สามารถเปิดการเพิ่มจากรายชื่อได้: {error}',
        'unknown': 'ไม่ทราบ',
        'accountDeletedLogoutFailed': 'ลบบัญชีแล้ว แต่ออกจากระบบไม่สำเร็จ: {error}',
        'failedToDeleteAccount': 'ลบบัญชีไม่สำเร็จ โปรดลองอีกครั้ง',
        'errorDeletingAccount': 'เกิดข้อผิดพลาดในการลบบัญชี: {error}',
        'passwordResetEmailSent': 'หากมีบัญชีนี้อยู่ ระบบได้ส่งอีเมลรีเซ็ตรหัสผ่านแล้ว',
        'passwordResetEmailFailed': 'ส่งอีเมลรีเซ็ตรหัสผ่านไม่สำเร็จ',
      },
      'pt': {
        'autoPlayAudioMessages': 'Reproduzir mensagens de áudio automaticamente',
        'autoPlayAlways': 'Sempre',
        'autoPlayHeadphonesOnly': 'Apenas fones ou Bluetooth',
        'autoPlayOff': 'Desativado',
        'termsOfService': 'Termos de Uso',
        'language': 'Idioma',
        'couldNotLaunchUrl': 'Não foi possível abrir {url}',
        'englishLanguage': 'English',
        'koreanLanguage': '한국어',
        'japaneseLanguage': '日本語',
        'chineseLanguage': '中文',
        'thaiLanguage': 'ไทย',
        'portugueseLanguage': 'Português',
        'portugueseBrazilLanguage': 'Português (Brasil)',
        'filipinoLanguage': 'Filipino',
        'translate': 'Traduzir',
        'pickPhoto': 'Escolher foto',
        'pickPhotoOrVideo': 'Escolher foto ou vídeo',
        'pickFile': 'Escolher ficheiro',
        'uploadingFile': 'A carregar {fileName}…',
        'failedToUploadFile': 'Falha ao carregar {fileName}.',
        'errorHandlingImage': 'Erro ao processar a imagem: {error}',
        'errorHandlingFile': 'Erro ao processar o ficheiro: {error}',
        'errorHandlingMedia': 'Erro ao processar multimédia: {error}',
        'translationFailed': 'Falha na tradução: {error}',
        'userIdNotFound': 'ID de utilizador não encontrado. Não é possível iniciar o chat.',
        'failedToCreateChatroom': 'Não foi possível criar ou abrir a sala de chat.',
        'errorStartingChat': 'Erro ao iniciar o chat: {error}',
        'failedToOpenContacts': 'Não foi possível abrir a adição por contactos: {error}',
        'unknown': 'Desconhecido',
        'accountDeletedLogoutFailed': 'Conta eliminada, mas falhou ao terminar sessão: {error}',
        'failedToDeleteAccount': 'Falha ao eliminar conta. Tente novamente.',
        'errorDeletingAccount': 'Erro ao eliminar conta: {error}',
        'passwordResetEmailSent': 'Se a conta existir, foi enviado um e-mail de redefinição de palavra-passe.',
        'passwordResetEmailFailed': 'Falha ao enviar o e-mail de redefinição de palavra-passe.',
      },
      'pt_BR': {
        'autoPlayAudioMessages': 'Reproduzir áudios automaticamente',
        'autoPlayAlways': 'Sempre',
        'autoPlayHeadphonesOnly': 'Somente fones ou Bluetooth',
        'autoPlayOff': 'Desativado',
        'termsOfService': 'Termos de Uso',
        'language': 'Idioma',
        'couldNotLaunchUrl': 'Não foi possível abrir {url}',
        'englishLanguage': 'English',
        'koreanLanguage': '한국어',
        'japaneseLanguage': '日本語',
        'chineseLanguage': '中文',
        'thaiLanguage': 'ไทย',
        'portugueseLanguage': 'Português',
        'portugueseBrazilLanguage': 'Português (Brasil)',
        'filipinoLanguage': 'Filipino',
        'translate': 'Traduzir',
        'pickPhoto': 'Escolher foto',
        'pickPhotoOrVideo': 'Escolher foto ou vídeo',
        'pickFile': 'Escolher arquivo',
        'uploadingFile': 'Enviando {fileName}…',
        'failedToUploadFile': 'Falha ao enviar {fileName}.',
        'errorHandlingImage': 'Erro ao processar imagem: {error}',
        'errorHandlingFile': 'Erro ao processar arquivo: {error}',
        'errorHandlingMedia': 'Erro ao processar mídia: {error}',
        'translationFailed': 'Falha na tradução: {error}',
        'userIdNotFound': 'ID do usuário não encontrado. Não foi possível iniciar a conversa.',
        'failedToCreateChatroom': 'Não foi possível criar ou abrir a conversa.',
        'errorStartingChat': 'Erro ao iniciar conversa: {error}',
        'failedToOpenContacts': 'Não foi possível abrir adicionar pelos contatos: {error}',
        'unknown': 'Desconhecido',
        'accountDeletedLogoutFailed': 'Conta excluída, mas falhou ao sair: {error}',
        'failedToDeleteAccount': 'Falha ao excluir a conta. Tente novamente.',
        'errorDeletingAccount': 'Erro ao excluir a conta: {error}',
        'passwordResetEmailSent': 'Se a conta existir, enviamos um e-mail para redefinir a senha.',
        'passwordResetEmailFailed': 'Falha ao enviar o e-mail de redefinição de senha.',
      },
      'fil': {
        'autoPlayAudioMessages': 'Awtomatikong i-play ang audio messages',
        'autoPlayAlways': 'Palagi',
        'autoPlayHeadphonesOnly': 'Headphones/Bluetooth lang',
        'autoPlayOff': 'Naka-off',
        'termsOfService': 'Mga Tuntunin ng Serbisyo',
        'language': 'Wika',
        'couldNotLaunchUrl': 'Hindi mabuksan ang {url}',
        'englishLanguage': 'English',
        'koreanLanguage': '한국어',
        'japaneseLanguage': '日本語',
        'chineseLanguage': '中文',
        'thaiLanguage': 'ไทย',
        'portugueseLanguage': 'Português',
        'portugueseBrazilLanguage': 'Português (Brasil)',
        'filipinoLanguage': 'Filipino',
        'translate': 'Isalin',
        'pickPhoto': 'Pumili ng larawan',
        'pickPhotoOrVideo': 'Pumili ng larawan o video',
        'pickFile': 'Pumili ng file',
        'uploadingFile': 'Ina-upload ang {fileName}…',
        'failedToUploadFile': 'Nabigong i-upload ang {fileName}.',
        'errorHandlingImage': 'May error sa pagproseso ng larawan: {error}',
        'errorHandlingFile': 'May error sa pagproseso ng file: {error}',
        'errorHandlingMedia': 'May error sa pagproseso ng media: {error}',
        'translationFailed': 'Nabigo ang pagsasalin: {error}',
        'userIdNotFound': 'Hindi makita ang User ID. Hindi masimulan ang chat.',
        'failedToCreateChatroom': 'Hindi magawa o mabuksan ang chatroom.',
        'errorStartingChat': 'May error sa pagsisimula ng chat: {error}',
        'failedToOpenContacts': 'Hindi mabuksan ang pagdagdag mula sa contacts: {error}',
        'unknown': 'Hindi kilala',
        'accountDeletedLogoutFailed': 'Nabura ang account, pero nabigong mag-logout: {error}',
        'failedToDeleteAccount': 'Nabigong burahin ang account. Pakisubukan muli.',
        'errorDeletingAccount': 'May error sa pagbura ng account: {error}',
        'passwordResetEmailSent': 'Kung rehistrado ang account, naipadala na ang password reset email.',
        'passwordResetEmailFailed': 'Nabigong ipadala ang password reset email.',
      },
    };

    final extraKey =
        (locale == 'pt' && currentLocale.countryCode == 'BR') ? 'pt_BR' : locale;
    final extraMap = extraCoreLocales[extraKey];
    if (extraMap != null) {
      var value = extraMap[key] ?? enTranslations[key]?.toString() ?? key;
      for (final entry in (args ?? <String, dynamic>{}).entries) {
        value = value.replaceAll('{${entry.key}}', '${entry.value}');
      }
      return value;
    }

    // Return the appropriate translation based on the current locale
    if (locale == 'ko') {
      return koTranslations[key] ?? key;
    } else {
      return enTranslations[key] ?? key;
    }
  }

  /// Language options helper used by Settings and Signup screens
  /// Returns a list of tuples (Locale, localizedLabel) for all supported languages
  static List<Map<String, dynamic>> getSupportedLanguageOptions(
    BuildContext context,
  ) {
    return const [
      {'locale': Locale('en'), 'label': 'English'},
      {'locale': Locale('es'), 'label': 'Español'},
      {'locale': Locale('vi'), 'label': 'Tiếng Việt'},
      {'locale': Locale('fr'), 'label': 'Français'},
      {'locale': Locale('hi'), 'label': 'हिन्दी'},
      {'locale': Locale('ar'), 'label': 'العربية'},
      {'locale': Locale('de'), 'label': 'Deutsch'},
      {'locale': Locale('ko'), 'label': '한국어'},
      {'locale': Locale('ja'), 'label': '日本語'},
      {'locale': Locale('zh'), 'label': '中文'},
      {'locale': Locale('th'), 'label': 'ไทย'},
      {'locale': Locale('pt'), 'label': 'Português'},
      {'locale': Locale('pt', 'BR'), 'label': 'Português (Brasil)'},
      {'locale': Locale('fil'), 'label': 'Filipino'},
      {'locale': Locale('id'), 'label': 'Bahasa Indonesia'},
      {'locale': Locale('it'), 'label': 'Italiano'},
      {'locale': Locale('ru'), 'label': 'Русский'},
      {'locale': Locale('tr'), 'label': 'Türkçe'},
      {'locale': Locale('nl'), 'label': 'Nederlands'},
      {'locale': Locale('pl'), 'label': 'Polski'},
      {'locale': Locale('uk'), 'label': 'Українська'},
      {'locale': Locale('ms'), 'label': 'Bahasa Melayu'},
      {'locale': Locale('sv'), 'label': 'Svenska'},
      {'locale': Locale('da'), 'label': 'Dansk'},
      {'locale': Locale('no'), 'label': 'Norsk'},
      {'locale': Locale('fi'), 'label': 'Suomi'},
      {'locale': Locale('cs'), 'label': 'Čeština'},
      {'locale': Locale('ro'), 'label': 'Română'},
      {'locale': Locale('hu'), 'label': 'Magyar'},
      {'locale': Locale('el'), 'label': 'Ελληνικά'},
      {'locale': Locale('he'), 'label': 'עברית'},
      {'locale': Locale('fa'), 'label': 'فارسی'},
      {'locale': Locale('ur'), 'label': 'اردو'},
      {'locale': Locale('bn'), 'label': 'বাংলা'},
      {'locale': Locale('ta'), 'label': 'தமிழ்'},
      {'locale': Locale('hr'), 'label': 'Hrvatski'},
      {'locale': Locale('sk'), 'label': 'Slovenčina'},
    ];
  }
}
