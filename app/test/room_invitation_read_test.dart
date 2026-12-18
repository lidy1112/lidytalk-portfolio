import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/providers/notification_provider.dart';
import 'package:lidytalk/services/auth_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'entering a room reads its invitation and preserves other unread items',
    () async {
      final dio = AuthService().dio;
      dio.interceptors.clear();
      final reads = <String>[];
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            Object response;
            if (request.path == '/notifications/count') {
              response = {'count': 3 - reads.length};
            } else if (request.method == 'PUT') {
              reads.add(request.path);
              response = {};
            } else {
              response = [
                {
                  'id': 'invite',
                  'data': {'roomId': 'room', 'type': 'chat_invite'},
                },
                {
                  'id': 'message',
                  'data': {'roomId': 'room', 'messageId': 'message'},
                },
                {
                  'id': 'other-invite',
                  'data': {'roomId': 'other', 'type': 'chat_invite'},
                },
              ];
            }
            handler.resolve(
              Response(
                requestOptions: request,
                statusCode: 200,
                data: response,
              ),
            );
          },
        ),
      );
      final provider = NotificationProvider();
      await provider.fetchNotifications();
      await provider.markRoomInvitationsAsRead('room');

      expect(reads, ['/notifications/invite/read']);
      expect(
        provider.notifications
            .singleWhere((item) => item.id == 'invite')
            .isRead,
        isTrue,
      );
      expect(provider.localUnreadCount, 2);
      expect(provider.badgeCount, 2);
      await provider.markRoomInvitationsAsRead('room');
      expect(reads, hasLength(1));
      provider.dispose();
    },
  );
}
