import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/screens/settings/change_password_dialog.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(
    locale: const Locale('ko'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(body: child),
  );

  testWidgets(
    'ChangePasswordDialog validates mismatch and submits on valid input',
    (tester) async {
      String? capturedCurrent;
      String? capturedNew;
      bool? poppedResult;

      await tester.pumpWidget(
        wrap(
          Builder(
            builder: (context) => ElevatedButton(
              onPressed: () async {
                poppedResult = await showDialog<bool>(
                  context: context,
                  builder: (_) => ChangePasswordDialog(
                    onSubmit: (current, next) async {
                      capturedCurrent = current;
                      capturedNew = next;
                      return null;
                    },
                  ),
                );
              },
              child: const Text('Open'),
            ),
          ),
        ),
      );

      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();

      final fields = find.byType(TextFormField);
      expect(fields, findsNWidgets(3));

      await tester.enterText(fields.at(0), 'oldpass123');
      await tester.enterText(fields.at(1), 'newpass123');
      await tester.enterText(fields.at(2), 'mismatch12');

      await tester.tap(find.widgetWithText(FilledButton, '비밀번호 변경'));
      await tester.pumpAndSettle();

      expect(find.text('새 비밀번호가 일치하지 않습니다.'), findsOneWidget);
      expect(capturedCurrent, isNull);

      await tester.enterText(fields.at(2), 'newpass123');
      await tester.tap(find.widgetWithText(FilledButton, '비밀번호 변경'));
      await tester.pumpAndSettle();

      expect(capturedCurrent, 'oldpass123');
      expect(capturedNew, 'newpass123');
      expect(poppedResult, isTrue);
    },
  );
}
