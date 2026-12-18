import 'package:flutter_test/flutter_test.dart';
import 'package:lidytalk/main.dart';
import 'package:lidytalk/services/socket_service.dart';
import 'package:lidytalk/utils/device_platform.dart';

void main() {
  group('Incoming call platform gating & signaling', () {
    test('enables CallKit/ConnectionService on Android and non-CN iOS', () {
      expect(
        shouldEnableCallKitForPlatform(
          isWeb: false,
          isIOS: false,
          isAndroid: true,
          localeName: 'ko_KR',
        ),
        isTrue,
      );
      expect(
        shouldEnableCallKitForPlatform(
          isWeb: false,
          isIOS: false,
          isAndroid: true,
          localeName: 'zh_CN',
        ),
        isTrue,
      );
      expect(
        shouldEnableCallKitForPlatform(
          isWeb: false,
          isIOS: true,
          isAndroid: false,
          localeName: 'en_US',
        ),
        isTrue,
      );
      expect(
        shouldEnableCallKitForPlatform(
          isWeb: false,
          isIOS: true,
          isAndroid: false,
          localeName: 'ko_KR',
        ),
        isTrue,
      );
      expect(
        shouldEnableCallKitForPlatform(
          isWeb: false,
          isIOS: true,
          isAndroid: false,
          localeName: 'zh_Hans_CN',
        ),
        isFalse,
      );
      expect(
        shouldEnableCallKitForPlatform(
          isWeb: true,
          isIOS: false,
          isAndroid: false,
          localeName: 'en_US',
        ),
        isFalse,
      );
      expect(
        shouldEnableCallKitForPlatform(
          isWeb: false,
          isIOS: false,
          isAndroid: false,
          localeName: 'en_US',
        ),
        isFalse,
      );
    });

    test('exposes OS platform name and callEventStream cleanly', () {
      expect(
        const ['android', 'ios', 'macos', 'windows', 'web'],
        contains(DevicePlatform.currentPlatformName()),
      );
      expect(SocketService().callEventStream.isBroadcast, isTrue);
    });
  });
}
