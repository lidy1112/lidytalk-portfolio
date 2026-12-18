import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/models/chat_message_response.dart';

void main() {
  final message = <String, dynamic>{
    'id': 'message-1',
    'roomId': 'room-1',
    'content': 'hello',
    'createdAt': '2026-09-12T18:28:45.000Z',
  };

  test('reads messages from the server sync envelope', () {
    final result = parseChatMessageResponse({
      'updated': [message],
      'deletedIds': <String>[],
    });
    expect(result.single.id, 'message-1');
    expect(result.single.chatroomId, 'room-1');
    expect(result.single.content, 'hello');
  });

  test('still accepts the legacy list', () {
    expect(parseChatMessageResponse([message]).single.id, 'message-1');
  });

  test('accepts an explicitly empty response', () {
    expect(parseChatMessageResponse({'updated': []}), isEmpty);
    expect(parseChatMessageResponse([]), isEmpty);
  });

  test('does not disguise malformed data as an empty conversation', () {
    for (final data in [
      null,
      {},
      {'updated': {}},
      {
        'updated': [null],
      },
    ]) {
      expect(() => parseChatMessageResponse(data), throwsFormatException);
    }
  });

  test('a copied or wrong-language translation can be retried', () {
    final result = parseChatMessageResponse([
      {
        ...message,
        'content': 'Selamat pagi. Apa kabar?',
        'translatedContent': 'Selamat pagi. Apa kabar?',
        'targetLanguage': 'ko',
      },
    ]).single;
    expect(result.translationFor('ko'), isNull);
    result.translatedContent = 'Good morning. How are you?';
    expect(result.translationFor('ko'), isNull);
    result.translatedContent = '좋은 아침이에요. 잘 지내세요?';
    expect(result.translationFor('ko'), '좋은 아침이에요. 잘 지내세요?');
    expect(result.translationFor('en'), isNull);
  });
}
