(function () {
  var LANGS = [
    ['en', 'English'], ['ko', '한국어'], ['id', 'Bahasa Indonesia'], ['ja', '日本語'],
    ['zh', '中文'], ['vi', 'Tiếng Việt'], ['th', 'ภาษาไทย'], ['es', 'Español'],
    ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['ar', 'العربية'],
    ['hi', 'हिन्दी'], ['fil', 'Filipino'], ['it', 'Italiano'], ['ru', 'Русский'],
    ['tr', 'Türkçe'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['uk', 'Українська'],
    ['ms', 'Bahasa Melayu'], ['sv', 'Svenska'], ['da', 'Dansk'], ['no', 'Norsk'],
    ['fi', 'Suomi'], ['cs', 'Čeština'], ['ro', 'Română'], ['hu', 'Magyar'],
    ['el', 'Ελληνικά'], ['he', 'עברית'], ['fa', 'فارسی'], ['ur', 'اردو'],
    ['bn', 'বাংলা'], ['ta', 'தமிழ்'], ['hr', 'Hrvatski'], ['sk', 'Slovenčina']
  ];
  var RTL = { ar: true, he: true, fa: true, ur: true };

  function normalizeLang(raw) {
    var s = (raw || '').trim().toLowerCase().replace(/_/g, '-');
    if (!s) return 'en';
    var base = s.split('-')[0];
    if (base === 'tl') base = 'fil';
    if (base === 'nb' || base === 'nn') base = 'no';
    if (base === 'iw') base = 'he';
    for (var i = 0; i < LANGS.length; i++) {
      if (LANGS[i][0] === base) return base;
    }
    return 'en';
  }

  var T = {
    en: {
      daTitle: 'Delete Your Account', daDesc: 'Enter your email and password to permanently delete your LidyTalk account and data. This action cannot be undone.',
      daEmail: 'Email', daPass: 'Password', daBtn: 'Delete Account', daBusy: 'Deleting...', daOk: 'Account deleted successfully.',
      daErr: 'Error: ', daNet: 'An error occurred. Please try again later.',
      rpTitle: 'Reset Your Password', rpLabel: 'New Password', rpBtn: 'Reset Password', rpBusy: 'Processing...',
      rpMissing: 'Invalid or missing password reset token in URL.', rpNoToken: 'Cannot proceed without a valid token.',
      rpOk: 'Your password has been reset successfully. You can now log in with your new password.',
      rpFail: 'Password reset failed: ', rpNet: 'An error occurred while trying to reset your password.',
      vsTitle: '✅ Email Verification Successful', vsM1: 'Your email address has been successfully verified.', vsM2: 'You can now return to the app to continue.',
      vfTitle: '❌ Email Verification Failed', vfMsg: 'Email verification failed.', vfUnk: 'An unknown error occurred.',
      vfMiss: 'Verification token is missing.', vfInv: 'The verification token is invalid or has expired.', vfAlready: 'This email address is already verified.', vfErr: 'Error: '
    },
    ko: {
      daTitle: '계정 삭제', daDesc: '리디톡 계정과 데이터를 영구 삭제하려면 이메일과 비밀번호를 입력하세요. 삭제 후에는 복구할 수 없습니다.',
      daEmail: '이메일', daPass: '비밀번호', daBtn: '계정 삭제', daBusy: '삭제 중...', daOk: '계정이 성공적으로 삭제되었습니다.',
      daErr: '오류: ', daNet: '오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      rpTitle: '비밀번호 재설정', rpLabel: '새 비밀번호', rpBtn: '비밀번호 변경', rpBusy: '처리 중...',
      rpMissing: '유효하지 않거나 누락된 재설정 토큰입니다.', rpNoToken: '유효한 토큰 없이 진행할 수 없습니다.',
      rpOk: '비밀번호가 성공적으로 변경되었습니다. 새 비밀번호로 로그인해 주세요.',
      rpFail: '비밀번호 변경 실패: ', rpNet: '비밀번호 재설정 중 오류가 발생했습니다.',
      vsTitle: '✅ 이메일 인증 완료', vsM1: '이메일 주소가 성공적으로 인증되었습니다.', vsM2: '이제 앱으로 돌아가 로그인을 계속 진행할 수 있습니다.',
      vfTitle: '❌ 이메일 인증 실패', vfMsg: '이메일 인증에 실패했습니다.', vfUnk: '알 수 없는 오류가 발생했습니다.',
      vfMiss: '인증 토큰이 없습니다.', vfInv: '인증 토큰이 유효하지 않거나 만료되었습니다.', vfAlready: '이미 인증된 이메일 주소입니다.', vfErr: '오류: '
    },
    id: {
      daTitle: 'Hapus Akun Anda', daDesc: 'Masukkan email dan kata sandi Anda untuk menghapus akun LidyTalk beserta data Anda secara permanen.',
      daEmail: 'Email', daPass: 'Kata Sandi', daBtn: 'Hapus Akun', daBusy: 'Menghapus...', daOk: 'Akun berhasil dihapus.',
      daErr: 'Kesalahan: ', daNet: 'Terjadi kesalahan. Silakan coba lagi nanti.',
      rpTitle: 'Atur Ulang Kata Sandi', rpLabel: 'Kata Sandi Baru', rpBtn: 'Atur Ulang Kata Sandi', rpBusy: 'Memproses...',
      rpMissing: 'Token pengaturan ulang tidak valid atau hilang.', rpNoToken: 'Tidak dapat melanjutkan tanpa token yang valid.',
      rpOk: 'Kata sandi Anda berhasil diubah. Silakan masuk dengan kata sandi baru.',
      rpFail: 'Gagal mengatur ulang: ', rpNet: 'Terjadi kesalahan saat mengatur ulang kata sandi.',
      vsTitle: '✅ Verifikasi Email Berhasil', vsM1: 'Alamat email Anda telah berhasil diverifikasi.', vsM2: 'Anda sekarang dapat kembali ke aplikasi untuk melanjutkan.',
      vfTitle: '❌ Verifikasi Email Gagal', vfMsg: 'Verifikasi email gagal.', vfUnk: 'Terjadi kesalahan yang tidak diketahui.',
      vfMiss: 'Token verifikasi tidak ditemukan.', vfInv: 'Token verifikasi tidak valid atau kedaluwarsa.', vfAlready: 'Alamat email ini sudah terverifikasi.', vfErr: 'Kesalahan: '
    },
    ja: {
      daTitle: 'アカウント削除', daDesc: 'LidyTalkアカウントと関連データを完全に削除するには、メールアドレスとパスワードを入力してください。',
      daEmail: 'メールアドレス', daPass: 'パスワード', daBtn: 'アカウントを削除', daBusy: '削除中...', daOk: 'アカウントが正常に削除されました。',
      daErr: 'エラー: ', daNet: 'エラーが発生しました。後ほどもう一度お試しください。',
      rpTitle: 'パスワード再設定', rpLabel: '新しいパスワード', rpBtn: 'パスワードを再設定', rpBusy: '処理中...',
      rpMissing: 'URLのパスワード再設定トークンが無効または不足しています。', rpNoToken: '有効なトークンがないため続行できません。',
      rpOk: 'パスワードが正常にリセットされました。新しいパスワードでログインできます。',
      rpFail: '再設定に失敗しました: ', rpNet: 'パスワードのリセット中にエラーが発生しました。',
      vsTitle: '✅ メール認証完了', vsM1: 'メールアドレスの認証が完了しました。', vsM2: 'アプリに戻ってログインを続行してください。',
      vfTitle: '❌ メール認証失敗', vfMsg: 'メール認証に失敗しました。', vfUnk: '不明なエラーが発生しました。',
      vfMiss: '認証トークンが見つかりません。', vfInv: '認証トークンが無効または期限切れです。', vfAlready: 'このメールアドレスは既に認証済みです。', vfErr: 'エラー: '
    },
    zh: {
      daTitle: '删除账户', daDesc: '请输入您的邮箱和密码以永久删除您的 LidyTalk 账户及相关数据。此操作不可撤销。',
      daEmail: '邮箱', daPass: '密码', daBtn: '删除账户', daBusy: '正在删除...', daOk: '账户已成功删除。',
      daErr: '错误：', daNet: '发生错误，请稍后重试。',
      rpTitle: '重置密码', rpLabel: '新密码', rpBtn: '重置密码', rpBusy: '处理中...',
      rpMissing: '链接中的密码重置令牌无效或缺失。', rpNoToken: '没有有效令牌，无法继续。',
      rpOk: '您的密码已成功重置，现在可以使用新密码登录。',
      rpFail: '密码重置失败：', rpNet: '重置密码时发生错误。',
      vsTitle: '✅ 邮箱验证成功', vsM1: '您的邮箱地址已成功验证。', vsM2: '现在您可以返回应用继续登录。',
      vfTitle: '❌ 邮箱验证失败', vfMsg: '邮箱验证失败。', vfUnk: '发生未知错误。',
      vfMiss: '缺少验证令牌。', vfInv: '验证令牌无效或已过期。', vfAlready: '该邮箱地址已验证。', vfErr: '错误：'
    },
    vi: {
      daTitle: 'Xóa Tài Khoản', daDesc: 'Nhập email và mật khẩu để xóa vĩnh viễn tài khoản LidyTalk và dữ liệu liên quan.',
      daEmail: 'Email', daPass: 'Mật khẩu', daBtn: 'Xóa Tài Khoản', daBusy: 'Đang xóa...', daOk: 'Đã xóa tài khoản thành công.',
      daErr: 'Lỗi: ', daNet: 'Đã xảy ra lỗi. Vui lòng thử lại sau.',
      rpTitle: 'Đặt Lại Mật Khẩu', rpLabel: 'Mật khẩu mới', rpBtn: 'Đặt Lại Mật Khẩu', rpBusy: 'Đang xử lý...',
      rpMissing: 'Mã đặt lại mật khẩu không hợp lệ hoặc bị thiếu.', rpNoToken: 'Không thể tiếp tục nếu không có mã hợp lệ.',
      rpOk: 'Mật khẩu của bạn đã được đặt lại thành công.',
      rpFail: 'Đặt lại thất bại: ', rpNet: 'Đã xảy ra lỗi khi đặt lại mật khẩu.',
      vsTitle: '✅ Xác Minh Email Thành Công', vsM1: 'Địa chỉ email của bạn đã được xác minh thành công.', vsM2: 'Bây giờ bạn có thể quay lại ứng dụng để tiếp tục.',
      vfTitle: '❌ Xác Minh Email Thất Bại', vfMsg: 'Xác minh email thất bại.', vfUnk: 'Đã xảy ra lỗi không xác định.',
      vfMiss: 'Thiếu mã xác minh.', vfInv: 'Mã xác minh không hợp lệ hoặc đã hết hạn.', vfAlready: 'Địa chỉ email này đã được xác minh.', vfErr: 'Lỗi: '
    },
    th: {
      daTitle: 'ลบบัญชีของคุณ', daDesc: 'กรอกอีเมลและรหัสผ่านเพื่อลบบัญชี LidyTalk และข้อมูลทั้งหมดอย่างถาวร',
      daEmail: 'อีเมล', daPass: 'รหัสผ่าน', daBtn: 'ลบบัญชี', daBusy: 'กำลังลบ...', daOk: 'ลบบัญชีเรียบร้อยแล้ว',
      daErr: 'ข้อผิดพลาด: ', daNet: 'เกิดข้อผิดพลาด โปรดลองอีกครั้งในภายหลัง',
      rpTitle: 'ตั้งรหัสผ่านใหม่', rpLabel: 'รหัสผ่านใหม่', rpBtn: 'เปลี่ยนรหัสผ่าน', rpBusy: 'กำลังดำเนินการ...',
      rpMissing: 'โทเค็นรีเซ็ตรหัสผ่านไม่ถูกต้องหรือหายไป', rpNoToken: 'ไม่สามารถดำเนินการต่อได้หากไม่มีโทเค็นที่ถูกต้อง',
      rpOk: 'เปลี่ยนรหัสผ่านสำเร็จแล้ว คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้ทันที',
      rpFail: 'เปลี่ยนรหัสผ่านไม่สำเร็จ: ', rpNet: 'เกิดข้อผิดพลาดระหว่างการตั้งรหัสผ่านใหม่',
      vsTitle: '✅ ยืนยันอีเมลสำเร็จ', vsM1: 'ยืนยันที่อยู่อีเมลของคุณเรียบร้อยแล้ว', vsM2: 'คุณสามารถกลับไปที่แอปเพื่อใช้งานต่อได้',
      vfTitle: '❌ ยืนยันอีเมลไม่สำเร็จ', vfMsg: 'การยืนยันอีเมลล้มเหลว', vfUnk: 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ',
      vfMiss: 'ไม่พบโทเค็นยืนยัน', vfInv: 'โทเค็นยืนยันไม่ถูกต้องหรือหมดอายุแล้ว', vfAlready: 'อีเมลนี้ได้รับการยืนยันแล้ว', vfErr: 'ข้อผิดพลาด: '
    },
    es: {
      daTitle: 'Eliminar tu Cuenta', daDesc: 'Ingresa tu correo y contraseña para eliminar permanentemente tu cuenta de LidyTalk y sus datos.',
      daEmail: 'Correo electrónico', daPass: 'Contraseña', daBtn: 'Eliminar Cuenta', daBusy: 'Eliminando...', daOk: 'Cuenta eliminada correctamente.',
      daErr: 'Error: ', daNet: 'Ocurrió un error. Inténtalo de nuevo más tarde.',
      rpTitle: 'Restablecer Contraseña', rpLabel: 'Nueva contraseña', rpBtn: 'Restablecer Contraseña', rpBusy: 'Procesando...',
      rpMissing: 'El token de restablecimiento no es válido o falta.', rpNoToken: 'No se puede continuar sin un token válido.',
      rpOk: 'Tu contraseña se ha restablecido correctamente.',
      rpFail: 'Error al restablecer: ', rpNet: 'Ocurrió un error al restablecer tu contraseña.',
      vsTitle: '✅ Verificación de Correo Exitosa', vsM1: 'Tu dirección de correo ha sido verificada con éxito.', vsM2: 'Ya puedes volver a la app para continuar.',
      vfTitle: '❌ Error de Verificación', vfMsg: 'La verificación de correo falló.', vfUnk: 'Ocurrió un error desconocido.',
      vfMiss: 'Falta el token de verificación.', vfInv: 'El token de verificación es inválido o expiró.', vfAlready: 'Este correo ya está verificado.', vfErr: 'Error: '
    },
    pt: {
      daTitle: 'Excluir sua Conta', daDesc: 'Digite seu e-mail e senha para excluir permanentemente sua conta LidyTalk e seus dados.',
      daEmail: 'E-mail', daPass: 'Senha', daBtn: 'Excluir Conta', daBusy: 'Excluindo...', daOk: 'Conta excluída com sucesso.',
      daErr: 'Erro: ', daNet: 'Ocorreu um erro. Tente novamente mais tarde.',
      rpTitle: 'Redefinir Senha', rpLabel: 'Nova senha', rpBtn: 'Redefinir Senha', rpBusy: 'Processando...',
      rpMissing: 'Token de redefinição inválido ou ausente.', rpNoToken: 'Não é possível continuar sem um token válido.',
      rpOk: 'Sua senha foi redefinida com sucesso.',
      rpFail: 'Falha ao redefinir: ', rpNet: 'Ocorreu um erro ao redefinir sua senha.',
      vsTitle: '✅ E-mail Verificado com Sucesso', vsM1: 'Seu endereço de e-mail foi verificado com sucesso.', vsM2: 'Agora você pode voltar ao aplicativo para continuar.',
      vfTitle: '❌ Falha na Verificação', vfMsg: 'A verificação do e-mail falhou.', vfUnk: 'Ocorreu um erro desconhecido.',
      vfMiss: 'Token de verificação ausente.', vfInv: 'Token inválido ou expirado.', vfAlready: 'Este e-mail já foi verificado.', vfErr: 'Erro: '
    },
    fr: {
      daTitle: 'Supprimer votre compte', daDesc: 'Saisissez votre e-mail et votre mot de passe pour supprimer définitivement votre compte LidyTalk et vos données.',
      daEmail: 'E-mail', daPass: 'Mot de passe', daBtn: 'Supprimer le compte', daBusy: 'Suppression...', daOk: 'Compte supprimé avec succès.',
      daErr: 'Erreur : ', daNet: 'Une erreur est survenue. Veuillez réessayer plus tard.',
      rpTitle: 'Réinitialiser le mot de passe', rpLabel: 'Nouveau mot de passe', rpBtn: 'Réinitialiser', rpBusy: 'Traitement...',
      rpMissing: 'Jeton de réinitialisation manquant ou invalide.', rpNoToken: 'Impossible de continuer sans jeton valide.',
      rpOk: 'Votre mot de passe a été réinitialisé avec succès.',
      rpFail: 'Échec : ', rpNet: 'Une erreur est survenue lors de la réinitialisation.',
      vsTitle: '✅ E-mail vérifié avec succès', vsM1: 'Votre adresse e-mail a bien été vérifiée.', vsM2: "Vous pouvez maintenant retourner dans l'application.",
      vfTitle: '❌ Échec de vérification', vfMsg: "La vérification de l'e-mail a échoué.", vfUnk: 'Une erreur inconnue est survenue.',
      vfMiss: 'Jeton de vérification manquant.', vfInv: 'Jeton invalide ou expiré.', vfAlready: 'Cet e-mail est déjà vérifié.', vfErr: 'Erreur : '
    },
    de: {
      daTitle: 'Konto löschen', daDesc: 'Gib deine E-Mail-Adresse und dein Passwort ein, um dein LidyTalk-Konto und alle Daten dauerhaft zu löschen.',
      daEmail: 'E-Mail', daPass: 'Passwort', daBtn: 'Konto löschen', daBusy: 'Wird gelöscht...', daOk: 'Konto erfolgreich gelöscht.',
      daErr: 'Fehler: ', daNet: 'Ein Fehler ist aufgetreten. Bitte später erneut versuchen.',
      rpTitle: 'Passwort zurücksetzen', rpLabel: 'Neues Passwort', rpBtn: 'Passwort zurücksetzen', rpBusy: 'Wird verarbeitet...',
      rpMissing: 'Ungültiger oder fehlender Reset-Token.', rpNoToken: 'Ohne gültigen Token nicht möglich.',
      rpOk: 'Dein Passwort wurde erfolgreich zurückgesetzt.',
      rpFail: 'Zurücksetzen fehlgeschlagen: ', rpNet: 'Fehler beim Zurücksetzen des Passworts.',
      vsTitle: '✅ E-Mail erfolgreich bestätigt', vsM1: 'Deine E-Mail-Adresse wurde erfolgreich bestätigt.', vsM2: 'Du kannst jetzt zur App zurückkehren.',
      vfTitle: '❌ E-Mail-Bestätigung fehlgeschlagen', vfMsg: 'Die Bestätigung ist fehlgeschlagen.', vfUnk: 'Unbekannter Fehler.',
      vfMiss: 'Bestätigungstoken fehlt.', vfInv: 'Bestätigungstoken ungültig oder abgelaufen.', vfAlready: 'Diese E-Mail wurde bereits bestätigt.', vfErr: 'Fehler: '
    },
    ar: {
      daTitle: 'حذف حسابك', daDesc: 'أدخل بريدك الإلكتروني وكلمة المرور لحذف حساب LidyTalk وبياناتك نهائيًا.',
      daEmail: 'البريد الإلكتروني', daPass: 'كلمة المرور', daBtn: 'حذف الحساب', daBusy: 'جارٍ الحذف...', daOk: 'تم حذف الحساب بنجاح.',
      daErr: 'خطأ: ', daNet: 'حدث خطأ. يرجى المحاولة لاحقًا.',
      rpTitle: 'إعادة تعيين كلمة المرور', rpLabel: 'كلمة المرور الجديدة', rpBtn: 'تغيير كلمة المرور', rpBusy: 'جارٍ المعالجة...',
      rpMissing: 'رمز إعادة التعيين غير صالح أو مفقود.', rpNoToken: 'لا يمكن المتابعة بدون رمز صالح.',
      rpOk: 'تم تغيير كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.',
      rpFail: 'فشلت العملية: ', rpNet: 'حدث خطأ أثناء إعادة تعيين كلمة المرور.',
      vsTitle: '✅ تم تأكيد البريد الإلكتروني', vsM1: 'تم التحقق من بريدك الإلكتروني بنجاح.', vsM2: 'يمكنك الآن العودة إلى التطبيق للمتابعة.',
      vfTitle: '❌ فشل التحقق من البريد', vfMsg: 'فشل التحقق من البريد الإلكتروني.', vfUnk: 'حدث خطأ غير معروف.',
      vfMiss: 'رمز التحقق مفقود.', vfInv: 'رمز التحقق غير صالح أو منتهي الصلاحية.', vfAlready: 'تم التحقق من هذا البريد مسبقًا.', vfErr: 'خطأ: '
    },
    hi: {
      daTitle: 'अपना खाता हटाएँ', daDesc: 'अपना LidyTalk खाता और डेटा स्थायी रूप से हटाने के लिए ईमेल और पासवर्ड दर्ज करें।',
      daEmail: 'ईमेल', daPass: 'पासवर्ड', daBtn: 'खाता हटाएँ', daBusy: 'हटाया जा रहा है...', daOk: 'खाता सफलतापूर्वक हटाया गया।',
      daErr: 'त्रुटि: ', daNet: 'कोई त्रुटि हुई। कृपया बाद में पुनः प्रयास करें।',
      rpTitle: 'पासवर्ड रीसेट करें', rpLabel: 'नया पासवर्ड', rpBtn: 'पासवर्ड बदलें', rpBusy: 'प्रोसेस हो रहा है...',
      rpMissing: 'रीसेट टोकन अमान्य या गायब है।', rpNoToken: 'मान्य टोकन के बिना आगे नहीं बढ़ सकते।',
      rpOk: 'आपका पासवर्ड सफलतापूर्वक बदल दिया गया है।',
      rpFail: 'रीसेट विफल: ', rpNet: 'पासवर्ड रीसेट करते समय त्रुटि हुई।',
      vsTitle: '✅ ईमेल सत्यापन सफल', vsM1: 'आपका ईमेल सफलतापूर्वक सत्यापित हो गया है।', vsM2: 'अब आप ऐप पर वापस जा सकते हैं।',
      vfTitle: '❌ ईमेल सत्यापन विफल', vfMsg: 'ईमेल सत्यापन विफल रहा।', vfUnk: 'अज्ञात त्रुटि हुई।',
      vfMiss: 'सत्यापन टोकन गायब है।', vfInv: 'सत्यापन टोकन अमान्य या समाप्त हो गया है।', vfAlready: 'यह ईमेल पहले ही सत्यापित है।', vfErr: 'त्रुटि: '
    },
    fil: {
      daTitle: 'Tanggalin ang Account', daDesc: 'Ilagay ang iyong email at password upang permanenteng burahin ang iyong LidyTalk account at data.',
      daEmail: 'Email', daPass: 'Password', daBtn: 'Tanggalin ang Account', daBusy: 'Binubura...', daOk: 'Matagumpay na natanggal ang account.',
      daErr: 'Error: ', daNet: 'May naganap na error. Pakisubukan muli mamaya.',
      rpTitle: 'I-reset ang Password', rpLabel: 'Bagong Password', rpBtn: 'I-reset ang Password', rpBusy: 'Pinoproseso...',
      rpMissing: 'Hindi wasto o kulang ang reset token.', rpNoToken: 'Hindi makapagpatuloy nang walang wastong token.',
      rpOk: 'Matagumpay na na-reset ang iyong password.',
      rpFail: 'Nabigo ang pag-reset: ', rpNet: 'May naganap na error sa pag-reset ng password.',
      vsTitle: '✅ Matagumpay ang Beripikasyon ng Email', vsM1: 'Matagumpay na naberipika ang iyong email.', vsM2: 'Maaari ka nang bumalik sa app upang magpatuloy.',
      vfTitle: '❌ Nabigo ang Beripikasyon', vfMsg: 'Nabigo ang pagberipika ng email.', vfUnk: 'Hindi kilalang error.',
      vfMiss: 'Nawawala ang verification token.', vfInv: 'Hindi wasto o paso na ang token.', vfAlready: 'Beripikado na ang email na ito.', vfErr: 'Error: '
    },
    it: {
      daTitle: 'Elimina il tuo account', daDesc: 'Inserisci email e password per eliminare definitivamente il tuo account LidyTalk e i relativi dati.',
      daEmail: 'Email', daPass: 'Password', daBtn: 'Elimina account', daBusy: 'Eliminazione...', daOk: 'Account eliminato con successo.',
      daErr: 'Errore: ', daNet: 'Si è verificato un errore. Riprova più tardi.',
      rpTitle: 'Reimposta password', rpLabel: 'Nuova password', rpBtn: 'Reimposta password', rpBusy: 'Elaborazione...',
      rpMissing: 'Token di reimpostazione mancante o non valido.', rpNoToken: 'Impossibile procedere senza un token valido.',
      rpOk: 'La tua password è stata reimpostata con successo.',
      rpFail: 'Reimpostazione non riuscita: ', rpNet: 'Errore durante la reimpostazione della password.',
      vsTitle: '✅ Verifica email completata', vsM1: 'Il tuo indirizzo email è stato verificato con successo.', vsM2: "Ora puoi tornare all'app per continuare.",
      vfTitle: '❌ Verifica email non riuscita', vfMsg: 'La verifica dell’email non è riuscita.', vfUnk: 'Errore sconosciuto.',
      vfMiss: 'Token di verifica mancante.', vfInv: 'Token non valido o scaduto.', vfAlready: 'Questa email è già stata verificata.', vfErr: 'Errore: '
    },
    ru: {
      daTitle: 'Удаление аккаунта', daDesc: 'Введите email и пароль, чтобы навсегда удалить аккаунт LidyTalk и все связанные данные.',
      daEmail: 'Email', daPass: 'Пароль', daBtn: 'Удалить аккаунт', daBusy: 'Удаление...', daOk: 'Аккаунт успешно удалён.',
      daErr: 'Ошибка: ', daNet: 'Произошла ошибка. Повторите попытку позже.',
      rpTitle: 'Сброс пароля', rpLabel: 'Новый пароль', rpBtn: 'Сбросить пароль', rpBusy: 'Обработка...',
      rpMissing: 'Недействительный или отсутствующий токен сброса.', rpNoToken: 'Невозможно продолжить без действительного токена.',
      rpOk: 'Ваш пароль успешно изменён. Теперь вы можете войти.',
      rpFail: 'Ошибка сброса: ', rpNet: 'Произошла ошибка при сбросе пароля.',
      vsTitle: '✅ Email подтверждён', vsM1: 'Ваш адрес электронной почты успешно подтверждён.', vsM2: 'Теперь вы можете вернуться в приложение.',
      vfTitle: '❌ Ошибка подтверждения Email', vfMsg: 'Не удалось подтвердить email.', vfUnk: 'Неизвестная ошибка.',
      vfMiss: 'Токен подтверждения отсутствует.', vfInv: 'Токен недействителен или истёк.', vfAlready: 'Этот email уже подтверждён.', vfErr: 'Ошибка: '
    },
    tr: {
      daTitle: 'Hesabını Sil', daDesc: 'LidyTalk hesabınızı ve verilerinizi kalıcı olarak silmek için e-posta ve şifrenizi girin.',
      daEmail: 'E-posta', daPass: 'Şifre', daBtn: 'Hesabı Sil', daBusy: 'Siliniyor...', daOk: 'Hesap başarıyla silindi.',
      daErr: 'Hata: ', daNet: 'Bir hata oluştu. Lütfen daha sonra tekrar deneyin.',
      rpTitle: 'Şifreyi Sıfırla', rpLabel: 'Yeni Şifre', rpBtn: 'Şifreyi Sıfırla', rpBusy: 'İşleniyor...',
      rpMissing: 'Geçersiz veya eksik şifre sıfırlama belirteci.', rpNoToken: 'Geçerli bir belirteç olmadan devam edilemez.',
      rpOk: 'Şifreniz başarıyla sıfırlandı.',
      rpFail: 'Sıfırlama başarısız: ', rpNet: 'Şifre sıfırlanırken bir hata oluştu.',
      vsTitle: '✅ E-posta Doğrulama Başarılı', vsM1: 'E-posta adresiniz başarıyla doğrulandı.', vsM2: 'Devam etmek için uygulamaya dönebilirsiniz.',
      vfTitle: '❌ E-posta Doğrulama Başarısız', vfMsg: 'E-posta doğrulaması başarısız oldu.', vfUnk: 'Bilinmeyen bir hata oluştu.',
      vfMiss: 'Doğrulama belirteci eksik.', vfInv: 'Doğrulama belirteci geçersiz veya süresi dolmuş.', vfAlready: 'Bu e-posta zaten doğrulanmış.', vfErr: 'Hata: '
    },
    nl: {
      daTitle: 'Account verwijderen', daDesc: 'Vul je e-mailadres en wachtwoord in om je LidyTalk-account en gegevens permanent te verwijderen.',
      daEmail: 'E-mailadres', daPass: 'Wachtwoord', daBtn: 'Account verwijderen', daBusy: 'Verwijderen...', daOk: 'Account succesvol verwijderd.',
      daErr: 'Fout: ', daNet: 'Er is een fout opgetreden. Probeer het later opnieuw.',
      rpTitle: 'Wachtwoord resetten', rpLabel: 'Nieuw wachtwoord', rpBtn: 'Wachtwoord resetten', rpBusy: 'Bezig...',
      rpMissing: 'Ongeldige of ontbrekende resettokens.', rpNoToken: 'Kan niet doorgaan zonder geldig token.',
      rpOk: 'Je wachtwoord is succesvol gereset.',
      rpFail: 'Reset mislukt: ', rpNet: 'Er is een fout opgetreden bij het resetten.',
      vsTitle: '✅ E-mail geverifieerd', vsM1: 'Je e-mailadres is succesvol geverifieerd.', vsM2: 'Je kunt nu terugkeren naar de app.',
      vfTitle: '❌ Verificatie mislukt', vfMsg: 'E-mailverificatie mislukt.', vfUnk: 'Onbekende fout.',
      vfMiss: 'Verificatietoken ontbreekt.', vfInv: 'Token is ongeldig of verlopen.', vfAlready: 'Dit e-mailadres is al geverifieerd.', vfErr: 'Fout: '
    },
    pl: {
      daTitle: 'Usuń konto', daDesc: 'Wpisz swój e-mail i hasło, aby trwale usunąć konto LidyTalk oraz powiązane dane.',
      daEmail: 'E-mail', daPass: 'Hasło', daBtn: 'Usuń konto', daBusy: 'Usuwanie...', daOk: 'Konto zostało pomyślnie usunięte.',
      daErr: 'Błąd: ', daNet: 'Wystąpił błąd. Spróbuj ponownie później.',
      rpTitle: 'Zresetuj hasło', rpLabel: 'Nowe hasło', rpBtn: 'Zmień hasło', rpBusy: 'Przetwarzanie...',
      rpMissing: 'Nieprawidłowy lub brakujący token resetowania.', rpNoToken: 'Nie można kontynuować bez prawidłowego tokenu.',
      rpOk: 'Hasło zostało pomyślnie zresetowane.',
      rpFail: 'Reset nie powiódł się: ', rpNet: 'Wystąpił błąd podczas resetowania hasła.',
      vsTitle: '✅ E-mail zweryfikowany', vsM1: 'Twój adres e-mail został pomyślnie zweryfikowany.', vsM2: 'Możesz teraz wrócić do aplikacji.',
      vfTitle: '❌ Błąd weryfikacji e-maila', vfMsg: 'Weryfikacja e-maila nie powiodła się.', vfUnk: 'Wystąpił nieznany błąd.',
      vfMiss: 'Brak tokenu weryfikacyjnego.', vfInv: 'Token jest nieprawidłowy lub wygasł.', vfAlready: 'Ten adres e-mail został już zweryfikowany.', vfErr: 'Błąd: '
    },
    uk: {
      daTitle: 'Видалення акаунта', daDesc: 'Введіть email і пароль, щоб назавжди видалити акаунт LidyTalk та пов’язані дані.',
      daEmail: 'Email', daPass: 'Пароль', daBtn: 'Видалити акаунт', daBusy: 'Видалення...', daOk: 'Акаунт успішно видалено.',
      daErr: 'Помилка: ', daNet: 'Сталася помилка. Спробуйте пізніше.',
      rpTitle: 'Скидання пароля', rpLabel: 'Новий пароль', rpBtn: 'Змінити пароль', rpBusy: 'Обробка...',
      rpMissing: 'Недійсний або відсутній токен скидання.', rpNoToken: 'Неможливо продовжити без дійсного токена.',
      rpOk: 'Ваш пароль успішно змінено.',
      rpFail: 'Помилка скидання: ', rpNet: 'Сталася помилка під час скидання пароля.',
      vsTitle: '✅ Email підтверджено', vsM1: 'Вашу електронну пошту успішно підтверджено.', vsM2: 'Тепер ви можете повернутися в додаток.',
      vfTitle: '❌ Помилка підтвердження', vfMsg: 'Не вдалося підтвердити email.', vfUnk: 'Невідома помилка.',
      vfMiss: 'Токен підтвердження відсутній.', vfInv: 'Токен недійсний або прострочений.', vfAlready: 'Цей email уже підтверджено.', vfErr: 'Помилка: '
    },
    ms: {
      daTitle: 'Padam Akaun Anda', daDesc: 'Masukkan e-mel dan kata laluan anda untuk memadam akaun LidyTalk serta data anda secara kekal.',
      daEmail: 'E-mel', daPass: 'Kata Laluan', daBtn: 'Padam Akaun', daBusy: 'Memadam...', daOk: 'Akaun berjaya dipadam.',
      daErr: 'Ralat: ', daNet: 'Ralat berlaku. Sila cuba lagi nanti.',
      rpTitle: 'Tetapkan Semula Kata Laluan', rpLabel: 'Kata Laluan Baharu', rpBtn: 'Tetapkan Semula', rpBusy: 'Memproses...',
      rpMissing: 'Token tetapan semula tidak sah atau tiada.', rpNoToken: 'Tidak dapat meneruskan tanpa token yang sah.',
      rpOk: 'Kata laluan anda berjaya ditetapkan semula.',
      rpFail: 'Gagal menetapkan semula: ', rpNet: 'Ralat berlaku semasa menetapkan semula kata laluan.',
      vsTitle: '✅ Pengesahan E-mel Berjaya', vsM1: 'Alamat e-mel anda telah berjaya disahkan.', vsM2: 'Anda kini boleh kembali ke aplikasi.',
      vfTitle: '❌ Pengesahan E-mel Gagal', vfMsg: 'Pengesahan e-mel gagal.', vfUnk: 'Ralat tidak diketahui berlaku.',
      vfMiss: 'Token pengesahan tiada.', vfInv: 'Token tidak sah atau telah tamat tempoh.', vfAlready: 'E-mel ini telah disahkan.', vfErr: 'Ralat: '
    },
    sv: {
      daTitle: 'Ta bort ditt konto', daDesc: 'Ange e-post och lösenord för att permanent ta bort ditt LidyTalk-konto och din data.',
      daEmail: 'E-post', daPass: 'Lösenord', daBtn: 'Ta bort konto', daBusy: 'Tar bort...', daOk: 'Kontot har tagits bort.',
      daErr: 'Fel: ', daNet: 'Ett fel uppstod. Försök igen senare.',
      rpTitle: 'Återställ lösenord', rpLabel: 'Nytt lösenord', rpBtn: 'Återställ lösenord', rpBusy: 'Bearbetar...',
      rpMissing: 'Ogiltig eller saknad återställningstoken.', rpNoToken: 'Kan inte fortsätta utan giltig token.',
      rpOk: 'Ditt lösenord har återställts.',
      rpFail: 'Återställning misslyckades: ', rpNet: 'Ett fel uppstod när lösenordet skulle återställas.',
      vsTitle: '✅ E-post verifierad', vsM1: 'Din e-postadress har verifierats.', vsM2: 'Du kan nu återgå till appen.',
      vfTitle: '❌ Verifiering misslyckades', vfMsg: 'E-postverifiering misslyckades.', vfUnk: 'Ett okänt fel uppstod.',
      vfMiss: 'Verifieringstoken saknas.', vfInv: 'Token är ogiltig eller har gått ut.', vfAlready: 'Denna e-post är redan verifierad.', vfErr: 'Fel: '
    },
    da: {
      daTitle: 'Slet din konto', daDesc: 'Indtast din e-mail og adgangskode for permanent at slette din LidyTalk-konto og data.',
      daEmail: 'E-mail', daPass: 'Adgangskode', daBtn: 'Slet konto', daBusy: 'Sletter...', daOk: 'Kontoen er slettet.',
      daErr: 'Fejl: ', daNet: 'Der opstod en fejl. Prøv igen senere.',
      rpTitle: 'Nulstil adgangskode', rpLabel: 'Ny adgangskode', rpBtn: 'Nulstil adgangskode', rpBusy: 'Behandler...',
      rpMissing: 'Ugyldigt eller manglende nulstillingstoken.', rpNoToken: 'Kan ikke fortsætte uden et gyldigt token.',
      rpOk: 'Din adgangskode er blevet nulstillet.',
      rpFail: 'Nulstilling mislykkedes: ', rpNet: 'Der opstod en fejl under nulstilling.',
      vsTitle: '✅ E-mail bekræftet', vsM1: 'Din e-mailadresse er blevet bekræftet.', vsM2: 'Du kan nu vende tilbage til appen.',
      vfTitle: '❌ Bekræftelse mislykkedes', vfMsg: 'E-mailbekræftelse mislykkedes.', vfUnk: 'Ukendt fejl.',
      vfMiss: 'Bekræftelsestoken mangler.', vfInv: 'Token er ugyldigt eller udløbet.', vfAlready: 'Denne e-mail er allerede bekræftet.', vfErr: 'Fejl: '
    },
    no: {
      daTitle: 'Slett kontoen din', daDesc: 'Skriv inn e-post og passord for å slette LidyTalk-kontoen og dataene dine permanent.',
      daEmail: 'E-post', daPass: 'Passord', daBtn: 'Slett konto', daBusy: 'Sletter...', daOk: 'Kontoen ble slettet.',
      daErr: 'Feil: ', daNet: 'Det oppstod en feil. Prøv igjen senere.',
      rpTitle: 'Tilbakestill passord', rpLabel: 'Nytt passord', rpBtn: 'Tilbakestill passord', rpBusy: 'Behandler...',
      rpMissing: 'Ugyldig eller manglende token.', rpNoToken: 'Kan ikke fortsette uten gyldig token.',
      rpOk: 'Passordet ditt er tilbakestilt.',
      rpFail: 'Tilbakestilling feilet: ', rpNet: 'Det oppstod en feil under tilbakestilling.',
      vsTitle: '✅ E-post bekreftet', vsM1: 'E-postadressen din er nå bekreftet.', vsM2: 'Du kan nå gå tilbake til appen.',
      vfTitle: '❌ Bekreftelse mislyktes', vfMsg: 'E-postbekreftelse mislyktes.', vfUnk: 'Ukjent feil oppstod.',
      vfMiss: 'Bekreftelsestoken mangler.', vfInv: 'Token er ugyldig eller utløpt.', vfAlready: 'Denne e-posten er allerede bekreftet.', vfErr: 'Feil: '
    },
    fi: {
      daTitle: 'Poista tilisi', daDesc: 'Syötä sähköpostisi ja salasanasi poistaaksesi LidyTalk-tilisi ja tietosi pysyvästi.',
      daEmail: 'Sähköposti', daPass: 'Salasana', daBtn: 'Poista tili', daBusy: 'Poistetaan...', daOk: 'Tili poistettu onnistuneesti.',
      daErr: 'Virhe: ', daNet: 'Tapahtui virhe. Yritä myöhemmin uudelleen.',
      rpTitle: 'Vaihda salasana', rpLabel: 'Uusi salasana', rpBtn: 'Vaihda salasana', rpBusy: 'Käsitellään...',
      rpMissing: 'Virheellinen tai puuttuva nollaustunniste.', rpNoToken: 'Ei voida jatkaa ilman kelvollista tunnistetta.',
      rpOk: 'Salasanasi on vaihdettu onnistuneesti.',
      rpFail: 'Vaihto epäonnistui: ', rpNet: 'Salasanan vaihdossa tapahtui virhe.',
      vsTitle: '✅ Sähköposti vahvistettu', vsM1: 'Sähköpostiosoitteesi on vahvistettu.', vsM2: 'Voit nyt palata sovellukseen.',
      vfTitle: '❌ Vahvistus epäonnistui', vfMsg: 'Sähköpostin vahvistus epäonnistui.', vfUnk: 'Tuntematon virhe.',
      vfMiss: 'Vahvistustunniste puuttuu.', vfInv: 'Tunniste on virheellinen tai vanhentunut.', vfAlready: 'Tämä sähköposti on jo vahvistettu.', vfErr: 'Virhe: '
    },
    cs: {
      daTitle: 'Smazat účet', daDesc: 'Zadejte svůj e-mail a heslo pro trvalé smazání účtu LidyTalk a všech souvisejících dat.',
      daEmail: 'E-mail', daPass: 'Heslo', daBtn: 'Smazat účet', daBusy: 'Mazání...', daOk: 'Účet byl úspěšně smazán.',
      daErr: 'Chyba: ', daNet: 'Došlo k chybě. Zkuste to prosím později.',
      rpTitle: 'Obnovit heslo', rpLabel: 'Nové heslo', rpBtn: 'Obnovit heslo', rpBusy: 'Zpracování...',
      rpMissing: 'Neplatný nebo chybějící token pro obnovení.', rpNoToken: 'Nelze pokračovat bez platného tokenu.',
      rpOk: 'Vaše heslo bylo úspěšně změněno.',
      rpFail: 'Obnovení selhalo: ', rpNet: 'Při obnovování hesla došlo k chybě.',
      vsTitle: '✅ E-mail ověřen', vsM1: 'Vaše e-mailová adresa byla úspěšně ověřena.', vsM2: 'Nyní se můžete vrátit do aplikace.',
      vfTitle: '❌ Ověření selhalo', vfMsg: 'Ověření e-mailu se nezdařilo.', vfUnk: 'Došlo k neznámé chybě.',
      vfMiss: 'Chybí ověřovací token.', vfInv: 'Ověřovací token je neplatný nebo vypršel.', vfAlready: 'Tento e-mail je již ověřen.', vfErr: 'Chyba: '
    },
    ro: {
      daTitle: 'Șterge contul', daDesc: 'Introdu adresa de e-mail și parola pentru a șterge definitiv contul LidyTalk și datele asociate.',
      daEmail: 'E-mail', daPass: 'Parolă', daBtn: 'Șterge contul', daBusy: 'Se șterge...', daOk: 'Contul a fost șters cu succes.',
      daErr: 'Eroare: ', daNet: 'A apărut o eroare. Încearcă din nou mai târziu.',
      rpTitle: 'Resetează parola', rpLabel: 'Parolă nouă', rpBtn: 'Resetează parola', rpBusy: 'Se procesează...',
      rpMissing: 'Token de resetare invalid sau lipsă.', rpNoToken: 'Nu se poate continua fără un token valid.',
      rpOk: 'Parola ta a fost resetată cu succes.',
      rpFail: 'Resetare eșuată: ', rpNet: 'A apărut o eroare la resetarea parolei.',
      vsTitle: '✅ E-mail verificat', vsM1: 'Adresa ta de e-mail a fost verificată cu succes.', vsM2: 'Te poți întoarce acum în aplicație.',
      vfTitle: '❌ Verificare eșuată', vfMsg: 'Verificarea e-mailului a eșuat.', vfUnk: 'A apărut o eroare necunoscută.',
      vfMiss: 'Tokenul de verificare lipsește.', vfInv: 'Tokenul este invalid sau a expirat.', vfAlready: 'Acest e-mail este deja verificat.', vfErr: 'Eroare: '
    },
    hu: {
      daTitle: 'Fiók törlése', daDesc: 'Add meg az e-mail-címed és a jelszavad a LidyTalk-fiókod és az adataid végleges törléséhez.',
      daEmail: 'E-mail', daPass: 'Jelszó', daBtn: 'Fiók törlése', daBusy: 'Törlés...', daOk: 'A fiók sikeresen törölve.',
      daErr: 'Hiba: ', daNet: 'Hiba történt. Próbáld meg később.',
      rpTitle: 'Jelszó visszaállítása', rpLabel: 'Új jelszó', rpBtn: 'Jelszó módosítása', rpBusy: 'Feldolgozás...',
      rpMissing: 'Érvénytelen vagy hiányzó visszaállító token.', rpNoToken: 'Érvényes token nélkül nem folytatható.',
      rpOk: 'A jelszavad sikeresen megváltozott.',
      rpFail: 'Sikertelen visszaállítás: ', rpNet: 'Hiba történt a jelszó visszaállításakor.',
      vsTitle: '✅ E-mail megerősítve', vsM1: 'Az e-mail-címed sikeresen meg lett erősítve.', vsM2: 'Most visszatérhetsz az alkalmazásba.',
      vfTitle: '❌ Megerősítés sikertelen', vfMsg: 'Az e-mail megerősítése nem sikerült.', vfUnk: 'Ismeretlen hiba történt.',
      vfMiss: 'Hiányzó megerősítő token.', vfInv: 'A token érvénytelen vagy lejárt.', vfAlready: 'Ez az e-mail-cím már meg van erősítve.', vfErr: 'Hiba: '
    },
    el: {
      daTitle: 'Διαγραφή Λογαριασμού', daDesc: 'Εισαγάγετε το email και τον κωδικό σας για οριστική διαγραφή του λογαριασμού LidyTalk.',
      daEmail: 'Email', daPass: 'Κωδικός', daBtn: 'Διαγραφή Λογαριασμού', daBusy: 'Διαγραφή...', daOk: 'Ο λογαριασμός διαγράφηκε επιτυχώς.',
      daErr: 'Σφάλμα: ', daNet: 'Παρουσιάστηκε σφάλμα. Δοκιμάστε ξανά αργότερα.',
      rpTitle: 'Επαναφορά Κωδικού', rpLabel: 'Νέος Κωδικός', rpBtn: 'Αλλαγή Κωδικού', rpBusy: 'Επεξεργασία...',
      rpMissing: 'Μη έγκυρο ή απόν διακριτικό επαναφοράς.', rpNoToken: 'Δεν είναι δυνατή η συνέχεια χωρίς έγκυρο διακριτικό.',
      rpOk: 'Ο κωδικός σας άλλαξε επιτυχώς.',
      rpFail: 'Αποτυχία: ', rpNet: 'Παρουσιάστηκε σφάλμα κατά την επαναφορά κωδικού.',
      vsTitle: '✅ Επιτυχής Επαλήθευση Email', vsM1: 'Η διεύθυνση email σας επαληθεύτηκε επιτυχώς.', vsM2: 'Μπορείτε τώρα να επιστρέψετε στην εφαρμογή.',
      vfTitle: '❌ Αποτυχία Επαλήθευσης Email', vfMsg: 'Η επαλήθευση email απέτυχε.', vfUnk: 'Προέκυψε άγνωστο σφάλμα.',
      vfMiss: 'Λείπει το διακριτικό επαλήθευσης.', vfInv: 'Το διακριτικό είναι άκυρο ή έληξε.', vfAlready: 'Αυτό το email έχει ήδη επαληθευτεί.', vfErr: 'Σφάλμα: '
    },
    he: {
      daTitle: 'מחיקת חשבון', daDesc: 'הזן אימייל וסיסמה כדי למחוק לצמיתות את חשבון LidyTalk והנתונים שלך.',
      daEmail: 'אימייל', daPass: 'סיסמה', daBtn: 'מחק חשבון', daBusy: 'מוחק...', daOk: 'החשבון נמחק בהצלחה.',
      daErr: 'שגיאה: ', daNet: 'אירעה שגיאה. נסה שוב מאוחר יותר.',
      rpTitle: 'איפוס סיסמה', rpLabel: 'סיסמה חדשה', rpBtn: 'אפס סיסמה', rpBusy: 'מעבד...',
      rpMissing: 'אסימון איפוס חסר או לא תקין.', rpNoToken: 'לא ניתן להמשיך ללא אסימון תקף.',
      rpOk: 'הסיסמה שלך אופסה בהצלחה.',
      rpFail: 'איפוס נכשל: ', rpNet: 'אירעה שגיאה בעת איפוס הסיסמה.',
      vsTitle: '✅ אימות האימייל הצליח', vsM1: 'כתובת האימייל שלך אומתה בהצלחה.', vsM2: 'כעת תוכל לחזור לאפליקציה כדי להמשיך.',
      vfTitle: '❌ אימות האימייל נכשל', vfMsg: 'אימות האימייל נכשל.', vfUnk: 'אירעה שגיאה לא ידועה.',
      vfMiss: 'אסימון האימות חסר.', vfInv: 'אסימון האימות לא תקין או שפג תוקפו.', vfAlready: 'כתובת אימייל זו כבר אומתה.', vfErr: 'שגיאה: '
    },
    fa: {
      daTitle: 'حذف حساب کاربری', daDesc: 'برای حذف دائمی حساب LidyTalk و داده‌های خود، ایمیل و رمز عبور را وارد کنید.',
      daEmail: 'ایمیل', daPass: 'رمز عبور', daBtn: 'حذف حساب', daBusy: 'در حال حذف...', daOk: 'حساب با موفقیت حذف شد.',
      daErr: 'خطا: ', daNet: 'خطایی رخ داد. لطفاً بعداً دوباره تلاش کنید.',
      rpTitle: 'بازنشانی رمز عبور', rpLabel: 'رمز عبور جدید', rpBtn: 'تغییر رمز عبور', rpBusy: 'در حال پردازش...',
      rpMissing: 'توکن بازنشانی نامعتبر یا موجود نیست.', rpNoToken: 'ادامه بدون توکن معتبر امکان‌پذیر نیست.',
      rpOk: 'رمز عبور شما با موفقیت بازنشانی شد.',
      rpFail: 'بازنشانی ناموفق: ', rpNet: 'هنگام بازنشانی رمز عبور خطایی رخ داد.',
      vsTitle: '✅ ایمیل با موفقیت تأیید شد', vsM1: 'نشانی ایمیل شما با موفقیت تأیید شد.', vsM2: 'اکنون می‌توانید به برنامه برگردید.',
      vfTitle: '❌ تأیید ایمیل ناموفق بود', vfMsg: 'تأیید ایمیل انجام نشد.', vfUnk: 'خطای ناشناخته‌ای رخ داد.',
      vfMiss: 'توکن تأیید موجود نیست.', vfInv: 'توکن تأیید نامعتبر یا منقضی شده است.', vfAlready: 'این ایمیل قبلاً تأیید شده است.', vfErr: 'خطا: '
    },
    ur: {
      daTitle: 'اپنا اکاؤنٹ حذف کریں', daDesc: 'اپنا LidyTalk اکاؤنٹ اور ڈیٹا مستقل طور پر حذف کرنے کے لیے ای میل اور پاس ورڈ درج کریں۔',
      daEmail: 'ای میل', daPass: 'پاس ورڈ', daBtn: 'اکاؤنٹ حذف کریں', daBusy: 'حذف ہو رہا ہے...', daOk: 'اکاؤنٹ کامیابی سے حذف ہو گیا۔',
      daErr: 'خرابی: ', daNet: 'خرابی پیش آئی۔ براہ کرم بعد میں کوشش کریں۔',
      rpTitle: 'پاس ورڈ ری سیٹ کریں', rpLabel: 'نیا پاس ورڈ', rpBtn: 'پاس ورڈ تبدیل کریں', rpBusy: 'جاری ہے...',
      rpMissing: 'ری سیٹ ٹوکن غلط یا غائب ہے۔', rpNoToken: 'درست ٹوکن کے بغیر آگے نہیں بڑھ سکتے۔',
      rpOk: 'آپ کا پاس ورڈ کامیابی سے تبدیل ہو گیا ہے۔',
      rpFail: 'ری سیٹ ناکام: ', rpNet: 'پاس ورڈ ری سیٹ کرتے وقت خرابی پیش آئی۔',
      vsTitle: '✅ ای میل کی تصدیق کامیاب', vsM1: 'آپ کا ای میل کامیابی سے تصدیق ہو گیا ہے۔', vsM2: 'اب آپ ایپ پر واپس جا سکتے ہیں۔',
      vfTitle: '❌ ای میل کی تصدیق ناکام', vfMsg: 'ای میل کی تصدیق ناکام ہو گئی۔', vfUnk: 'نامعلوم خرابی پیش آئی۔',
      vfMiss: 'تصدیقی ٹوکن غائب ہے۔', vfInv: 'تصدیقی ٹوکن غلط یا زائد المیعاد ہے۔', vfAlready: 'یہ ای میل پہلے ہی تصدیق شدہ ہے۔', vfErr: 'خرابی: '
    },
    bn: {
      daTitle: 'অ্যাকাউন্ট মুছে ফেলুন', daDesc: 'আপনার LidyTalk অ্যাকাউন্ট এবং ডেটা স্থায়ীভাবে মুছতে ইমেইল ও পাসওয়ার্ড লিখুন।',
      daEmail: 'ইমেইল', daPass: 'পাসওয়ার্ড', daBtn: 'অ্যাকাউন্ট মুছুন', daBusy: 'মুছে ফেলা হচ্ছে...', daOk: 'অ্যাকাউন্ট সফলভাবে মুছে ফেলা হয়েছে।',
      daErr: 'ত্রুটি: ', daNet: 'একটি ত্রুটি ঘটেছে। পরে আবার চেষ্টা করুন।',
      rpTitle: 'পাসওয়ার্ড রিসেট করুন', rpLabel: 'নতুন পাসওয়ার্ড', rpBtn: 'পাসওয়ার্ড পরিবর্তন করুন', rpBusy: 'প্রক্রিয়াধীন...',
      rpMissing: 'রিসেট টোকেন অবৈধ বা অনুপস্থিত।', rpNoToken: 'বৈধ টোকেন ছাড়া এগিয়ে যাওয়া যাবে না।',
      rpOk: 'আপনার পাসওয়ার্ড সফলভাবে রিসেট হয়েছে।',
      rpFail: 'রিসেট ব্যর্থ: ', rpNet: 'পাসওয়ার্ড রিসেট করার সময় ত্রুটি হয়েছে।',
      vsTitle: '✅ ইমেইল যাচাই সফল', vsM1: 'আপনার ইমেইল ঠিকানা সফলভাবে যাচাই হয়েছে।', vsM2: 'এখন আপনি অ্যাপে ফিরে যেতে পারেন।',
      vfTitle: '❌ ইমেইল যাচাই ব্যর্থ', vfMsg: 'ইমেইল যাচাই ব্যর্থ হয়েছে।', vfUnk: 'অজানা ত্রুটি ঘটেছে।',
      vfMiss: 'যাচাইকরণ টোকেন নেই।', vfInv: 'টোকেন অবৈধ বা মেয়াদোত্তীর্ণ।', vfAlready: 'এই ইমেইল আগেই যাচাই করা হয়েছে।', vfErr: 'ত্রুটি: '
    },
    ta: {
      daTitle: 'கணக்கை நீக்கவும்', daDesc: 'உங்கள் LidyTalk கணக்கு மற்றும் தரவை நிரந்தரமாக நீக்க மின்னஞ்சல் மற்றும் கடவுச்சொல்லை உள்ளிடவும்.',
      daEmail: 'மின்னஞ்சல்', daPass: 'கடவுச்சொல்', daBtn: 'கணக்கை நீக்கு', daBusy: 'நீக்கப்படுகிறது...', daOk: 'கணக்கு வெற்றிகரமாக நீக்கப்பட்டது.',
      daErr: 'பிழை: ', daNet: 'பிழை ஏற்பட்டது. பின்னர் மீண்டும் முயற்சிக்கவும்.',
      rpTitle: 'கடவுச்சொல்லை மீட்டமைக்கவும்', rpLabel: 'புதிய கடவுச்சொல்', rpBtn: 'கடவுச்சொல்லை மாற்று', rpBusy: 'செயலாக்கப்படுகிறது...',
      rpMissing: 'மீட்டமைப்பு டோக்கன் தவறானது அல்லது இல்லை.', rpNoToken: 'சரியான டோக்கன் இல்லாமல் தொடர முடியாது.',
      rpOk: 'உங்கள் கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது.',
      rpFail: 'மீட்டமைப்பு தோல்வி: ', rpNet: 'கடவுச்சொல்லை மாற்றும்போது பிழை ஏற்பட்டது.',
      vsTitle: '✅ மின்னஞ்சல் சரிபார்ப்பு வெற்றி', vsM1: 'உங்கள் மின்னஞ்சல் வெற்றிகரமாக சரிபார்க்கப்பட்டது.', vsM2: 'இப்போது செயலியில் திரும்பிச் செல்லலாம்.',
      vfTitle: '❌ மின்னஞ்சல் சரிபார்ப்பு தோல்வி', vfMsg: 'மின்னஞ்சல் சரிபார்ப்பு தோல்வியடைந்தது.', vfUnk: 'தெரியாத பிழை ஏற்பட்டது.',
      vfMiss: 'சரிபார்ப்பு டோக்கன் இல்லை.', vfInv: 'டோக்கன் தவறானது அல்லது காலாவதியானது.', vfAlready: 'இந்த மின்னஞ்சல் ஏற்கனவே சரிபார்க்கப்பட்டது.', vfErr: 'பிழை: '
    },
    hr: {
      daTitle: 'Izbriši račun', daDesc: 'Unesite e-poštu i lozinku za trajno brisanje vašeg LidyTalk računa i povezanih podataka.',
      daEmail: 'E-pošta', daPass: 'Lozinka', daBtn: 'Izbriši račun', daBusy: 'Brisanje...', daOk: 'Račun je uspješno izbrisan.',
      daErr: 'Greška: ', daNet: 'Došlo je do pogreške. Pokušajte ponovo kasnije.',
      rpTitle: 'Ponovno postavi lozinku', rpLabel: 'Nova lozinka', rpBtn: 'Promijeni lozinku', rpBusy: 'Obrada...',
      rpMissing: 'Nevažeći ili nedostajući token.', rpNoToken: 'Nije moguće nastaviti bez valjanog tokena.',
      rpOk: 'Vaša lozinka je uspješno promijenjena.',
      rpFail: 'Promjena nije uspjela: ', rpNet: 'Greška pri promjeni lozinke.',
      vsTitle: '✅ E-pošta uspješno potvrđena', vsM1: 'Vaša e-pošta je uspješno potvrđena.', vsM2: 'Sada se možete vratiti u aplikaciju.',
      vfTitle: '❌ Potvrda e-pošte nije uspjela', vfMsg: 'Potvrda e-pošte nije uspjela.', vfUnk: 'Nepoznata pogreška.',
      vfMiss: 'Nedostaje token za potvrdu.', vfInv: 'Token je nevažeći ili je istekao.', vfAlready: 'Ova e-pošta je već potvrđena.', vfErr: 'Greška: '
    },
    sk: {
      daTitle: 'Odstrániť účet', daDesc: 'Zadajte svoj e-mail a heslo na trvalé odstránenie účtu LidyTalk a súvisiacich údajov.',
      daEmail: 'E-mail', daPass: 'Heslo', daBtn: 'Odstrániť účet', daBusy: 'Odstraňuje sa...', daOk: 'Účet bol úspešne odstránený.',
      daErr: 'Chyba: ', daNet: 'Vyskytla sa chyba. Skúste to znova neskôr.',
      rpTitle: 'Obnoviť heslo', rpLabel: 'Nové heslo', rpBtn: 'Zmeniť heslo', rpBusy: 'Spracováva sa...',
      rpMissing: 'Neplatný alebo chýbajúci token na obnovenie.', rpNoToken: 'Bez platného tokenu nie je možné pokračovať.',
      rpOk: 'Vaše heslo bolo úspešne zmenené.',
      rpFail: 'Obnovenie zlyhalo: ', rpNet: 'Pri obnovovaní hesla nastala chyba.',
      vsTitle: '✅ E-mail overený', vsM1: 'Vaša e-mailová adresa bola úspešne overená.', vsM2: 'Teraz sa môžete vrátiť do aplikácie.',
      vfTitle: '❌ Overenie zlyhalo', vfMsg: 'Overenie e-mailu zlyhalo.', vfUnk: 'Vyskytla sa neznáma chyba.',
      vfMiss: 'Chýba overovací token.', vfInv: 'Token je neplatný alebo vypršal.', vfAlready: 'Tento e-mail je už overený.', vfErr: 'Chyba: '
    }
  };

  function getLang() {
    var qs = new URLSearchParams(window.location.search);
    var qLang = qs.get('lang');
    if (qLang) return normalizeLang(qLang);
    if (navigator.language) return normalizeLang(navigator.language);
    return 'en';
  }

  window.LidySupportI18n = {
    langs: LANGS,
    getStrings: function (lang) {
      return T[lang] || T.en;
    },
    mountSelector: function (containerEl, onChange) {
      var current = getLang();
      var select = document.createElement('select');
      select.id = 'support-lang-select';
      select.setAttribute('aria-label', 'Select language');
      select.style.cssText = 'padding:6px 12px;border-radius:999px;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;font-size:13px;font-weight:600;cursor:pointer;margin-bottom:14px;';
      for (var i = 0; i < LANGS.length; i++) {
        var opt = document.createElement('option');
        opt.value = LANGS[i][0];
        opt.textContent = LANGS[i][1];
        if (LANGS[i][0] === current) opt.selected = true;
        select.appendChild(opt);
      }
      function apply(code, pushUrl) {
        var norm = normalizeLang(code);
        document.documentElement.lang = norm;
        document.documentElement.dir = RTL[norm] ? 'rtl' : 'ltr';
        if (pushUrl) {
          var u = new URL(window.location.href);
          u.searchParams.set('lang', norm);
          window.history.replaceState({}, '', u);
        }
        onChange(T[norm] || T.en, norm);
      }
      select.addEventListener('change', function () {
        apply(select.value, true);
      });
      if (containerEl) {
        containerEl.appendChild(select);
      }
      apply(current, false);
    }
  };
})();
