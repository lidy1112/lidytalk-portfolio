import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/services/auth_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final service = AuthService();

  setUp(() => service.dio.interceptors.clear());

  void respondWithFailure(int? code, Object? data) {
    service.dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) => handler.reject(
          DioException(
            requestOptions: request,
            type: code == null
                ? DioExceptionType.connectionError
                : DioExceptionType.badResponse,
            response: code == null
                ? null
                : Response(
                    requestOptions: request,
                    statusCode: code,
                    data: data,
                  ),
          ),
        ),
      ),
    );
  }

  test('missing current account propagates an invalid session', () async {
    respondWithFailure(404, {
      'message': 'User with ID deleted-user not found.',
    });
    await expectLater(service.getUserProfile(), throwsA(isA<DioException>()));
  });

  test('profile route errors preserve the offline session', () async {
    respondWithFailure(404, {'message': 'Cannot GET /users/me/profile'});
    expect(await service.getUserProfile(), isNull);
  });

  test('temporary connection failure preserves the offline session', () async {
    respondWithFailure(null, null);
    expect(await service.getUserProfile(), isNull);
  });
}
