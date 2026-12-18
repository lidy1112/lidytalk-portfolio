import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/services/notification_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'ordinary message reads use notification IDs on older servers',
    () async {
      final dio = AuthService().dio;
      dio.interceptors.clear();
      final calls = <String>[];
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            calls.add('${request.method} ${request.path}');
            if (request.path.startsWith('/notifications/messages/')) {
              handler.reject(
                DioException(
                  requestOptions: request,
                  response: Response(requestOptions: request, statusCode: 404),
                  type: DioExceptionType.badResponse,
                ),
              );
            } else {
              handler.resolve(
                Response(
                  requestOptions: request,
                  statusCode: 200,
                  data: request.method == 'GET'
                      ? [
                          {
                            'id': 'first',
                            'data': {'messageId': 'message'},
                            'isRead': false,
                          },
                          {
                            'id': 'duplicate',
                            'data': {'messageId': 'message'},
                            'isRead': false,
                          },
                          {
                            'id': 'other',
                            'data': {'messageId': 'other-message'},
                            'isRead': false,
                          },
                        ]
                      : null,
                ),
              );
            }
          },
        ),
      );
      final service = NotificationService();

      expect(await service.markMessageNotificationAsRead('message'), isTrue);
      expect(
        calls,
        unorderedEquals([
          'PUT /notifications/messages/message/read',
          'GET /notifications',
          'PUT /notifications/first/read',
          'PUT /notifications/duplicate/read',
        ]),
      );
      calls.clear();
      expect(await service.markMessageNotificationAsRead('missing'), isFalse);
      expect(calls, ['GET /notifications']);
    },
  );
}
