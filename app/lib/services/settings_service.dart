import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';
import 'package:lidytalk/services/auth_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

// Define the enum for auto-play options
enum AutoPlayAudioOption { always, headphonesOnly, off }

class SettingsService {
  static const String _autoPlayAudioOptionKey = 'autoPlayAudioOption';
  static const String _appLockHashKey = 'appLockPinHash';
  static const String _appLockSaltKey = 'appLockPinSalt';
  static const String _hidePreviewKey = 'hideNotificationPreview';

  Future<AutoPlayAudioOption> getAutoPlayAudioOption() async {
    final prefs = await SharedPreferences.getInstance();
    final index = prefs.getInt(_autoPlayAudioOptionKey) ?? 0;
    final validIndex =
        index >= 0 && index < AutoPlayAudioOption.values.length ? index : 0;
    return AutoPlayAudioOption.values[validIndex];
  }

  Future<void> setAutoPlayAudioOption(AutoPlayAudioOption option) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setInt(_autoPlayAudioOptionKey, option.index);
  }

  Future<bool> hasAppLock() async {
    final prefs = await SharedPreferences.getInstance();
    final hash = prefs.getString(_appLockHashKey);
    return hash != null && hash.isNotEmpty;
  }

  Future<void> setAppLockPin(String pin) async {
    final prefs = await SharedPreferences.getInstance();
    final random = Random.secure();
    final saltBytes = List<int>.generate(16, (_) => random.nextInt(256));
    final salt = base64Encode(saltBytes);
    final hash = _sha256Hex('$salt:$pin');
    await prefs.setString(_appLockSaltKey, salt);
    await prefs.setString(_appLockHashKey, hash);
  }

  Future<bool> verifyAppLockPin(String pin) async {
    final prefs = await SharedPreferences.getInstance();
    final salt = prefs.getString(_appLockSaltKey);
    final expected = prefs.getString(_appLockHashKey);
    if (salt == null || expected == null) return false;
    return _sha256Hex('$salt:$pin') == expected;
  }

  Future<void> clearAppLockPin() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_appLockHashKey);
      await prefs.remove(_appLockSaltKey);
    } catch (_) {}
  }

  Future<bool> getHideNotificationPreview() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_hidePreviewKey) ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<void> syncHidePreviewFromProfile(bool? remoteValue) async {
    if (remoteValue == null) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_hidePreviewKey, remoteValue);
    } catch (_) {}
  }

  Future<void> clearHideNotificationPreview() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_hidePreviewKey);
    } catch (_) {}
  }

  Future<bool> setHideNotificationPreview(
    bool hide, {
    bool syncRemote = true,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final previous = prefs.getBool(_hidePreviewKey) ?? false;
    await prefs.setBool(_hidePreviewKey, hide);
    if (!syncRemote) return true;
    try {
      await AuthService().dio.patch<void>(
        '/users/me/notification-privacy',
        data: {'hideNotificationPreview': hide},
      );
      return true;
    } catch (_) {
      await prefs.setBool(_hidePreviewKey, previous);
      return false;
    }
  }

  static String _sha256Hex(String input) {
    const k = <int>[
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    final bytes = utf8.encode(input);
    final bitLen = bytes.length * 8;
    final paddedLen = ((bytes.length + 9 + 63) ~/ 64) * 64;
    final buf = Uint8List(paddedLen)..setRange(0, bytes.length, bytes);
    buf[bytes.length] = 0x80;
    final view = ByteData.view(buf.buffer);
    view.setUint64(paddedLen - 8, bitLen);

    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    var h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    final w = Uint32List(64);
    int ror(int x, int n) => ((x >>> n) | (x << (32 - n))) & 0xffffffff;

    for (var offset = 0; offset < paddedLen; offset += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = view.getUint32(offset + i * 4);
      }
      for (var i = 16; i < 64; i++) {
        final s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        final s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & 0xffffffff;
      }
      var a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (var i = 0; i < 64; i++) {
        final s1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
        final ch = (e & f) ^ ((~e & 0xffffffff) & g);
        final temp1 = (h + s1 + ch + k[i] + w[i]) & 0xffffffff;
        final s0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
        final maj = (a & b) ^ (a & c) ^ (b & c);
        final temp2 = (s0 + maj) & 0xffffffff;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) & 0xffffffff;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) & 0xffffffff;
      }
      h0 = (h0 + a) & 0xffffffff;
      h1 = (h1 + b) & 0xffffffff;
      h2 = (h2 + c) & 0xffffffff;
      h3 = (h3 + d) & 0xffffffff;
      h4 = (h4 + e) & 0xffffffff;
      h5 = (h5 + f) & 0xffffffff;
      h6 = (h6 + g) & 0xffffffff;
      h7 = (h7 + h) & 0xffffffff;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7]
        .map((v) => v.toRadixString(16).padLeft(8, '0'))
        .join();
  }
}
