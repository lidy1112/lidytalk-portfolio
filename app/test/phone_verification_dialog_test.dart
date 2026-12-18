import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl_phone_field/intl_phone_field.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/screens/settings/phone_verification_dialog.dart';
import 'package:lidytalk/utils/phone_number_format.dart';

void main() {
  test('toFirebaseE164Phone strips trunk zero and non-digits cleanly', () {
    expect(
      toFirebaseE164Phone(countryCode: '+82', nationalNumber: '010-1234-5678'),
      '+821012345678',
    );
    expect(
      toFirebaseE164Phone(countryCode: '+1', nationalNumber: '(415) 555-0199'),
      '+14155550199',
    );
    expect(
      toFirebaseE164Phone(countryCode: '+82', nationalNumber: ''),
      '',
    );
  });

  testWidgets('PhoneVerificationDialog verifies SMS code and pops true', (
    tester,
  ) async {
    String? requestedPhone;
    String? submittedToken;

    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ko'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Builder(
          builder: (context) => Scaffold(
            body: Center(
              child: ElevatedButton(
                onPressed: () {
                  showDialog<bool>(
                    context: context,
                    builder: (_) => PhoneVerificationDialog(
                      initialCountryCode: 'KR',
                      onRequestCode: ({
                        required e164PhoneNumber,
                        required onCodeSent,
                        required onAutoVerified,
                        required onError,
                      }) async {
                        requestedPhone = e164PhoneNumber;
                        onCodeSent('verif-123');
                      },
                      onExchangeCredential: ({
                        credential,
                        verificationId,
                        smsCode,
                      }) async {
                        expect(verificationId, 'verif-123');
                        expect(smsCode, '654321');
                        return 'firebase-phone-jwt';
                      },
                      onSubmitIdToken: (idToken) async {
                        submittedToken = idToken;
                        return null;
                      },
                    ),
                  );
                },
                child: const Text('Open'),
              ),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(IntlPhoneField), '01012345678');
    await tester.pump();
    await tester.tap(find.byKey(const ValueKey('settings-send-phone-code-btn')));
    await tester.pumpAndSettle();

    expect(requestedPhone, '+821012345678');
    expect(
      find.byKey(const ValueKey('settings-phone-sms-code-field')),
      findsOneWidget,
    );

    await tester.enterText(
      find.byKey(const ValueKey('settings-phone-sms-code-field')),
      '654321',
    );
    await tester.tap(find.byKey(const ValueKey('settings-verify-phone-btn')));
    await tester.pumpAndSettle();

    expect(submittedToken, 'firebase-phone-jwt');
    expect(find.byType(PhoneVerificationDialog), findsNothing);
  });

  testWidgets('PhoneVerificationDialog shows conflict error if phone is taken', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ko'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: PhoneVerificationDialog(
            onRequestCode: ({
              required e164PhoneNumber,
              required onCodeSent,
              required onAutoVerified,
              required onError,
            }) async => onCodeSent('verif-123'),
            onExchangeCredential: ({
              credential,
              verificationId,
              smsCode,
            }) async => 'firebase-phone-jwt',
            onSubmitIdToken: (_) async => 'PHONE_ALREADY_REGISTERED',
          ),
        ),
      ),
    );

    await tester.enterText(find.byType(IntlPhoneField), '01012345678');
    await tester.pump();
    await tester.tap(find.byKey(const ValueKey('settings-send-phone-code-btn')));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const ValueKey('settings-phone-sms-code-field')),
      '654321',
    );
    await tester.tap(find.byKey(const ValueKey('settings-verify-phone-btn')));
    await tester.pumpAndSettle();

    expect(find.text('이미 다른 계정에 등록된 전화번호입니다.'), findsOneWidget);
  });
}
