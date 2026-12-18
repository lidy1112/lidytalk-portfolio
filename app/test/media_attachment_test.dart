import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/screens/chat/widgets/message_list_view.dart';
import 'package:lidytalk/screens/chat/widgets/video_attachment_thumbnail.dart';

void main() {
  testWidgets(
    'external attachment URLs receive no authenticated thumbnail request',
    (tester) async {
      const thumbnailChannel = MethodChannel(
        'plugins.justsoft.xyz/video_thumbnail',
      );
      final thumbnailCalls = <MethodCall>[];
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      messenger.setMockMethodCallHandler(thumbnailChannel, (call) async {
        thumbnailCalls.add(call);
        return null;
      });
      addTearDown(
        () => messenger.setMockMethodCallHandler(thumbnailChannel, null),
      );

      final controller = ScrollController();
      addTearDown(controller.dispose);
      const videoUrl = 'https://example.com/uploads/clip.MP4?token=example';
      const documentUrl = 'https://example.com/uploads/manual.pdf';
      final downloads = <String?>[];
      ChatMessage attachment(String id, String name, String url) => ChatMessage(
        id: id,
        chatroomId: 'room',
        senderId: 'sender',
        content: '',
        timestamp: DateTime(2026, 11, 17),
        messageType: 'file',
        fileName: name,
        filePath: url,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: MessageListView(
              messages: [
                attachment('video', 'clip', videoUrl),
                attachment('document', 'manual.pdf', documentUrl),
              ],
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
              onPlayAudio: (_) {},
              onPauseAudio: () {},
              onResumeAudio: () {},
              onDownloadFile: (path, _) => downloads.add(path),
              playingMessageId: null,
              playerState: null,
              translations: const {},
              translatingIds: const {},
              onTranslatePressed: (_) {},
            ),
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(VideoAttachmentThumbnail), findsOneWidget);
      expect(thumbnailCalls, isEmpty);
      await tester.tap(find.text('manual.pdf'));
      expect(downloads, [documentUrl]);
    },
  );
}
