import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/screens/main/friends_screen.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/widgets/invite_share_sheet.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  late Directory tempDir;

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    tempDir = await Directory.systemTemp.createTemp('invite-share-test-');
    Hive.init(tempDir.path);
    if (!Hive.isAdapterRegistered(1)) {
      Hive.registerAdapter(FriendAdapter());
    }
    await Hive.openBox<Friend>('friendsBox');
  });

  tearDownAll(() async {
    await Hive.close().timeout(
      const Duration(milliseconds: 300),
      onTimeout: () => <void>[],
    );
    if (tempDir.existsSync()) {
      tempDir.deleteSync(recursive: true);
    }
  });

  test('AppConfig.inviteUrl builds clean /invite links with optional handle and lang', () {
    expect(AppConfig.inviteUrl(), 'https://lidytalk.com/invite');
    expect(
      AppConfig.inviteUrl(userId: '@tester_01', lang: 'ko'),
      'https://lidytalk.com/invite?by=tester_01&lang=ko',
    );
    expect(
      AppConfig.inviteUrl(userId: 'lidy', lang: 'en'),
      'https://lidytalk.com/invite?by=lidy',
    );
    expect(
      AppConfig.inviteUrl(userId: 'lidy', lang: 'vi'),
      'https://lidytalk.com/invite?by=lidy&lang=vi',
    );
  });

  test('buildSmsInviteUri sanitizes recipient phone and encodes invite body', () {
    expect(sanitizeSmsPhone('+82 10-1234-5678'), '+821012345678');
    final uri = buildSmsInviteUri(
      'Invite: https://lidytalk.com/invite',
      phoneNumber: '010-1234-5678',
    );
    expect(uri.scheme, 'sms');
    expect(uri.path, '01012345678');
    expect(uri.toString(), contains('body=Invite%3A%20https%3A%2F%2Flidytalk.com%2Finvite'));
    final generic = buildSmsInviteUri('Hello world');
    expect(generic.scheme, 'sms');
    expect(generic.path, '');
  });

  testWidgets('InviteShareSheet copies personalized invite text and triggers add-friend callback', (
    tester,
  ) async {
    String? copiedText;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (call) async {
          if (call.method == 'Clipboard.setData') {
            copiedText = (call.arguments as Map)['text'] as String?;
          }
          return null;
        });
    addTearDown(() {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, null);
    });

    var addFriendTapped = false;
    var botTapped = false;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ko'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: Builder(
            builder: (context) => Center(
              child: InviteEmptyStateActions(
                userId: 'tester_01',
                onTryPracticeBot: () => botTapped = true,
                onAddFriend: () => addFriendTapped = true,
              ),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('AI 번역 대화 체험 (LidyBot)'));
    expect(botTapped, isTrue);

    await tester.tap(find.text('친구 추가'));
    expect(addFriendTapped, isTrue);

    await tester.tap(find.text('친구에게 리디톡 추천·초대'));
    await tester.pumpAndSettle();

    expect(
      find.text('https://lidytalk.com/invite?by=tester_01&lang=ko'),
      findsOneWidget,
    );

    await tester.tap(find.text('초대 문구·링크 복사'));
    await tester.pumpAndSettle();

    expect(
      copiedText,
      contains('https://lidytalk.com/invite?by=tester_01&lang=ko'),
    );
    expect(copiedText, contains('@tester_01'));
    expect(find.text(FeatureLabels.text(tester.element(find.byType(Scaffold)), 'inviteLinkCopied')), findsOneWidget);
  });

  testWidgets('FriendsListScreen opens SMS invite sheet when tapping an unregistered contact', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    await tester.runAsync(() => Hive.box<Friend>('friendsBox').clear());
    String? copiedText;
    Uri? launchedUri;
    var shouldLaunchSucceed = true;
    inviteUrlLauncherOverride = (uri) async {
      launchedUri = uri;
      return shouldLaunchSucceed;
    };
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (call) async {
          if (call.method == 'Clipboard.setData') {
            copiedText = (call.arguments as Map)['text'] as String?;
          }
          return null;
        });

    final dio = AuthService().dio;
    final originalInterceptors = dio.interceptors.toList();
    dio.interceptors
      ..clear()
      ..add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            if (options.path.contains('/friends')) {
              return handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: [
                    {
                      'id': 'f-unreg',
                      'name': 'Kim Minji',
                      'phones': ['010-1234-5678', '010-1234-5678', '+82 10-9999-0000'],
                      'linkedUserId': null,
                    },
                  ],
                ),
              );
            }
            return handler.resolve(
              Response(requestOptions: options, statusCode: 200, data: const []),
            );
          },
        ),
      );
    addTearDown(() {
      inviteUrlLauncherOverride = null;
      dio.interceptors
        ..clear()
        ..addAll(originalInterceptors);
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, null);
    });

    await tester.pumpWidget(
      MultiProvider(
        providers: [ChangeNotifierProvider(create: (_) => AuthProvider())],
        child: MaterialApp(
          locale: const Locale('ko'),
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: const FriendsListScreen(),
        ),
      ),
    );
    await tester.pump();
    for (var i = 0; i < 20; i++) {
      await tester.runAsync(
        () async => Future<void>.delayed(const Duration(milliseconds: 20)),
      );
      await tester.pump(const Duration(milliseconds: 20));
      if (find.text('Kim Minji').evaluate().isNotEmpty) break;
    }

    expect(find.text('Kim Minji'), findsOneWidget);
    expect(find.byIcon(Icons.sms_outlined), findsOneWidget);

    await tester.tap(find.text('Kim Minji'));
    await tester.pumpAndSettle();

    expect(find.text('친구에게 리디톡 추천·초대'), findsOneWidget);
    expect(find.text('010-1234-5678'), findsOneWidget);
    expect(find.text('+82 10-9999-0000'), findsOneWidget);
    expect(find.text('문자로 초대하기'), findsNWidgets(2));

    await tester.tap(find.text('010-1234-5678'));
    await tester.pumpAndSettle();
    expect(launchedUri?.scheme, 'sms');
    expect(launchedUri?.path, '01012345678');
    expect(
      launchedUri?.queryParameters['body'] ?? '',
      contains('https://lidytalk.com/invite?lang=ko'),
    );

    // Fallback copies invite text if external SMS launch is unavailable.
    await tester.tap(find.byIcon(Icons.sms_outlined).first);
    await tester.pumpAndSettle();
    shouldLaunchSucceed = false;
    await tester.tap(find.text('+82 10-9999-0000'));
    await tester.pumpAndSettle();
    expect(copiedText, contains('https://lidytalk.com/invite?lang=ko'));
  });

  test('sortFriendsForDisplay places favorites first, then registered users above unregistered contacts', () {
    final friends = [
      Friend(
        id: 'u-a',
        nickname: 'Aaron Unregistered',
        phones: ['010-1111-2222'],
        linkedUserId: null,
      ),
      Friend(
        id: 'r-z',
        nickname: 'Zoe Raw',
        linkedUserNickname: 'Zoe Registered',
        phones: ['010-3333-4444'],
        linkedUserId: 'user-zoe',
      ),
      Friend(
        id: 'u-fav',
        nickname: 'Amber Fav Unreg',
        phones: ['010-7777-8888'],
        linkedUserId: null,
        isFavorite: true,
      ),
      Friend(
        id: 'r-b',
        nickname: 'Ben Registered',
        phones: ['010-5555-6666'],
        linkedUserId: 'user-ben',
      ),
      Friend(
        id: 'r-fav',
        nickname: 'Chris Fav Reg',
        phones: ['010-9999-0000'],
        linkedUserId: 'user-chris',
        isFavorite: true,
      ),
    ];

    sortFriendsForDisplay(friends);

    expect(
      friends.map((f) => f.id).toList(),
      ['r-fav', 'u-fav', 'r-b', 'r-z', 'u-a'],
    );
  });
}
