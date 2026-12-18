import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/screens/chat/widgets/message_list_view.dart';
import 'package:lidytalk/screens/chat/widgets/message_input_area.dart';

void main() {
  testWidgets('message composer only sends non-empty messages', (tester) async {
    final messageController = TextEditingController();
    final messageFocusNode = FocusNode();
    var sendCount = 0;

    addTearDown(messageController.dispose);
    addTearDown(messageFocusNode.dispose);

    final sending = ValueNotifier(false);
    addTearDown(sending.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ValueListenableBuilder<bool>(
            valueListenable: sending,
            builder: (context, isSending, _) => MessageInputArea(
              messageController: messageController,
              messageFocusNode: messageFocusNode,
              isSending: isSending,
              isUploading: false,
              isRecording: false,
              onSendMessage: () {
                sendCount++;
                sending.value = true;
              },
              onPickFile: () {},
              onStartRecording: () {},
              onStopRecording: () {},
            ),
          ),
        ),
      ),
    );

    expect(find.byTooltip('Record voice message'), findsOneWidget);
    expect(find.byTooltip('Send Message'), findsNothing);
    expect(sendCount, 0);

    await tester.enterText(find.byType(TextField), '안녕하세요');
    await tester.pump();
    await tester.tap(find.byTooltip('Send Message'));
    await tester.pump();
    expect(sendCount, 1);
    expect(messageFocusNode.hasFocus, isTrue);
    expect(tester.testTextInput.isVisible, isTrue);

    await tester.testTextInput.receiveAction(TextInputAction.send);
    expect(sendCount, 1);
    sending.value = false;
    await tester.pump();
    await tester.testTextInput.receiveAction(TextInputAction.send);
    await tester.pump();
    expect(sendCount, 2);
    expect(messageFocusNode.hasFocus, isTrue);
    expect(tester.testTextInput.isVisible, isTrue);

    messageController.clear();
    sending.value = false;
    await tester.pump();
    expect(messageFocusNode.hasFocus, isTrue);
    expect(tester.testTextInput.isVisible, isTrue);
  });

  testWidgets('recorded audio exposes elapsed time and explicit actions', (
    tester,
  ) async {
    final controller = TextEditingController();
    final focus = FocusNode();
    addTearDown(controller.dispose);
    addTearDown(focus.dispose);
    var sent = 0;
    var cancelled = 0;
    var previews = 0;
    var reRecordings = 0;
    String? language;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: MessageInputArea(
            messageController: controller,
            messageFocusNode: focus,
            isSending: false,
            isUploading: false,
            isRecording: false,
            hasRecording: true,
            recordingSeconds: 60,
            onSendMessage: () {},
            onPickFile: () {},
            onStartRecording: () {},
            onStopRecording: () => sent++,
            onCancelRecording: () => cancelled++,
            onPreviewRecording: () => previews++,
            onRecordAgain: () => reRecordings++,
            onSpeechLanguageChanged: (value) => language = value,
          ),
        ),
      ),
    );

    expect(find.text('1:00 / 1:00'), findsOneWidget);
    expect(sent, 0);
    expect(find.text('Auto-detect'), findsOneWidget);
    await tester.tap(find.text('Auto-detect'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Bahasa Indonesia'),
      100,
      scrollable: find.byType(Scrollable).last,
    );
    await Scrollable.ensureVisible(
      tester.element(find.text('Bahasa Indonesia').last),
      alignment: 0.5,
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bahasa Indonesia').last);
    await tester.pumpAndSettle();
    expect(language, 'id');
    await tester.tap(find.text('Bahasa Indonesia'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Auto-detect'),
      -100,
      scrollable: find.byType(Scrollable).last,
    );
    await Scrollable.ensureVisible(
      tester.element(find.text('Auto-detect').last),
      alignment: 0.5,
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Auto-detect').last);
    await tester.pumpAndSettle();
    expect(language, isEmpty);
    await tester.tap(find.byTooltip('Play recording'));
    await tester.tap(find.byTooltip('Record again'));
    expect(previews, 1);
    expect(reRecordings, 1);
    await tester.tap(find.text('Send'));
    await tester.tap(find.text('Cancel'));
    expect(sent, 1);
    expect(cancelled, 1);
  });

  testWidgets(
    'notification opens an older message and only reports visible rows',
    (tester) async {
      final controller = ScrollController();
      addTearDown(controller.dispose);
      final visible = <String>{};
      final messages = List.generate(
        100,
        (index) => ChatMessage(
          id: '$index',
          chatroomId: 'room',
          senderId: 'sender',
          content: 'Message $index',
          timestamp: DateTime(2026, 11, 16, 9, index),
        ),
      );

      Widget conversation({String? focused, String? unread, String? latest}) =>
          MaterialApp(
            home: Scaffold(
              body: MessageListView(
                messages: messages,
                participantsMap: {
                  'sender': UserProfile(
                    id: 'sender',
                    email: '',
                    nickname: 'Sender',
                  ),
                },
                scrollController: controller,
                currentUserId: 'sender',
                isLoading: false,
                key: ValueKey((focused, unread, latest)),
                focusedMessageId: focused,
                unreadDividerMessageId: unread,
                latestAnchorId: latest,
                unreadMessageIds: const {'25', '90'},
                onMessageVisible: visible.add,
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
          );

      await tester.pumpWidget(conversation(focused: '25'));
      expect(find.text('Message 25'), findsOneWidget);
      expect(visible, {'25'});

      await tester.pumpWidget(conversation(focused: '25', unread: '25'));
      expect(find.text('New messages below'), findsOneWidget);
      final originalPosition = tester.getTopLeft(find.text('Message 25'));
      messages.add(
        ChatMessage(
          id: '100',
          chatroomId: 'room',
          senderId: 'sender',
          content: 'Message 100',
          timestamp: DateTime(2026, 11, 16, 10, 40),
        ),
      );
      await tester.pumpWidget(conversation(focused: '25', unread: '25'));
      expect(tester.getTopLeft(find.text('Message 25')), originalPosition);

      await tester.pumpWidget(conversation(unread: '99', latest: '100'));
      expect(find.text('New messages below'), findsOneWidget);
      final latest = find.text('Message 100');
      expect(latest, findsOneWidget);
      expect(tester.getRect(latest).bottom, inInclusiveRange(540, 600));

      final keyboardInset = 240 * tester.view.devicePixelRatio;
      addTearDown(tester.view.resetViewInsets);
      tester.view.viewInsets = FakeViewPadding(bottom: keyboardInset);
      await tester.pumpAndSettle();
      expect(tester.getRect(latest).bottom, inInclusiveRange(310, 360));
      tester.view.resetViewInsets();

      await tester.pumpWidget(conversation());
      expect(find.text('Message 100'), findsOneWidget);
      expect(tester.getRect(latest).bottom, inInclusiveRange(540, 600));
    },
  );
}
