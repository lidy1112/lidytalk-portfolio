import 'package:audio_session/audio_session.dart';
import 'dart:async';
import 'package:flutter/foundation.dart'; // ChangeNotifier를 위해 추가

// ChangeNotifier를 사용하여 상태 변경을 알릴 수 있도록 수정
class HeadphoneService with ChangeNotifier {
  StreamSubscription? _subscription; // 타입 제거, 타입 추론 사용
  bool _isHeadphonesConnected = false;
  bool _initialized = false;

  bool get isHeadphonesConnected => _isHeadphonesConnected;
  bool get isInitialized => _initialized;

  // 싱글톤 패턴 또는 의존성 주입을 통해 인스턴스 관리 고려
  // 예: static final instance = HeadphoneService._();
  // HeadphoneService._();

  Future<void> init() async {
    // 이미 초기화되었으면 중복 실행 방지
    if (_initialized) return;

    try {
      final session = await AudioSession.instance;
      // 오디오 세션 활성화 (필요에 따라 설정 조정)
      // 예: await session.configure(AudioSessionConfiguration.speech());
      // await session.setActive(true); // 필요 시 활성화

      // 초기 상태 확인
      await _checkHeadphones(session);
      _initialized = true; // 초기화 완료 표시
      notifyListeners(); // 초기 상태 알림
      if (kDebugMode) {
        // 로그 추가
        print(
          "** HeadphoneService: Initialized. Headphones connected: $_isHeadphonesConnected",
        );
      }

      // 장치 변경 감지 시작
      _subscription = session.devicesChangedEventStream.listen((event) async {
        if (kDebugMode) {
          // 로그 추가
          print(
            "** HeadphoneService: devicesChangedEventStream received event.",
          );
        }
        await _checkHeadphones(session);
        // 상태 변경 알림
        notifyListeners();
        if (kDebugMode) {
          print(
            "Audio devices changed. Headphones connected: $_isHeadphonesConnected",
          );
        }
      });
    } catch (e) {
      // 오류 처리 (예: 로깅)
      if (kDebugMode) {
        print("Error initializing HeadphoneService: $e");
      }
      // 초기화 실패 시 상태 설정
      _initialized = false;
      _isHeadphonesConnected = false; // 안전한 기본값
      notifyListeners();
    }
  }

  Future<void> _checkHeadphones(AudioSession session) async {
    try {
      final devices = await session.getDevices();
      if (kDebugMode) {
        // 로그 추가
        print(
          "** HeadphoneService: Checking headphones. Devices found: ${devices.map((d) => d.type).toList()}",
        );
      }
      final bool previousState = _isHeadphonesConnected;
      _isHeadphonesConnected = devices.any(
        (device) =>
            device.type ==
                AudioDeviceType
                    .wiredHeadset || // 수정: headphones -> wiredHeadset
            device.type == AudioDeviceType.bluetoothA2dp, // USB 확인 제거
        // device.type == AudioDeviceType.usbAudioDevice, // 수정: usbDevice -> usbAudioDevice (존재 여부 확인 필요)
      );
      // 상태가 실제로 변경되었을 때만 알림 (선택적 최적화)
      // if (previousState != _isHeadphonesConnected) {
      //   notifyListeners();
      // }
      if (kDebugMode) {
        // 로그 추가
        print(
          "** HeadphoneService: _checkHeadphones result: $_isHeadphonesConnected (Previous: $previousState)",
        );
      }
    } catch (e) {
      // 오류 처리
      if (kDebugMode) {
        print(
          "** HeadphoneService: Error checking headphone status: $e",
        ); // 로그 수정
      }
      // 오류 발생 시 상태를 어떻게 처리할지 결정 (예: 이전 상태 유지 또는 false로 설정)
      // _isHeadphonesConnected = false;
      // notifyListeners();
    }
  }

  // 특정 시점에 헤드폰 연결 상태를 확인하는 정적 함수
  static Future<bool> checkHeadphonesOnce() async {
    try {
      final session = await AudioSession.instance;
      final devices = await session.getDevices();
      return devices.any(
        (device) =>
            device.type ==
                AudioDeviceType
                    .wiredHeadset || // 수정: headphones -> wiredHeadset
            device.type == AudioDeviceType.bluetoothA2dp, // USB 확인 제거
        // device.type == AudioDeviceType.usbAudioDevice, // 수정: usbDevice -> usbAudioDevice (존재 여부 확인 필요)
      );
    } catch (e) {
      if (kDebugMode) {
        print("Error checking headphones once: $e");
      }
      return false; // 오류 시 false 반환
    }
  }

  // 서비스 종료 시 리소스 정리
  @override
  void dispose() {
    _subscription?.cancel();
    super.dispose(); // ChangeNotifier의 dispose 호출
    if (kDebugMode) {
      print("HeadphoneService disposed.");
    }
  }
}
