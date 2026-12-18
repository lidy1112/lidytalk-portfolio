import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/screens/auth/login_screen.dart';
import 'package:lidytalk/screens/auth/social_account_buttons.dart';
import 'package:lidytalk/screens/chat/widgets/message_input_area.dart';
import 'package:lidytalk/screens/chat/widgets/message_list_view.dart';
import 'package:lidytalk/screens/main/friends_screen.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/widgets/brand_mark.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:lidytalk/widgets/flat_search_bar.dart';

class _LinkedAuthProvider extends AuthProvider {
  _LinkedAuthProvider(this._profile);
  UserProfile? _profile;

  @override
  UserProfile? get userProfile => _profile;

  void setLinked({bool google = false, bool apple = false}) {
    _profile = UserProfile(
      id: 'u1',
      email: 'u1@example.com',
      nickname: 'User1',
      googleLinked: google,
      appleLinked: apple,
    );
    notifyListeners();
  }
}

void main() {
  test('AppTheme uses icon brand blue seed in light and dark modes', () {
    final light = AppTheme.build(Brightness.light);
    final dark = AppTheme.build(Brightness.dark);

    expect(AppTheme.brandSeed, const Color(0xFF3E80EE));
    expect(light.colorScheme.brightness, Brightness.light);
    expect(dark.colorScheme.brightness, Brightness.dark);
    expect(light.appBarTheme.elevation, 0);
    expect(dark.appBarTheme.elevation, 0);
    expect(
      light.bottomNavigationBarTheme.selectedItemColor,
      light.colorScheme.primary,
    );
    expect(
      dark.bottomNavigationBarTheme.selectedItemColor,
      dark.colorScheme.primary,
    );
    expect(light.listTileTheme.visualDensity, const VisualDensity(vertical: -3));
    expect(light.listTileTheme.minVerticalPadding, 3);
    expect(light.listTileTheme.dense, isNot(isTrue));
    expect(
      light.cardTheme.shape,
      const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(AppTheme.radiusMd)),
      ),
    );
    expect(
      light.dialogTheme.shape,
      const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(AppTheme.radiusLg)),
      ),
    );
  });

  testWidgets('FlatAvatar uses subtle rounded corners', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: FlatAvatar(radius: 20, child: Icon(Icons.person))),
      ),
    );
    final container = tester.widget<Container>(find.descendant(
      of: find.byType(FlatAvatar),
      matching: find.byType(Container),
    ));
    final decoration = container.decoration as BoxDecoration;
    expect(decoration.borderRadius, BorderRadius.circular(8));
  });

  testWidgets('FriendsListScreen omits duplicate AppBar and uses FlatSearchBar', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final dio = AuthService().dio;
    final originalInterceptors = dio.interceptors.toList();
    dio.interceptors
      ..clear()
      ..add(
        InterceptorsWrapper(
          onRequest: (options, handler) => handler.resolve(
            Response(requestOptions: options, statusCode: 200, data: const []),
          ),
        ),
      );
    addTearDown(() {
      dio.interceptors
        ..clear()
        ..addAll(originalInterceptors);
    });

    await tester.pumpWidget(
      MultiProvider(
        providers: [ChangeNotifierProvider(create: (_) => AuthProvider())],
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: const FriendsListScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(AppBar), findsNothing);
    expect(find.byType(FlatSearchBar), findsOneWidget);
  });

  testWidgets('MessageListView inserts date dividers between days and formats HH:mm', (
    tester,
  ) async {
    final m1 = ChatMessage(
      id: 'm1',
      chatroomId: 'r1',
      senderId: 'me',
      content: 'Yesterday',
      timestamp: DateTime(2026, 12, 5, 9, 15),
    );
    final m2 = ChatMessage(
      id: 'm2',
      chatroomId: 'r1',
      senderId: 'me',
      content: 'Today morning',
      timestamp: DateTime(2026, 12, 6, 8, 5),
    );
    final m3 = ChatMessage(
      id: 'm3',
      chatroomId: 'r1',
      senderId: 'me',
      content: 'Today afternoon',
      timestamp: DateTime(2026, 12, 6, 14, 30),
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: MessageListView(
            messages: [m1, m2, m3],
            participantsMap: {
              'me': UserProfile(id: 'me', email: 'me@x.com', nickname: 'Me'),
            },
            scrollController: ScrollController(),
            currentUserId: 'me',
            isLoading: false,
            onPlayAudio: (_) {},
            onPauseAudio: () {},
            onResumeAudio: () {},
            onDownloadFile: (_, _) {},
            playingMessageId: null,
            playerState: null,
            translations: const {},
            translatingIds: const {},
            onTranslatePressed: (_) {},
          ),
        ),
      ),
    );

    expect(find.text('2026.12.05'), findsOneWidget);
    expect(find.text('2026.12.06'), findsOneWidget);
    expect(find.text('09:15'), findsOneWidget);
    expect(find.text('08:05'), findsOneWidget);
    expect(find.text('14:30'), findsOneWidget);
  });

  testWidgets('MessageInputArea exposes direct 1-tap attach and emoji buttons', (
    tester,
  ) async {
    final controller = TextEditingController();
    final focus = FocusNode();
    addTearDown(controller.dispose);
    addTearDown(focus.dispose);
    var picked = 0;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: MessageInputArea(
            messageController: controller,
            messageFocusNode: focus,
            isSending: false,
            isUploading: false,
            isRecording: false,
            onSendMessage: () {},
            onPickFile: () => picked++,
            onStartRecording: () {},
            onStopRecording: () {},
          ),
        ),
      ),
    );

    expect(find.byType(PopupMenuButton<bool>), findsNothing);
    await tester.tap(find.byIcon(Icons.add_circle_outline));
    await tester.pump();
    expect(picked, 1);

    await tester.tap(find.byIcon(Icons.emoji_emotions_outlined));
    await tester.pump();
    expect(find.byIcon(Icons.keyboard), findsOneWidget);
  });

  testWidgets('LoginScreen shows BrandMark and full-width primary FilledButton', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(
      MultiProvider(
        providers: [
          ChangeNotifierProvider(create: (_) => AuthProvider()),
          ChangeNotifierProvider(create: (_) => LocaleProvider()),
        ],
        child: MaterialApp(
          theme: AppTheme.build(Brightness.light),
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: const LoginScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(BrandMark), findsOneWidget);
    expect(find.text('LidyTalk'), findsOneWidget);
    expect(find.byType(FilledButton), findsOneWidget);
  });

  testWidgets('SocialAccountButtons shows linked state for Google and Apple accounts', (
    tester,
  ) async {
    final parsed = UserProfile.fromJson({
      'id': 'u1',
      'email': 'u1@example.com',
      'nickname': 'User1',
      'googleLinked': true,
    });
    expect(parsed.isGoogleLinked, isTrue);
    expect(parsed.isAppleLinked, isFalse);

    final auth = _LinkedAuthProvider(
      UserProfile(id: 'u1', email: 'u1@example.com', nickname: 'User1'),
    );
    addTearDown(auth.dispose);

    await tester.pumpWidget(
      ChangeNotifierProvider<AuthProvider>.value(
        value: auth,
        child: MaterialApp(
          theme: AppTheme.build(Brightness.light),
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: const Scaffold(body: SocialAccountButtons(linkAccount: true)),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Link Google account'), findsOneWidget);
    expect(find.text('Link Apple account'), findsOneWidget);
    expect(find.byIcon(Icons.check_circle), findsNothing);

    auth.setLinked(google: true);
    await tester.pump();

    expect(find.text('Google account linked'), findsOneWidget);
    expect(find.text('Link Apple account'), findsOneWidget);
    expect(find.byIcon(Icons.check_circle), findsOneWidget);
    final buttons = tester
        .widgetList<OutlinedButton>(find.byType(OutlinedButton))
        .toList();
    expect(buttons[0].onPressed, isNull);
    expect(buttons[1].onPressed, isNotNull);

    auth.setLinked(google: true, apple: true);
    await tester.pump();

    expect(find.text('Google account linked'), findsOneWidget);
    expect(find.text('Apple account linked'), findsOneWidget);
    expect(find.byIcon(Icons.check_circle), findsNWidgets(2));
  });
}
