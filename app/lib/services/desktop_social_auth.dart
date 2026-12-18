import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:lidytalk/firebase_options.dart';
import 'package:url_launcher/url_launcher.dart';

/// Thrown when the user cancels desktop browser-based OAuth sign-in.
class DesktopAuthCancelledException implements Exception {
  const DesktopAuthCancelledException();
}

/// Completes Google / Apple sign-in on desktop platforms (Windows and macOS)
/// by hosting a short-lived localhost callback page that runs Firebase Web OAuth
/// against the project's authorized `firebaseapp.com/__/auth/handler` domain.
class DesktopSocialAuth {
  DesktopSocialAuth._();

  static HttpServer? _activeServer;
  static Completer<String>? _activeCompleter;

  static void cancelPending() {
    final server = _activeServer;
    _activeServer = null;
    if (server != null) {
      unawaited(server.close(force: true));
    }
    final completer = _activeCompleter;
    _activeCompleter = null;
    if (completer != null && !completer.isCompleted) {
      completer.completeError(const DesktopAuthCancelledException());
    }
  }

  static Future<String> authenticate({
    required bool apple,
    Duration timeout = const Duration(minutes: 3),
  }) async {
    cancelPending();

    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    _activeServer = server;
    final completer = Completer<String>();
    _activeCompleter = completer;

    final nonce = _randomNonce();
    final providerName = apple ? 'Apple' : 'Google';
    final html = _buildAuthPageHtml(
      providerName: providerName,
      apple: apple,
      nonce: nonce,
    );

    late final StreamSubscription<HttpRequest> subscription;
    subscription = server.listen((request) async {
      try {
        if (request.method == 'GET' && request.uri.path == '/') {
          request.response
            ..statusCode = HttpStatus.ok
            ..headers.contentType = ContentType.html
            ..write(html);
          await request.response.close();
          return;
        }

        if (request.method == 'POST' && request.uri.path == '/callback') {
          final body = await utf8.decoder.bind(request).join();
          final decoded = jsonDecode(body);
          if (decoded is! Map || decoded['nonce'] != nonce) {
            request.response
              ..statusCode = HttpStatus.forbidden
              ..write('Invalid session');
            await request.response.close();
            return;
          }

          request.response
            ..statusCode = HttpStatus.ok
            ..headers.contentType = ContentType.json
            ..write('{"ok":true}');
          await request.response.close();

          if (decoded['cancelled'] == true) {
            if (!completer.isCompleted) {
              completer.completeError(const DesktopAuthCancelledException());
            }
          } else if (decoded['error'] is String) {
            if (!completer.isCompleted) {
              completer.completeError(StateError(decoded['error'] as String));
            }
          } else if (decoded['idToken'] is String &&
              (decoded['idToken'] as String).isNotEmpty) {
            if (!completer.isCompleted) {
              completer.complete(decoded['idToken'] as String);
            }
          }
          return;
        }

        request.response.statusCode = HttpStatus.notFound;
        await request.response.close();
      } catch (e) {
        if (!completer.isCompleted) {
          completer.completeError(e);
        }
      }
    });

    final timer = Timer(timeout, () {
      if (!completer.isCompleted) {
        completer.completeError(
          TimeoutException('Desktop social sign-in timed out'),
        );
      }
    });

    try {
      final authUrl = Uri.parse('http://localhost:${server.port}/');
      final launched = await launchUrl(
        authUrl,
        mode: LaunchMode.externalApplication,
      );
      if (!launched) {
        throw StateError('Could not launch browser for sign-in');
      }
      return await completer.future;
    } finally {
      timer.cancel();
      await subscription.cancel();
      if (identical(_activeServer, server)) {
        _activeServer = null;
      }
      if (identical(_activeCompleter, completer)) {
        _activeCompleter = null;
      }
      await server.close(force: true);
    }
  }

  static String _randomNonce() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    return base64UrlEncode(bytes);
  }

  static String _buildAuthPageHtml({
    required String providerName,
    required bool apple,
    required String nonce,
  }) {
    final opts = DefaultFirebaseOptions.android;
    final configJson = jsonEncode({
      'apiKey': opts.apiKey,
      'authDomain': '${opts.projectId}.firebaseapp.com',
      'projectId': opts.projectId,
      'appId': opts.appId,
    });
    final nonceJson = jsonEncode(nonce);
    final isAppleJson = jsonEncode(apple);

    return '''
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LidyTalk — $providerName Sign In</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f2f5fa;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1f2937;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #fff;
      border: 1px solid #e5e7eb;
      padding: 32px;
      text-align: center;
    }
    h1 { font-size: 22px; margin: 0 0 8px; color: #3e80ee; }
    p { font-size: 14px; color: #4b5563; line-height: 1.5; margin: 0 0 24px; }
    .btn {
      width: 100%;
      padding: 12px 16px;
      font-size: 15px;
      font-weight: 600;
      border: none;
      cursor: pointer;
      margin-bottom: 10px;
    }
    .btn-primary {
      background: ${apple ? '#000' : '#3e80ee'};
      color: #fff;
    }
    .btn-secondary {
      background: #f3f4f6;
      color: #374151;
    }
    #status { margin-top: 16px; font-size: 13px; color: #374151; min-height: 20px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>LidyTalk</h1>
    <p>Continue signing in with your $providerName account.<br/>$providerName 계정으로 로그인을 계속 진행합니다.</p>
    <button id="startBtn" class="btn btn-primary" onclick="startAuth()">Continue with $providerName</button>
    <button id="cancelBtn" class="btn btn-secondary" onclick="cancelAuth()">Cancel</button>
    <div id="status"></div>
  </div>
  <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"></script>
  <script>
    const firebaseConfig = $configJson;
    const nonce = $nonceJson;
    const useApple = $isAppleJson;
    firebase.initializeApp(firebaseConfig);
    const statusEl = document.getElementById('status');
    const startBtn = document.getElementById('startBtn');

    async function postCallback(payload) {
      await fetch('/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nonce, ...payload })
      });
    }

    async function startAuth() {
      startBtn.disabled = true;
      statusEl.textContent = 'Opening authentication window...';
      try {
        const provider = useApple
          ? new firebase.auth.OAuthProvider('apple.com')
          : new firebase.auth.GoogleAuthProvider();
        if (useApple) provider.addScope('email');
        const result = await firebase.auth().signInWithPopup(provider);
        const idToken = await result.user.getIdToken(true);
        await postCallback({ idToken });
        statusEl.textContent = 'Sign-in complete! You can close this tab and return to LidyTalk.';
        document.getElementById('cancelBtn').style.display = 'none';
      } catch (err) {
        startBtn.disabled = false;
        const code = err && err.code ? err.code : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          statusEl.textContent = 'Popup was closed. Click the button above to try again.';
        } else {
          statusEl.textContent = 'Sign-in failed: ' + (err && err.message ? err.message : String(err));
        }
      }
    }

    async function cancelAuth() {
      await postCallback({ cancelled: true });
      statusEl.textContent = 'Cancelled. You can close this tab.';
    }
  </script>
</body>
</html>
''';
  }
}
