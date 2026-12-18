import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/config/app_config.dart';

void main() {
  group('AppConfig', () {
    test('uses the production HTTPS host for API and Socket.IO traffic', () {
      final apiUri = Uri.parse(AppConfig.baseUrl);
      final socketUri = Uri.parse(AppConfig.socketUrl);

      expect(apiUri.scheme, 'https');
      expect(apiUri.host, 'lidytalk.com');
      expect(apiUri.path, isEmpty);
      expect(apiUri.hasPort, isFalse);
      expect(socketUri.scheme, 'wss');
      expect(socketUri.host, apiUri.host);
    });

    test('uses the production host for LiveKit traffic', () {
      final liveKitUri = Uri.parse(AppConfig.liveKitUrl);

      expect(liveKitUri.scheme, 'wss');
      expect(liveKitUri.host, 'api.example.com');
      expect(liveKitUri.path, isEmpty);
    });

    test('keeps the privacy policy on the production host', () {
      final baseUri = Uri.parse(AppConfig.baseUrl);
      final privacyPolicyUri = Uri.parse(AppConfig.privacyPolicyUrl);

      expect(privacyPolicyUri.origin, baseUri.origin);
      expect(privacyPolicyUri.path, '/privacy-policy-en.html');
    });

    test('resolves relative media paths against the production host', () {
      expect(
        AppConfig.resolveUrl('/uploads/profile image.png'),
        'https://lidytalk.com/uploads/profile%20image.png',
      );
      expect(
        AppConfig.resolveUrl('uploads/avatar.png?v=2'),
        'https://lidytalk.com/uploads/avatar.png?v=2',
      );
    });

    test('migrates absolute URLs returned with the legacy host', () {
      expect(
        AppConfig.resolveUrl(
          'https://api.example.com/uploads/avatar.png?size=large#preview',
        ),
        'https://lidytalk.com/uploads/avatar.png?size=large#preview',
      );
      expect(
        AppConfig.resolveUrl('//www.lidytalk.com/files/video.mp4'),
        'https://lidytalk.com/files/video.mp4',
      );
    });

    test('forces the configured host back to its canonical HTTPS origin', () {
      expect(
        AppConfig.resolveUrl(
          'http://lidytalk.com:8080/uploads/avatar.png',
        ),
        'https://lidytalk.com/uploads/avatar.png',
      );
    });

    test('preserves absolute URLs hosted by external providers', () {
      expect(
        AppConfig.resolveUrl('https://cdn.example.com/avatar.png'),
        'https://cdn.example.com/avatar.png',
      );
    });
  });
}
