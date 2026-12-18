import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/screens/auth/login_screen.dart';
import 'package:lidytalk/screens/auth/signup_screen.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late List<Interceptor> savedInterceptors;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    final dio = AuthService().dio;
    savedInterceptors = List<Interceptor>.of(dio.interceptors);
  });

  tearDown(() {
    final dio = AuthService().dio;
    dio.interceptors
      ..clear()
      ..addAll(savedInterceptors);
  });

  test(
    'AuthService captures MAILBOX_FULL error code and async bounce status',
    () async {
      final service = AuthService();
      service.dio.interceptors.clear();
      service.dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            if (options.path == '/auth/verification-status') {
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {
                    'isVerified': false,
                    'bounced': true,
                    'bounceCode': 'MAILBOX_FULL',
                  },
                ),
              );
              return;
            }
            handler.reject(
              DioException(
                requestOptions: options,
                response: Response(
                  requestOptions: options,
                  statusCode: 422,
                  data: {
                    'code': 'MAILBOX_FULL',
                    'message': 'Recipient mailbox is full.',
                  },
                ),
                type: DioExceptionType.badResponse,
              ),
            );
          },
        ),
      );

      expect(
        await service.requestEmailVerification('reviewer@apple.com'),
        isFalse,
      );
      expect(service.lastAuthErrorCode, 'MAILBOX_FULL');
      expect(service.lastAuthStatusCode, 422);

      expect(
        await service.requestPasswordReset('reviewer@apple.com'),
        isFalse,
      );
      expect(service.lastAuthErrorCode, 'MAILBOX_FULL');

      expect(
        await service.checkEmailVerificationStatus('reviewer@apple.com'),
        isFalse,
      );
      expect(service.lastEmailBounceCode, 'MAILBOX_FULL');
    },
  );

  testWidgets(
    'SignupScreen shows Korean mailbox-full dialog on 422 bounce and delayed hint on check step',
    (tester) async {
      var rejectWithMailboxFull = true;
      final dio = AuthService().dio;
      dio.interceptors.clear();
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            if (options.path == '/auth/request-verification') {
              if (rejectWithMailboxFull) {
                handler.reject(
                  DioException(
                    requestOptions: options,
                    response: Response(
                      requestOptions: options,
                      statusCode: 422,
                      data: {'code': 'MAILBOX_FULL'},
                    ),
                    type: DioExceptionType.badResponse,
                  ),
                );
                return;
              }
              handler.resolve(
                Response(requestOptions: options, statusCode: 204),
              );
              return;
            }
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {'isVerified': false},
              ),
            );
          },
        ),
      );

      await tester.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => AuthProvider()),
            ChangeNotifierProvider(create: (_) => LocaleProvider()),
          ],
          child: const MaterialApp(
            locale: Locale('ko'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: SignupScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byType(TextFormField).first,
        'reviewer@apple.com',
      );
      await tester.tap(find.byType(ElevatedButton).first);
      await tester.pumpAndSettle();

      const expectedMsg =
          '인증 메일을 발송할 수 없습니다. 메일함 용량을 확인하거나 다른 이메일 주소를 사용해 주세요.';
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text(expectedMsg), findsWidgets);

      // Dismiss dialog and retry with succeeding server response
      await tester.tap(find.text('확인'));
      await tester.pumpAndSettle();

      rejectWithMailboxFull = false;
      await tester.tap(find.byType(ElevatedButton).first);
      await tester.pumpAndSettle();

      // Now on email verification check step: delayed guidance & change-email button visible
      expect(find.text('다른 이메일 사용'), findsOneWidget);
      expect(
        find.text(
          '메일이 도착하지 않나요? 스팸함과 메일함 용량 초과 여부를 확인하거나 다른 이메일 주소를 사용해 주세요.',
        ),
        findsOneWidget,
      );

      // Advance 15s to verify delayed delivery snackbar fires cleanly
      await tester.pump(const Duration(seconds: 15));
      await tester.pump();
      expect(find.byType(SnackBar), findsOneWidget);
    },
  );

  testWidgets(
    'SignupScreen background polling detects async SES bounce within 5s without button tap',
    (tester) async {
      var bouncedYet = false;
      final dio = AuthService().dio;
      dio.interceptors.clear();
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            if (options.path == '/auth/request-verification') {
              handler.resolve(
                Response(requestOptions: options, statusCode: 204),
              );
              return;
            }
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: bouncedYet
                    ? {
                        'isVerified': false,
                        'bounced': true,
                        'bounceCode': 'MAILBOX_FULL',
                      }
                    : {'isVerified': false},
              ),
            );
          },
        ),
      );

      await tester.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => AuthProvider()),
            ChangeNotifierProvider(create: (_) => LocaleProvider()),
          ],
          child: const MaterialApp(
            locale: Locale('ko'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: SignupScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byType(TextFormField).first,
        'reviewer@apple.com',
      );
      await tester.tap(find.byType(ElevatedButton).first);
      await tester.pumpAndSettle();

      bouncedYet = true;
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();

      expect(find.byType(AlertDialog), findsOneWidget);
      expect(
        find.text(
          '인증 메일을 발송할 수 없습니다. 메일함 용량을 확인하거나 다른 이메일 주소를 사용해 주세요.',
        ),
        findsWidgets,
      );
    },
  );

  testWidgets(
    'LoginScreen shows mailbox-full dialog when password reset email bounces',
    (tester) async {
      final dio = AuthService().dio;
      dio.interceptors.clear();
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            handler.reject(
              DioException(
                requestOptions: options,
                response: Response(
                  requestOptions: options,
                  statusCode: 422,
                  data: {'code': 'MAILBOX_FULL'},
                ),
                type: DioExceptionType.badResponse,
              ),
            );
          },
        ),
      );

      await tester.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => AuthProvider()),
            ChangeNotifierProvider(create: (_) => LocaleProvider()),
          ],
          child: const MaterialApp(
            locale: Locale('ko'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: LoginScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byType(TextFormField).first,
        'reviewer@apple.com',
      );
      final forgotFinder = find.byType(TextButton).first;
      await tester.ensureVisible(forgotFinder);
      await tester.pumpAndSettle();
      await tester.tap(forgotFinder);
      await tester.pumpAndSettle();

      expect(find.byType(AlertDialog), findsOneWidget);
      expect(
        find.text(
          '인증 메일을 발송할 수 없습니다. 메일함 용량을 확인하거나 다른 이메일 주소를 사용해 주세요.',
        ),
        findsOneWidget,
      );
    },
  );
}
