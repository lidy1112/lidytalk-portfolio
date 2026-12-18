import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/widgets/language_selector.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  for (final settingsTile in [false, true]) {
    testWidgets(
      '${settingsTile ? 'settings' : 'login'} language menu stays compact and persists a selection',
      (tester) async {
        SharedPreferences.setMockInitialValues({
          'locale': 'ko',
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
                  appBar: settingsTile
                      ? null
                      : AppBar(actions: const [LanguageSelector()]),
                  body: settingsTile
                      ? const LanguageSelector(asSettingsTile: true)
                      : null,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text('Español'), findsNothing);
        expect(find.text('Bahasa Indonesia'), findsNothing);
        await tester.tap(find.byIcon(Icons.language));
        await tester.pumpAndSettle();
        expect(find.text('ไทย'), findsOneWidget);
        expect(find.text('Português'), findsOneWidget);
        expect(find.text('Português (Brasil)'), findsOneWidget);
        expect(find.text('Bahasa Indonesia'), findsOneWidget);
        expect(find.text('태국어'), findsNothing);
        await tester.ensureVisible(find.text('Português'));
        await tester.tap(find.text('Português'));
        await tester.pumpAndSettle();
        expect(provider.locale, const Locale('pt'));
        expect(find.text('Português'), findsOneWidget);
        expect(find.text('Bahasa Indonesia'), findsNothing);
        final preferences = await SharedPreferences.getInstance();
        expect(preferences.getString('locale'), 'pt');
        expect(preferences.getBool('use_device_locale'), isFalse);
      },
    );
  }
}
