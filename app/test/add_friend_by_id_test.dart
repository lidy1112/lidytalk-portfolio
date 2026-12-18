import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/services/auth_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final service = AuthService();
  setUp(() => service.dio.interceptors.clear());
  tearDown(() => service.dio.interceptors.clear());
  for (final status in [200, 201]) {
    test(
      'adding a friend accepts HTTP $status and preserves linked profile',
      () async {
        service.dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (request, handler) {
              expect(request.path, '/friends/add-by-id');
              expect(request.data, {'friendUserId': 'target-user'});
              handler.resolve(
                Response(
                  requestOptions: request,
                  statusCode: status,
                  data: {
                    'id': 'friend-row',
                    'userId': 'owner',
                    'name': 'Contact',
                    'phones': <String>[],
                    'linkedUserId': 'target-user',
                    'isBlocked': false,
                    'linkedUser': {'id': 'target-user', 'nickname': 'Friend'},
                  },
                ),
              );
            },
          ),
        );
        final friend = await service.addFriendById('target-user');
        expect(friend, isNotNull);
        expect(friend!.id, 'friend-row');
        expect(friend.linkedUserId, 'target-user');
        expect(friend.linkedUserNickname, 'Friend');
      },
    );
  }
  test('rejected friend requests do not produce a friend', () async {
    service.dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          handler.reject(
            DioException(
              requestOptions: request,
              type: DioExceptionType.badResponse,
              response: Response(requestOptions: request, statusCode: 404),
            ),
          );
        },
      ),
    );
    expect(await service.addFriendById('missing-user'), isNull);
  });
}
