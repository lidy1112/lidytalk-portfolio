import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/utils/additional_language_labels.dart';
import 'package:lidytalk/utils/chat_action_labels.dart';
import 'package:lidytalk/utils/chat_labels.dart';
import 'package:lidytalk/utils/safety_labels.dart';
import 'package:lidytalk/utils/voice_message_labels.dart';
import 'package:lidytalk/widgets/language_selector.dart';
import 'package:lidytalk/widgets/swipe_to_leave_chat.dart';
import 'package:lidytalk/screens/chat/widgets/message_input_area.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

const languages = {
  'vi': ['Tiếng Việt', 'Đăng nhập'],
  'fr': ['Français', 'Se connecter'],
  'hi': ['हिन्दी', 'लॉग इन करें'],
  'ar': ['العربية', 'تسجيل الدخول'],
  'de': ['Deutsch', 'Anmelden'],
  'it': ['Italiano', 'Accedi'],
  'ru': ['Русский', 'Войти'],
  'tr': ['Türkçe', 'Giriş Yap'],
  'nl': ['Nederlands', 'Inloggen'],
  'pl': ['Polski', 'Zaloguj się'],
  'uk': ['Українська', 'Увійти'],
  'ms': ['Bahasa Melayu', 'Log Masuk'],
  'sv': ['Svenska', 'Logga in'],
  'da': ['Dansk', 'Log ind'],
  'no': ['Norsk', 'Logg inn'],
  'fi': ['Suomi', 'Kirjaudu sisään'],
  'cs': ['Čeština', 'Přihlásit se'],
  'ro': ['Română', 'Autentificare'],
  'hu': ['Magyar', 'Bejelentkezés'],
  'el': ['Ελληνικά', 'Σύνδεση'],
  'he': ['עברית', 'התחברות'],
  'fa': ['فارسی', 'ورود'],
  'ur': ['اردو', 'لاگ ان'],
  'bn': ['বাংলা', 'লগইন'],
  'ta': ['தமிழ்', 'உள்நுழைக'],
  'hr': ['Hrvatski', 'Prijavi se'],
  'sk': ['Slovenčina', 'Prihlásiť sa'],
};

void main() {
  test('all new catalogs cover every message and preserve placeholders', () {
    final base =
        jsonDecode(File('lib/l10n/app_en.arb').readAsStringSync()) as Map;
    final keys = base.keys
        .cast<String>()
        .where((k) => !k.startsWith('@'))
        .toSet();
    final placeholders = RegExp(r'\{\w+\}');
    for (final language in languages.keys) {
      final translated =
          jsonDecode(File('lib/l10n/app_$language.arb').readAsStringSync())
              as Map;
      expect(translated['@@locale'], language);
      expect(
        translated.keys.cast<String>().where((k) => !k.startsWith('@')).toSet(),
        keys,
      );
      for (final key in keys) {
        final value = translated[key] as String;
        expect(value.trim(), isNotEmpty, reason: '$language:$key');
        expect(
          placeholders.allMatches(value).map((m) => m[0]).toList()..sort(),
          placeholders.allMatches(base[key] as String).map((m) => m[0]).toList()
            ..sort(),
          reason: '$language:$key',
        );
      }
      final extra = AdditionalLanguageLabels.values[language]!;
      expect(
        extra.keys.toSet(),
        AdditionalLanguageLabels.values['vi']!.keys.toSet(),
      );
      expect(extra.values.every((v) => v.trim().isNotEmpty), isTrue);
    }
  });

  for (final language in languages.entries) {
    testWidgets(
      '${language.key} can be selected and restored with localized controls',
      (tester) async {
        SharedPreferences.setMockInitialValues({
          'locale': 'en',
          'use_device_locale': false,
        });
        final provider = LocaleProvider();
        addTearDown(provider.dispose);
        late BuildContext localizedContext;
        await tester.pumpWidget(
          ChangeNotifierProvider.value(
            value: provider,
            child: Consumer<LocaleProvider>(
              builder: (_, locale, _) => MaterialApp(
                locale: locale.locale,
                supportedLocales: AppLocalizations.supportedLocales,
                localizationsDelegates: AppLocalizations.localizationsDelegates,
                home: Scaffold(
                  body: Builder(
                    builder: (context) {
                      localizedContext = context;
                      return Column(
                        children: [
                          const LanguageSelector(asSettingsTile: true),
                          Text(AppLocalizations.of(context)!.loginButton),
                          Text(ChatLabels.message(context)),
                          Text(chatActionLabel(context, 'pin')),
                          Text(safetyLabel(context, 'report')),
                          Text(VoiceMessageLabels.preview(context)),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text(language.value[0]), findsNothing);
        await tester.tap(find.byIcon(Icons.language));
        await tester.pumpAndSettle();
        await tester.ensureVisible(find.text(language.value[0]));
        await tester.tap(find.text(language.value[0]));
        await tester.pumpAndSettle();
        expect(provider.locale, Locale(language.key));
        expect(find.text(language.value[0]), findsOneWidget);
        expect(find.text(language.value[1]), findsOneWidget);
        expect(
          VoiceMessageLabels.defaultLanguage(localizedContext),
          language.key,
        );
        expect(chatActionLabel(localizedContext, 'pin'), isNot('Pin'));
        expect(safetyLabel(localizedContext, 'report'), isNot('Report'));
        expect(
          Directionality.of(localizedContext),
          {'ar', 'he', 'fa', 'ur'}.contains(language.key)
              ? TextDirection.rtl
              : TextDirection.ltr,
        );
        expect(
          AppLocalizations.of(
            localizedContext,
          )!.emailVerificationSent('demo@example.com'),
          contains('demo@example.com'),
        );
        expect(
          AppLocalizations.of(localizedContext)!.addSelected(7),
          contains('7'),
        );
        final restored = LocaleProvider();
        await tester.pumpAndSettle();
        expect(restored.locale, Locale(language.key));
        restored.dispose();
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      '${language.key} recording controls fit a narrow screen with larger text',
      (tester) async {
        tester.view.physicalSize = const Size(320, 760);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final controller = TextEditingController();
        final focus = FocusNode();
        addTearDown(controller.dispose);
        addTearDown(focus.dispose);
        await tester.pumpWidget(
          MaterialApp(
            locale: Locale(language.key),
            supportedLocales: AppLocalizations.supportedLocales,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            builder: (context, child) => MediaQuery(
              data: MediaQuery.of(
                context,
              ).copyWith(textScaler: const TextScaler.linear(1.3)),
              child: child!,
            ),
            home: Scaffold(
              body: Align(
                alignment: Alignment.bottomCenter,
                child: MessageInputArea(
                  messageController: controller,
                  messageFocusNode: focus,
                  isSending: false,
                  isUploading: false,
                  isRecording: true,
                  recordingSeconds: 20,
                  recordingLevels: const [0.2, 0.8, 0.4],
                  onSendMessage: () {},
                  onPickFile: () {},
                  onStartRecording: () {},
                  onStopRecording: () {},
                  onSpeechLanguageChanged: (_) {},
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byType(DropdownButtonFormField<String>), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets(
    'Arabic swipe actions mirror to the left and require explicit confirmation',
    (tester) async {
      var leaves = 0;
      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: Scaffold(
            body: Column(
              children: [
                SwipeToLeaveChat(
                  label: 'مغادرة',
                  onLeave: () => leaves++,
                  child: const ListTile(title: Text('محادثة')),
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.drag(find.text('محادثة'), const Offset(180, 0));
      await tester.pumpAndSettle();
      expect(find.text('مغادرة'), findsOneWidget);
      expect(tester.getCenter(find.text('مغادرة')).dx, lessThan(100));
      expect(leaves, 0);
      await tester.tap(find.text('مغادرة'));
      expect(leaves, 1);
    },
  );
}
