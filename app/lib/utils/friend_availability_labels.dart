import 'additional_language_labels.dart';
import 'package:flutter/widgets.dart';

abstract final class FriendAvailabilityLabels {
  static String unavailable(BuildContext context) =>
      AdditionalLanguageLabels.lookup(
        Localizations.localeOf(context).languageCode,
        'friend_unavailable',
      ) ??
      switch (Localizations.localeOf(context).languageCode) {
        "vi" => "Người dùng chưa đăng ký hoặc đã xóa tài khoản.",
        "fr" => "Cet utilisateur n’est pas inscrit ou a supprimé son compte.",
        "hi" => "इस उपयोगकर्ता ने पंजीकरण नहीं किया है या खाता मिटा दिया है।",
        "ar" => "هذا المستخدم غير مسجل أو حذف حسابه.",
        "de" =>
          "Dieser Benutzer ist nicht registriert oder hat sein Konto gelöscht.",
        'es' => 'Este usuario no está registrado o ha eliminado su cuenta.',
        'ko' => '미가입 또는 탈퇴한 사용자입니다.',
        'ja' => '未登録または退会したユーザーです。',
        'zh' => '该用户尚未注册或已注销账号。',
        'id' => 'Pengguna belum terdaftar atau telah menghapus akun.',
        'pt' => 'O usuário não está cadastrado ou excluiu a conta.',
        'th' => 'ผู้ใช้ยังไม่ได้ลงทะเบียนหรือลบบัญชีแล้ว',
        'fil' => 'Hindi nakarehistro o nag-delete ng account ang user.',
        _ => 'This user is not registered or has deleted their account.',
      };
}
