import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_audio/just_audio.dart' as ja;
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/screens/chat/widgets/message_list_view.dart';

void main() {
  testWidgets(
    'active audio message shows seekbar, elapsed/total duration, skip, speed, and stop controls',
    (tester) async {
      final pos = ValueNotifier(const Duration(seconds: 4));
      final dur = ValueNotifier(const Duration(seconds: 10));
      final speed = ValueNotifier(1.5);
      addTearDown(pos.dispose);
      addTearDown(dur.dispose);
      addTearDown(speed.dispose);

      Duration? skippedDelta;
      bool speedCycled = false;
      bool stopped = false;

      final audioMsg = ChatMessage(
        id: 'rec-audio-1',
        chatroomId: 'room-1',
        senderId: 'me',
        content: '음성통화 녹음 (00:10)',
        messageType: 'audio',
        filePath: '/uploads/chat-files/room-1/voice-call.mp3',
        fileName: 'voice-call.mp3',
        timestamp: DateTime(2026, 12, 9, 20, 0),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: MessageListView(
              messages: [audioMsg],
              participantsMap: {
                'me': UserProfile(id: 'me', email: 'me@x.com', nickname: 'Me'),
              },
              scrollController: ScrollController(),
              currentUserId: 'me',
              isLoading: false,
              onPlayAudio: (_) {},
              onPauseAudio: () {},
              onResumeAudio: () {},
              audioPositionListenable: pos,
              audioDurationListenable: dur,
              audioSpeedListenable: speed,
              onSeekAudio: (_) {},
              onSkipAudio: (delta) => skippedDelta = delta,
              onStopAudio: () => stopped = true,
              onCycleAudioSpeed: () => speedCycled = true,
              onDownloadFile: (_, _) {},
              playingMessageId: 'rec-audio-1',
              playerState: ja.PlayerState(true, ja.ProcessingState.ready),
              translations: const {},
              translatingIds: const {},
              onTranslatePressed: (_) {},
            ),
          ),
        ),
      );

      expect(find.byType(Slider), findsOneWidget);
      expect(find.text('00:04'), findsOneWidget);
      expect(find.text('00:10'), findsOneWidget);
      expect(find.text('1.5x'), findsOneWidget);

      await tester.tap(find.byIcon(Icons.forward_5));
      expect(skippedDelta, const Duration(seconds: 5));

      await tester.tap(find.text('1.5x'));
      expect(speedCycled, isTrue);

      await tester.tap(find.byIcon(Icons.stop));
      expect(stopped, isTrue);
    },
  );

  testWidgets(
    'video message bubble renders recording label and download button',
    (tester) async {
      String? downloadedPath;
      String? downloadedName;

      final videoMsg = ChatMessage(
        id: 'rec-video-1',
        chatroomId: 'room-1',
        senderId: 'me',
        content: '영상통화 녹화 (00:21)',
        messageType: 'video',
        filePath: '/uploads/chat-files/room-1/video-call.mp4',
        fileName: 'video-call.mp4',
        timestamp: DateTime(2026, 12, 9, 20, 5),
      );

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ko'),
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Scaffold(
            body: MessageListView(
              messages: [videoMsg],
              participantsMap: {
                'me': UserProfile(id: 'me', email: 'me@x.com', nickname: 'Me'),
              },
              scrollController: ScrollController(),
              currentUserId: 'me',
              isLoading: false,
              onPlayAudio: (_) {},
              onPauseAudio: () {},
              onResumeAudio: () {},
              onDownloadFile: (path, name) {
                downloadedPath = path;
                downloadedName = name;
              },
              playingMessageId: null,
              playerState: null,
              translations: const {},
              translatingIds: const {},
              onTranslatePressed: (_) {},
            ),
          ),
        ),
      );

      expect(find.text('영상통화 녹화 (00:21)'), findsOneWidget);
      expect(find.byIcon(Icons.download_outlined), findsOneWidget);
      expect(find.byIcon(Icons.translate), findsNothing);

      await tester.tap(find.byIcon(Icons.download_outlined));
      expect(downloadedPath, '/uploads/chat-files/room-1/video-call.mp4');
      expect(downloadedName, 'video-call.mp4');
    },
  );

  testWidgets(
    'call recordings localize label and omit translate button for peer messages, while voice notes keep translate button',
    (tester) async {
      final peerAudioCall = ChatMessage(
        id: 'rec-audio-peer',
        chatroomId: 'room-1',
        senderId: 'other',
        content: '음성통화 녹음 (00:10)',
        messageType: 'audio',
        filePath: '/uploads/chat-files/room-1/voice-call-123.mp3',
        fileName: 'voice-call-123.mp3',
        timestamp: DateTime(2026, 12, 9, 20, 1),
      );
      final peerVideoCall = ChatMessage(
        id: 'rec-video-peer',
        chatroomId: 'room-1',
        senderId: 'other',
        content: '영상통화 녹화 (00:24)',
        messageType: 'video',
        filePath: '/uploads/chat-files/room-1/video-call-123.mp4',
        fileName: 'video-call-123.mp4',
        timestamp: DateTime(2026, 12, 9, 20, 2),
      );
      final peerVoiceNote = ChatMessage(
        id: 'voice-note-peer',
        chatroomId: 'room-1',
        senderId: 'other',
        content: 'Halo teman',
        messageType: 'audio',
        filePath: '/uploads/chat-files/room-1/recording_123_5s.m4a',
        fileName: 'recording_123_5s.m4a',
        timestamp: DateTime(2026, 12, 9, 20, 3),
      );

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('id'),
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Scaffold(
            body: MessageListView(
              messages: [peerAudioCall, peerVideoCall, peerVoiceNote],
              participantsMap: {
                'me': UserProfile(id: 'me', email: 'me@x.com', nickname: 'Me'),
                'other': UserProfile(
                  id: 'other',
                  email: 'other@x.com',
                  nickname: 'Peer',
                ),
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

      expect(find.text('Rekaman panggilan suara (00:10)'), findsOneWidget);
      expect(find.text('Rekaman panggilan video (00:24)'), findsOneWidget);
      // Only the regular spoken voice note should show a translate button.
      expect(find.byIcon(Icons.translate), findsOneWidget);
    },
  );
}
