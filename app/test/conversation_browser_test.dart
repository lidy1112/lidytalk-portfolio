import 'dart:convert';
import 'package:lidytalk/models/chat_message.dart';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/screens/chat/conversation_browser_screen.dart';

class BrowseAdapter implements HttpClientAdapter {
  final calls = <RequestOptions>[];
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? stream,
    Future<void>? cancel,
  ) async {
    calls.add(options);
    return ResponseBody.fromString(
      jsonEncode({
        'items': [
          {
            'id': 'message',
            'roomId': 'room',
            'content': options.queryParameters['q'] == 'hello'
                ? 'hello found'
                : 'older message',
            'createdAt': '2026-11-20T00:00:00Z',
            'sender': {'id': 'sender', 'nickname': 'Friend'},
          },
        ],
        'hasMore': false,
      }),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  testWidgets(
    'conversation search submits server query and filters attachments',
    (tester) async {
      final dio = AuthService().dio;
      final original = dio.httpClientAdapter;
      final adapter = BrowseAdapter();
      dio.httpClientAdapter = adapter;
      addTearDown(() => dio.httpClientAdapter = original);
      await tester.pumpWidget(
        MaterialApp(
          home: ConversationBrowserScreen(
            roomId: 'room',
            attachments: false,
            cachedMessages: [
              ChatMessage(
                id: 'message',
                chatroomId: 'room',
                senderId: 'sender',
                content: 'See you tomorrow',
                timestamp: DateTime(2026),
                translatedContent: '내일 봐요',
                targetLanguage: 'ko',
              ),
            ],
            onDownload: (_, _) {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('older message'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'hello');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      expect(find.text('hello found'), findsOneWidget);
      expect(adapter.calls.last.queryParameters['q'], 'hello');
      await tester.tap(find.text('Videos'));
      await tester.pumpAndSettle();
      expect(adapter.calls.last.queryParameters['kind'], 'video');
      expect(adapter.calls.last.queryParameters['offset'], 0);
      await tester.enterText(find.byType(TextField), '내일');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Voice'));
      await tester.pumpAndSettle();
      expect(adapter.calls.last.method, 'POST');
      expect(adapter.calls.last.data, {
        'ids': ['message'],
      });
      expect(adapter.calls.last.queryParameters['kind'], 'audio');
      expect(find.text('내일 봐요'), findsOneWidget);
    },
  );
}
