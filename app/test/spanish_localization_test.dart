import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/utils/chat_action_labels.dart';
import 'package:lidytalk/utils/chat_labels.dart';
import 'package:lidytalk/utils/manual_localizations.dart';
import 'package:lidytalk/utils/safety_labels.dart';
import 'package:lidytalk/utils/voice_message_labels.dart';
import 'package:lidytalk/widgets/language_selector.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets(
    'Spanish can be selected, persisted and used by chat and speech controls',
    (tester) async {
      SharedPreferences.setMockInitialValues({
        'locale': 'en',
        'use_device_locale': false,
      });
      final provider = LocaleProvider();
      addTearDown(provider.dispose);
      await tester.pumpWidget(
        ChangeNotifierProvider.value(
          value: provider,
          child: Consumer<LocaleProvider>(
            builder: (_, locale, _) => MaterialApp(
              locale: locale.locale,
              supportedLocales: AppLocalizations.supportedLocales,
              localizationsDelegates: AppLocalizations.localizationsDelegates,
              home: Scaffold(
                appBar: AppBar(actions: const [LanguageSelector()]),
                body: Builder(
                  builder: (c) {
                    final l = AppLocalizations.of(c)!;
                    return ListView(
                      children: [
                        Text(l.loginButton),
                        Text(l.settingsTitle),
                        Text(chatActionLabel(c, 'pin')),
                        Text(chatActionLabel(c, 'mute')),
                        Text(chatActionLabel(c, 'export')),
                        Text(safetyLabel(c, 'report')),
                        Text(ChatLabels.message(c)),
                        Text(VoiceMessageLabels.preview(c)),
                        Text(VoiceMessageLabels.defaultLanguage(c)),
                        Text(
                          ManualLocalizations.getTranslation(
                            c,
                            'uploadingFile',
                            args: {'fileName': 'foto.jpg'},
                          ),
                        ),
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
      await tester.tap(find.byIcon(Icons.language));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Español'));
      await tester.pumpAndSettle();
      expect(provider.locale, const Locale('es'));
      for (final label in [
        'Iniciar sesión',
        'Ajustes',
        'Fijar',
        'Silenciar',
        'Exportar conversación',
        'Denunciar',
        'Mensaje',
        'Mensaje de voz',
        'es',
        'Subiendo foto.jpg…',
      ]) {
        expect(find.text(label), findsOneWidget);
      }
      expect((await SharedPreferences.getInstance()).getString('locale'), 'es');
      final restored = LocaleProvider();
      await tester.pumpAndSettle();
      expect(restored.locale, const Locale('es'));
      restored.dispose();
    },
  );
  test('Spanish interpolation preserves values and punctuation', () async {
    final l = await AppLocalizations.delegate.load(const Locale('es'));
    expect(
      l.emailVerificationSent('demo@example.com'),
      contains('demo@example.com'),
    );
    expect(l.addSelected(3), 'Añadir seleccionados (3)');
    expect(l.leaveButton, 'Salir');
  });
}
