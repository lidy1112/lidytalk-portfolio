// Offline store artwork: real release widgets with fictional, non-production data.
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/providers/locale_provider.dart';
import 'package:lidytalk/providers/theme_provider.dart';
import 'package:lidytalk/screens/settings/settings_screen.dart';
import 'package:lidytalk/screens/chat/widgets/message_list_view.dart';
import 'package:lidytalk/screens/chat/widgets/message_input_area.dart';
import 'package:lidytalk/theme/app_theme.dart';

void main() {
  testWidgets('capture localized current UI for store listings', (t) async {
    final font = FontLoader('StoreFont')
      ..addFont(
        Future.value(
          ByteData.sublistView(
            File(
              '/System/Library/Fonts/AppleSDGothicNeo.ttc',
            ).readAsBytesSync(),
          ),
        ),
      );
    await font.load();
    final icons = FontLoader('MaterialIcons')
      ..addFont(
        Future.value(
          ByteData.sublistView(
            File(
              '/Users/idaeu/flutter/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
            ).readAsBytesSync(),
          ),
        ),
      );
    await icons.load();
    final unicode = FontLoader('StoreUnicode')
      ..addFont(
        Future.value(
          ByteData.sublistView(
            File(
              '/System/Library/Fonts/Supplemental/Arial Unicode.ttf',
            ).readAsBytesSync(),
          ),
        ),
      );
    await unicode.load();
    final logo = MemoryImage(File('assets/icon/icon.png').readAsBytesSync());
    final out = Directory(
      '/Users/idaeu/Documents/ChatGPT/LIDYTALK/store-assets-1.2.24',
    );
    out.createSync(recursive: true);
    SharedPreferences.setMockInitialValues({
      'locale': 'en',
      'use_device_locale': false,
    });
    final localeProvider = LocaleProvider();
    final themeProvider = ThemeProvider();
    final auth = AuthProvider();
    final ctrl = TextEditingController();
    final focus = FocusNode();
    final scroll = ScrollController();
    final friend = UserProfile(
      id: 'sample-friend',
      email: 'sample@example.invalid',
      nickname: 'Lina',
    );
    final me = UserProfile(
      id: 'sample-me',
      email: 'me@example.invalid',
      nickname: 'Alex',
    );
    final stamp = DateTime(2026, 11, 27, 14, 30);
    final boundary = GlobalKey();
    for (final language in ['en', 'ko']) {
      await localeProvider.setLocale(Locale(language));
      final ko = language == 'ko';
      for (final device in ['iphone', 'iphone_medium', 'ipad', 'android']) {
        final size = device == 'ipad'
            ? const Size(1032, 1376)
            : device == 'android'
            ? const Size(432, 768)
            : device == 'iphone_medium'
            ? const Size(402, 874)
            : const Size(440, 956);
        final ratio = device == 'ipad'
            ? 2.0
            : device == 'android'
            ? 2.5
            : 3.0;
        t.view.physicalSize = size * ratio;
        t.view.devicePixelRatio = ratio;
        for (var page = 0; page < 4; page++) {
          final title = (ko
              ? [
                  '언어가 달라도, 대화는 가까이',
                  '내 목소리로 전하는 인사',
                  '36개 언어로 더 넓은 세상',
                  '나에게 맞게, 간결하게',
                ]
              : [
                  'Different languages. Closer conversations.',
                  'Say hello in your own voice.',
                  '36 languages. More connections.',
                  'Make yourself at home.',
                ])[page];
          final subtitle = (ko
              ? [
                  '메시지와 번역을 한 화면에서 확인하세요.',
                  '음량 파형과 남은 시간을 보며 녹음하세요.',
                  '첫 로그인부터 익숙한 언어를 선택하세요.',
                  '테마, 음성 재생, 언어를 손쉽게 설정하세요.',
                ]
              : [
                  'Read original messages and translations together.',
                  'Record with live levels and a time remaining display.',
                  'Choose a familiar language, right from the start.',
                  'Choose your theme, voice playback and language.',
                ])[page];
          final messages = [
            ChatMessage(
              id: '3',
              chatroomId: 'sample',
              senderId: 'sample-me',
              content: ko
                  ? '좋아요! 함께 이야기해요.'
                  : 'Absolutely! Let’s keep talking.',
              timestamp: stamp.add(const Duration(minutes: 2)),
            ),
            ChatMessage(
              id: '2',
              chatroomId: 'sample',
              senderId: 'sample-friend',
              content: 'Senang bertemu dengan Anda. Apa kabar hari ini?',
              messageType: page == 1 ? 'audio' : 'text',
              filePath: page == 1 ? '/sample.m4a' : null,
              timestamp: stamp.add(const Duration(minutes: 1)),
              sourceLanguage: 'id',
            ),
            ChatMessage(
              id: '1',
              chatroomId: 'sample',
              senderId: 'sample-me',
              content: ko
                  ? '안녕하세요! 만나서 반가워요.'
                  : 'Hello! It’s nice to meet you.',
              timestamp: stamp,
            ),
          ];
          final base = AppTheme.build(Brightness.light);
          await t.pumpWidget(
            MultiProvider(
              providers: [
                ChangeNotifierProvider.value(value: localeProvider),
                ChangeNotifierProvider.value(value: themeProvider),
                ChangeNotifierProvider.value(value: auth),
              ],
              child: RepaintBoundary(
                key: boundary,
                child: MaterialApp(
                  debugShowCheckedModeBanner: false,
                  locale: Locale(language),
                  supportedLocales: AppLocalizations.supportedLocales,
                  localizationsDelegates:
                      AppLocalizations.localizationsDelegates,
                  theme: base.copyWith(
                    textTheme: base.textTheme.apply(
                      fontFamily: 'StoreFont',
                      fontFamilyFallback: const ['StoreUnicode'],
                    ),
                  ),
                  home: DefaultTextStyle(
                    style: const TextStyle(
                      fontFamily: "StoreFont",
                      fontSize: 14,
                      color: Colors.black,
                    ),
                    child: ColoredBox(
                      color: const Color(0xffeaf1ff),
                      child: Column(
                        children: [
                          Padding(
                            padding: EdgeInsets.fromLTRB(
                              24,
                              size.width > 600 ? 38 : 24,
                              24,
                              20,
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    ClipRRect(
                                      borderRadius: BorderRadius.circular(6),
                                      child: Image(
                                        image: logo,
                                        width: 26,
                                        height: 26,
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    const Text(
                                      'LidyTalk',
                                      style: TextStyle(
                                        fontFamily: 'StoreFont',
                                        fontSize: 18,
                                        fontWeight: FontWeight.w700,
                                        color: Color(0xff12365c),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 14),
                                Text(
                                  title,
                                  style: TextStyle(
                                    fontFamily: 'StoreFont',
                                    fontSize: size.width > 600 ? 38 : 28,
                                    fontWeight: FontWeight.w700,
                                    height: 1.15,
                                    color: const Color(0xff102844),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  subtitle,
                                  style: TextStyle(
                                    fontFamily: 'StoreFont',
                                    fontSize: size.width > 600 ? 20 : 14,
                                    height: 1.35,
                                    color: const Color(0xff36516d),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Expanded(
                            child: Padding(
                              padding: EdgeInsets.fromLTRB(
                                size.width > 600 ? 90 : 16,
                                0,
                                size.width > 600 ? 90 : 16,
                                0,
                              ),
                              child: ClipRect(
                                child: Navigator(
                                  onGenerateRoute: (_) => MaterialPageRoute(
                                    builder: (_) => page >= 2
                                        ? const SettingsScreen()
                                        : Scaffold(
                                            appBar: AppBar(
                                              leading: const BackButton(),
                                              title: const Text('Lina'),
                                              actions: [
                                                IconButton(
                                                  onPressed: () {},
                                                  icon: const Icon(
                                                    Icons.person_add,
                                                  ),
                                                ),
                                                IconButton(
                                                  onPressed: () {},
                                                  icon: const Icon(
                                                    Icons.more_vert,
                                                  ),
                                                ),
                                              ],
                                            ),
                                            body: Column(
                                              children: [
                                                Expanded(
                                                  child: MessageListView(
                                                    messages: messages.reversed
                                                        .toList(),
                                                    participantsMap: {
                                                      friend.id: friend,
                                                      me.id: me,
                                                    },
                                                    scrollController: scroll,
                                                    currentUserId: me.id,
                                                    isLoading: false,
                                                    onPlayAudio: (_) {},
                                                    onPauseAudio: () {},
                                                    onResumeAudio: () {},
                                                    onDownloadFile: (_, _) {},
                                                    playingMessageId: null,
                                                    playerState: null,
                                                    translations: {
                                                      '2': ko
                                                          ? '만나서 반갑습니다. 오늘 어떻게 지내세요?'
                                                          : 'Nice to meet you. How are you today?',
                                                    },
                                                    translatingIds: const {},
                                                    onTranslatePressed: (_) {},
                                                  ),
                                                ),
                                                MessageInputArea(
                                                  messageController: ctrl,
                                                  messageFocusNode: focus,
                                                  isSending: false,
                                                  isUploading: false,
                                                  isRecording: page == 1,
                                                  recordingSeconds: 18,
                                                  recordingLevels:
                                                      List.generate(
                                                        40,
                                                        (i) => (i % 7 + 1) / 9,
                                                      ),
                                                  onSendMessage: () {},
                                                  onPickFile: () {},
                                                  onStartRecording: () {},
                                                  onStopRecording: () {},
                                                  onFinishRecording: () {},
                                                  onCancelRecording: () {},
                                                  onSpeechLanguageChanged:
                                                      (_) {},
                                                  speechLanguage: 'id',
                                                ),
                                              ],
                                            ),
                                          ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          );
          await t.runAsync(() => precacheImage(logo, boundary.currentContext!));
          await t.pumpAndSettle();
          if (page == 2) {
            await t.scrollUntilVisible(
              find.byIcon(Icons.language),
              180,
              scrollable: find.byType(Scrollable).first,
            );
            await t.pumpAndSettle();
            await t.tap(find.byIcon(Icons.language));
            await t.pumpAndSettle();
          }
          await t.runAsync(() async {
            final image =
                await (boundary.currentContext!.findRenderObject()!
                        as RenderRepaintBoundary)
                    .toImage(pixelRatio: ratio);
            final bytes = (await image.toByteData(
              format: ui.ImageByteFormat.png,
            ))!.buffer.asUint8List();
            await File(
              '${out.path}/${language}_${device}_${page + 1}.png',
            ).writeAsBytes(bytes);
            image.dispose();
          });
          expect(t.takeException(), isNull);
          await t.pumpWidget(const SizedBox());
          await t.pumpAndSettle();
        }
      }
    }
    ctrl.dispose();
    focus.dispose();
    scroll.dispose();
    localeProvider.dispose();
    themeProvider.dispose();
    auth.dispose();
    t.view.resetPhysicalSize();
    t.view.resetDevicePixelRatio();
  });
}
