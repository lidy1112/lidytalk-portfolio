import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/utils/push_notification_labels.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('PushNotificationLabels provides localized labels for all 37 supported locales', () {
    for (final locale in AppLocalizations.supportedLocales) {
      final tag = LocaleProvider.encodeLocale(locale);
      final labels = PushNotificationLabels.forLocaleTag(tag);
      expect(labels.someone, isNotEmpty, reason: 'someone empty for $tag');
      expect(labels.accept, isNotEmpty, reason: 'accept empty for $tag');
      expect(labels.decline, isNotEmpty, reason: 'decline empty for $tag');
      expect(labels.voiceCall, isNotEmpty, reason: 'voiceCall empty for $tag');
      expect(labels.videoCall, isNotEmpty, reason: 'videoCall empty for $tag');
      expect(labels.viewAction, isNotEmpty, reason: 'viewAction empty for $tag');
      expect(labels.formatVoiceCallBody('Alice'), contains('Alice'));
      expect(labels.formatVideoCallBody('Bob'), contains('Bob'));
    }

    expect(PushNotificationLabels.forLocaleTag('pt-BR').accept, 'Aceitar');
    expect(PushNotificationLabels.forLocaleTag('ko_KR').accept, '수락');
    expect(PushNotificationLabels.forLocaleTag('unknown').accept, 'Accept');
  });

  test('LocaleProvider.resolveSavedLocaleTag returns saved custom locale', () async {
    SharedPreferences.setMockInitialValues(<String, Object>{
      'use_device_locale': false,
      'locale': 'ja',
    });
    expect(await LocaleProvider.resolveSavedLocaleTag(), 'ja');

    SharedPreferences.setMockInitialValues(<String, Object>{
      'use_device_locale': false,
      'locale': 'pt-BR',
    });
    expect(await LocaleProvider.resolveSavedLocaleTag(), 'pt_BR');
  });
}
