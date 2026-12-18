import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/screens/chat/widgets/message_input_area.dart';
import 'package:lidytalk/screens/chat/widgets/recording_waveform.dart';

void main() {
  testWidgets(
    'recording counts down, clamps at zero and hides waveform in preview',
    (tester) async {
      final controller = TextEditingController();
      final focus = FocusNode();
      addTearDown(controller.dispose);
      addTearDown(focus.dispose);
      Widget screen(int seconds, {bool recording = true}) => MaterialApp(
        locale: const Locale('ko'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: MessageInputArea(
            messageController: controller,
            messageFocusNode: focus,
            isSending: false,
            isUploading: false,
            isRecording: recording,
            hasRecording: !recording,
            recordingSeconds: seconds,
            recordingLevels: const [0, 0.25, 1],
            onSendMessage: () {},
            onPickFile: () {},
            onStartRecording: () {},
            onStopRecording: () {},
          ),
        ),
      );
      await tester.pumpWidget(screen(0));
      expect(find.text('남은 시간 1:00'), findsOneWidget);
      expect(
        tester.widget<RecordingWaveform>(find.byType(RecordingWaveform)).levels,
        [0, 0.25, 1],
      );
      await tester.pumpWidget(screen(51));
      expect(find.text('남은 시간 0:09'), findsOneWidget);
      final text = tester.widget<Text>(find.text('남은 시간 0:09'));
      expect(
        text.style!.color,
        Theme.of(
          tester.element(find.byType(MessageInputArea)),
        ).colorScheme.error,
      );
      await tester.pumpWidget(screen(65));
      expect(find.text('남은 시간 0:00'), findsOneWidget);
      await tester.pumpWidget(screen(12, recording: false));
      expect(find.byType(RecordingWaveform), findsNothing);
      expect(find.text('0:12 / 1:00'), findsOneWidget);
    },
  );

  testWidgets('speech recognition dropdown includes expanded languages', (
    tester,
  ) async {
    final controller = TextEditingController();
    final focus = FocusNode();
    addTearDown(controller.dispose);
    addTearDown(focus.dispose);
    String? selected;

    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ko'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: MessageInputArea(
            messageController: controller,
            messageFocusNode: focus,
            isSending: false,
            isUploading: false,
            isRecording: true,
            recordingSeconds: 5,
            speechLanguage: 'it',
            onSpeechLanguageChanged: (value) => selected = value,
            onSendMessage: () {},
            onPickFile: () {},
            onStartRecording: () {},
            onStopRecording: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Italiano'), findsOneWidget);
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Русский').last,
      200,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.tap(find.text('Русский').last);
    await tester.pumpAndSettle();
    expect(selected, 'ru');
  });

  testWidgets('speech recognition defaults to auto-detect regardless of app locale', (
    tester,
  ) async {
    final controller = TextEditingController();
    final focus = FocusNode();
    addTearDown(controller.dispose);
    addTearDown(focus.dispose);
    String? selected;

    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ko'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: MessageInputArea(
            messageController: controller,
            messageFocusNode: focus,
            isSending: false,
            isUploading: false,
            isRecording: true,
            recordingSeconds: 5,
            speechLanguage: null,
            onSpeechLanguageChanged: (value) => selected = value,
            onSendMessage: () {},
            onPickFile: () {},
            onStartRecording: () {},
            onStopRecording: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final dropdown = tester.widget<DropdownButtonFormField<String>>(
      find.byType(DropdownButtonFormField<String>),
    );
    expect(dropdown.initialValue, '');
    expect(find.text('자동 감지'), findsOneWidget);

    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('English').last);
    await tester.pumpAndSettle();
    expect(selected, 'en');
  });

  testWidgets('post-recording send button shows auto-send countdown badge and hides on failure', (
    tester,
  ) async {
    final controller = TextEditingController();
    final focus = FocusNode();
    addTearDown(controller.dispose);
    addTearDown(focus.dispose);
    var stopCalls = 0;

    Widget buildComposer({int? countdown, bool sendFailed = false}) => MaterialApp(
      locale: const Locale('ko'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: MessageInputArea(
          messageController: controller,
          messageFocusNode: focus,
          isSending: false,
          isUploading: false,
          isRecording: false,
          hasRecording: true,
          recordingSeconds: 8,
          autoSendSecondsRemaining: countdown,
          recordingSendFailed: sendFailed,
          onSendMessage: () {},
          onPickFile: () {},
          onStartRecording: () {},
          onStopRecording: () => stopCalls++,
        ),
      ),
    );

    await tester.pumpWidget(buildComposer(countdown: 3));
    expect(find.byKey(const ValueKey('voice-primary-action-button')), findsOneWidget);
    expect(find.byKey(const ValueKey('voice-auto-send-countdown')), findsOneWidget);
    expect(find.text('3s'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('voice-primary-action-button')));
    await tester.pump();
    expect(stopCalls, 1);

    await tester.pumpWidget(buildComposer(countdown: 2, sendFailed: true));
    expect(find.byKey(const ValueKey('voice-auto-send-countdown')), findsNothing);
    expect(find.text('2s'), findsNothing);
  });
}
