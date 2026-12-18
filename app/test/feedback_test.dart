import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/chat_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test('feedback uses the exact LIDY handle and only a private room', () async {
    Hive.registerAdapter(ChatMessageAdapter());
    await Hive.openBox<List<dynamic>>('chatMessagesBox', bytes: Uint8List(0));
    addTearDown(Hive.close);
    final dio = AuthService().dio;
    final timestamp = DateTime.utc(2026).toIso8601String();
    final posted = <dynamic>[];
    var exact = false;
    var group = false;
    final interceptor = InterceptorsWrapper(
      onRequest: (r, h) {
        dynamic data;
        switch (r.path) {
          case '/friends/search-by-userid':
            data = [
              {'id': 'other', 'userId': 'LidyTalk', 'nickname': 'LIDY'},
              if (exact) {'id': 'owner', 'userId': 'lidy'},
            ];
          case '/chatrooms':
            expect(r.data['participantUserIds'], ['sender', 'owner']);
            data = {
              'id': 'room',
              'participants': [
                for (final id in ['sender', 'owner', if (group) 'other'])
                  {
                    'id': id,
                    'roomId': 'room',
                    'userId': id,
                    'user': {'id': id},
                    'joinedAt': timestamp,
                  },
              ],
            };
          case '/chatrooms/room/messages':
            posted.add(r.data['content']);
            data = {
              'id': 'msg',
              'roomId': 'room',
              'content': posted.last,
              'createdAt': timestamp,
            };
          default:
            fail('Unexpected request');
        }
        h.resolve(
          Response(
            requestOptions: r,
            data: data,
            statusCode: r.method == 'GET' ? 200 : 201,
          ),
        );
      },
    );
    dio.interceptors.insert(0, interceptor);
    addTearDown(() => dio.interceptors.remove(interceptor));
    final service = ChatService();
    expect(await service.sendFeedback('sender', '의견'), isFalse);
    exact = true;
    group = true;
    expect(await service.sendFeedback('sender', '의견'), isFalse);
    group = false;
    expect(await service.sendFeedback('sender', ' 의견 '), isTrue);
    expect(posted, ['[Feedback]\n의견']);
  });
}
