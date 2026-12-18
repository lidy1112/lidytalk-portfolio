import 'package:lidytalk/theme/app_theme.dart';
// Import Provider and AuthProvider
import 'package:provider/provider.dart';
import 'package:lidytalk/providers/auth_provider.dart'; // Adjust path if needed
import 'package:lidytalk/screens/auth/login_screen.dart'; // Import LoginScreen
import 'package:lidytalk/screens/main/main_screen.dart'; // Import MainScreen
import 'package:lidytalk/screens/auth/signup_screen.dart'; // Import SignupScreen
import 'package:lidytalk/screens/notifications/notification_screen.dart'; // Import NotificationScreen
// Import for localization
import 'package:lidytalk/providers/locale_provider.dart'; // Import LocaleProvider
import 'package:lidytalk/l10n/app_localizations.dart'; // Import AppLocalizations

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/foundation.dart' show kDebugMode, kIsWeb, visibleForTesting;
import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart'; // Import Firebase Core
import 'package:hive_ce_flutter/hive_flutter.dart'; // Import Hive Flutter
// Import SharedPreferences
import 'firebase_options.dart'; // Import generated options
import 'package:lidytalk/models/user_profile.dart'; // Import the model
import 'package:lidytalk/models/chat_message.dart'; // Import ChatMessage model (includes adapter via part directive)
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/models/chatroom.dart';
// Removed incorrect import of chat_message.g.dart
import 'package:lidytalk/services/hive_service.dart'; // Import HiveService
import 'package:lidytalk/services/headphone_service.dart'; // Import HeadphoneService
import 'package:lidytalk/providers/notification_provider.dart'; // Import NotificationProvider
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/providers/theme_provider.dart'; // Import ThemeProvider
import 'package:firebase_messaging/firebase_messaging.dart'; // Import Firebase Messaging
import 'package:lidytalk/services/mobile_ads_service.dart';
// Import flutter_app_badger
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_callkit_incoming/flutter_callkit_incoming.dart';
import 'package:flutter_callkit_incoming/entities/entities.dart';
import 'package:lidytalk/services/sound_effect_service.dart'; // Import SoundEffectService
import 'package:lidytalk/widgets/app_lock_gate.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/push_notification_labels.dart';
// Removed just_audio_background and related imports as auto-play is cancelled

import 'package:lidytalk/config/app_navigation.dart';
export 'package:lidytalk/config/app_navigation.dart'
    show navigatorKey, pendingInviteUserId, inviteDeepLinkController;

// Global variable to store pending notification data for deep linking
Map<String, dynamic>? pendingNotificationData;

final StreamController<Map<String, dynamic>> localNotificationClickController =
    StreamController<Map<String, dynamic>>.broadcast();

bool handleIncomingAppRoute(String? routeName) {
  if (routeName == null || routeName.isEmpty) return false;
  final uri = Uri.tryParse(routeName);
  if (uri == null) return false;
  final by = uri.queryParameters['by']?.trim().replaceFirst(RegExp(r'^@+'), '');
  final isInvite = uri.path.contains('invite') || uri.host == 'invite';
  if (isInvite && by != null && by.isNotEmpty) {
    pendingInviteUserId = by;
    inviteDeepLinkController.add(by);
    return true;
  }
  return false;
}

final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin =
    FlutterLocalNotificationsPlugin();

@visibleForTesting
bool shouldEnableCallKitForPlatform({
  required bool isWeb,
  required bool isIOS,
  required bool isAndroid,
  required String localeName,
}) {
  if (isWeb) return false;
  if (!isIOS) return isAndroid;

  final normalizedLocale = localeName.toUpperCase();
  final isChinaRegion =
      normalizedLocale.endsWith('_CN') ||
      normalizedLocale.endsWith('-CN') ||
      normalizedLocale.contains('_CN.') ||
      normalizedLocale.contains('-CN.');

  return !isChinaRegion;
}

bool isCallKitAllowedForCurrentRegion() {
  return shouldEnableCallKitForPlatform(
    isWeb: kIsWeb,
    isIOS: Platform.isIOS,
    isAndroid: Platform.isAndroid,
    localeName: Platform.localeName,
  );
}

String _resolveCallUuid(Map<String, dynamic> data, String roomName) {
  final rawUuid = (data['uuid'] ?? '').toString().trim();
  if (rawUuid.isNotEmpty) return rawUuid;
  final parts = roomName.split('_');
  if (parts.length > 1 && parts[1].length == 36) {
    return parts[1];
  }
  // Derive a deterministic v4-formatted UUID per roomName so repeated call
  // signals (invite/cancel/end) address the same CallKit session while
  // different rooms get distinct UUIDs.
  final bytes = Uint8List(16);
  final source = utf8.encode(roomName.isEmpty ? 'lidytalk-call' : roomName);
  var h1 = 0x811c9dc5;
  var h2 = 0x01000193;
  for (var i = 0; i < 16; i++) {
    final b = source[i % source.length];
    h1 = ((h1 ^ b) * 0x01000193) & 0xffffffff;
    h2 = ((h2 + b + i) * 0x85ebca6b) & 0xffffffff;
    bytes[i] = ((h1 >> ((i % 4) * 8)) ^ (h2 >> (((i + 1) % 4) * 8))) & 0xff;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  String hex(int v) => v.toRadixString(16).padLeft(2, '0');
  return '${hex(bytes[0])}${hex(bytes[1])}${hex(bytes[2])}${hex(bytes[3])}'
      '-${hex(bytes[4])}${hex(bytes[5])}'
      '-${hex(bytes[6])}${hex(bytes[7])}'
      '-${hex(bytes[8])}${hex(bytes[9])}'
      '-${hex(bytes[10])}${hex(bytes[11])}${hex(bytes[12])}${hex(bytes[13])}${hex(bytes[14])}${hex(bytes[15])}';
}

Future<bool> showIncomingCallKit(Map<String, dynamic> data) async {
  if (!isCallKitAllowedForCurrentRegion()) return false;
  final String roomName = (data['roomName'] ?? '').toString();
  if (roomName.isEmpty) return false;
  final labels = PushNotificationLabels.forLocaleTag(
    await LocaleProvider.resolveSavedLocaleTag(),
  );
  final String callerName =
      (data['callerName'] ?? data['senderName'] ?? labels.someone).toString();
  final bool isAudio = data['callType'] == 'audio';
  final String uuid = _resolveCallUuid(data, roomName);

  try {
    final CallKitParams params = CallKitParams(
      id: uuid,
      nameCaller: callerName,
      appName: 'LidyTalk',
      avatar: data['callerProfileImageUrl']?.toString(),
      handle: isAudio ? labels.voiceCall : labels.videoCall,
      type: isAudio ? 0 : 1, // 0: Audio, 1: Video
      duration: 40000,
      textAccept: labels.accept,
      textDecline: labels.decline,
      missedCallNotification: NotificationParams(
        showNotification: true,
        isShowCallback: true,
        subtitle: labels.missedCall,
        callbackText: labels.callBack,
      ),
      extra: <String, dynamic>{
        'roomName': roomName,
        'callerName': callerName,
        'callType': isAudio ? 'audio' : 'video',
        'senderId': data['senderId'] ?? data['callerId'],
      },
      android: AndroidParams(
        isCustomNotification: false,
        isShowLogo: true,
        ringtonePath: 'system_ringtone_default',
        backgroundColor: '#1E3A8A',
        actionColor: '#10B981',
        textColor: '#FFFFFF',
        incomingCallNotificationChannelName: labels.incomingCallChannel,
        missedCallNotificationChannelName: labels.missedCallChannel,
        isShowFullLockedScreen: true,
        isImportant: true,
      ),
      ios: IOSParams(
        iconName: 'AppIcon',
        handleType: 'generic',
        supportsVideo: true,
        maximumCallGroups: 1,
        maximumCallsPerCallGroup: 1,
        audioSessionMode: isAudio ? 'voiceChat' : 'videoChat',
        audioSessionActive: true,
        supportsGrouping: false,
        supportsUngrouping: false,
        supportsDTMF: false,
        supportsHolding: false,
        configureAudioSession: true,
        ringtonePath: 'system_ringtone_default',
      ),
    );
    await FlutterCallkitIncoming.showCallkitIncoming(params);
    return true;
  } catch (e) {
    debugPrint('[CallKit] Failed to show incoming call UI: $e');
    return false;
  }
}

// Define the background message handler at the top level
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  // IMPORTANT: Initialize Firebase in the background isolate
  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
  } catch (e) {
    debugPrint('Firebase background initialization failed: $e');
  }

  debugPrint(
    "Handling a background message: ${message.messageId}, Data: ${message.data}",
  );

  // 음성/영상통화 초대 수신 시 전화처럼 계속 울리는 CallKit UI 표시
  if (message.data['type'] == 'video_call_invite') {
    final String roomName = (message.data['roomName'] ?? '').toString();
    final labels = PushNotificationLabels.forLocaleTag(
      await LocaleProvider.resolveSavedLocaleTag(),
    );
    final String cName =
        (message.data['callerName'] ?? message.data['senderName'] ?? labels.someone)
            .toString();
    final bool isAudio = message.data['callType'] == 'audio';
    debugPrint("[Background] Call invite received. Room: $roomName (audio=$isAudio)");

    final bool shownWithCallKit = await showIncomingCallKit(
      Map<String, dynamic>.from(message.data),
    );
    if (shownWithCallKit) {
      return;
    }

    // Fallback when CallKit is unavailable (e.g. China iOS)
    const AndroidInitializationSettings initializationSettingsAndroid =
        AndroidInitializationSettings('@drawable/ic_stat_lidytalk');
    const DarwinInitializationSettings initializationSettingsIOS =
        DarwinInitializationSettings(
          requestAlertPermission: true,
          requestBadgePermission: true,
          requestSoundPermission: true,
        );
    const InitializationSettings initializationSettings =
        InitializationSettings(
          android: initializationSettingsAndroid,
          iOS: initializationSettingsIOS,
        );
    await flutterLocalNotificationsPlugin.initialize(initializationSettings);

    final AndroidNotificationDetails androidPlatformChannelSpecifics =
        AndroidNotificationDetails(
          'video_call_channel',
          labels.incomingCallChannel,
          channelDescription: labels.callChannelDesc,
          importance: Importance.max,
          priority: Priority.max,
          ongoing: true,
          fullScreenIntent: true,
          category: AndroidNotificationCategory.call,
          visibility: NotificationVisibility.public,
          playSound: true,
          audioAttributesUsage: AudioAttributesUsage.notificationRingtone,
        );
    const DarwinNotificationDetails iosPlatformChannelSpecifics =
        DarwinNotificationDetails(
          categoryIdentifier: 'video_call_category',
          presentAlert: true,
          presentBadge: true,
          presentSound: true,
        );
    final NotificationDetails platformChannelSpecifics = NotificationDetails(
      android: androidPlatformChannelSpecifics,
      iOS: iosPlatformChannelSpecifics,
    );

    final senderId = message.data['senderId'] ?? message.data['callerId'];
    final payloadJson = jsonEncode({
      'type': 'video_call_invite',
      'roomName': roomName,
      'callType': isAudio ? 'audio' : 'video',
      'callerName': cName,
      if (senderId != null) 'senderId': senderId.toString(),
    });
    await flutterLocalNotificationsPlugin.show(
      0,
      isAudio ? labels.voiceCallRequestTitle : labels.videoCallRequestTitle,
      isAudio ? labels.formatVoiceCallBody(cName) : labels.formatVideoCallBody(cName),
      platformChannelSpecifics,
      payload: payloadJson,
    );
  } else if (message.data['type'] == 'video_call_declined' ||
      message.data['type'] == 'video_call_decline' ||
      message.data['type'] == 'video_call_end' ||
      message.data['type'] == 'video_call_accept') {
    debugPrint(
      "[Background] Call signal (${message.data['type']}). Terminating ringing calls.",
    );
    if (isCallKitAllowedForCurrentRegion()) {
      await FlutterCallkitIncoming.endAllCalls();
    }
    await flutterLocalNotificationsPlugin.cancel(0).catchError((_) {});
  }

  debugPrint("Background message processed.");
}

// Removed duplicated/corrupted main function start

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  HttpOverrides.global = MyHttpOverrides();
  debugPrint('LIDY_DEBUG: WidgetsFlutterBinding initialized');

  if (DevicePlatform.isMobile) {
    FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);
  }

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
        ChangeNotifierProxyProvider<AuthProvider, SubscriptionProvider>(
          create: (_) => SubscriptionProvider(),
          update: (_, auth, subscription) =>
              (subscription ?? SubscriptionProvider())..syncWithAuth(auth),
        ),
        ChangeNotifierProvider(create: (_) => HeadphoneService()..init()),
        ChangeNotifierProxyProvider<AuthProvider, NotificationProvider>(
          create: (_) => NotificationProvider(),
          update: (_, auth, notifications) {
            final provider = notifications ?? NotificationProvider();
            if (auth.status == AuthStatus.unauthenticated) {
              provider.resetForLogout();
            }
            return provider;
          },
        ),
        ChangeNotifierProvider(create: (_) => ThemeProvider()),
        ChangeNotifierProvider(create: (_) => LocaleProvider()),
        ChangeNotifierProvider(create: (_) => SoundEffectService()..init()),
      ],
      child: const MyApp(),
    ),
  );
}

class AppBootstrap {
  static bool _hiveAdaptersRegistered = false;
  static bool _localNotificationsInitialized = false;
  static bool _firebaseInitialized = false;

  static Future<void> initialize() async {
    debugPrint('LIDY_DEBUG: Starting deferred app bootstrap...');

    await _initializeFirebase();
    await _initializeNotifications();
    await _initializeHive();
    MobileAdsService.initialize();

    debugPrint('LIDY_DEBUG: Deferred app bootstrap complete.');
  }

  static Future<void> _initializeFirebase() async {
    if (_firebaseInitialized) return;
    if (!DevicePlatform.isMobile) return;

    try {
      await Firebase.initializeApp(
        options: DefaultFirebaseOptions.currentPlatform,
      );
      _firebaseInitialized = true;
      debugPrint('LIDY_DEBUG: Firebase initialized');

      if (Platform.isIOS) {
        await FirebaseMessaging.instance
            .setForegroundNotificationPresentationOptions(
              alert: false,
              badge: true,
              sound: false,
            );
      }
    } catch (e) {
      debugPrint('Firebase initialization failed: $e');
    }
  }

  static Future<void> _initializeNotifications() async {
    if (_localNotificationsInitialized) return;
    if (!DevicePlatform.isMobile && !DevicePlatform.isMacOS) return;

    const AndroidInitializationSettings initializationSettingsAndroid =
        AndroidInitializationSettings('@drawable/ic_stat_lidytalk');
    const DarwinInitializationSettings initializationSettingsIOS =
        DarwinInitializationSettings(
          requestAlertPermission: true,
          requestBadgePermission: true,
          requestSoundPermission: true,
        );
    const InitializationSettings initializationSettings =
        InitializationSettings(
          android: initializationSettingsAndroid,
          iOS: initializationSettingsIOS,
          macOS: initializationSettingsIOS,
        );

    try {
      await flutterLocalNotificationsPlugin.initialize(
        initializationSettings,
        onDidReceiveNotificationResponse: (NotificationResponse response) {
          final String? payload = response.payload;
          if (payload == null || payload.isEmpty) return;
          debugPrint('Notification clicked with payload: $payload');
          Map<String, dynamic> parsed;
          try {
            final decoded = jsonDecode(payload);
            if (decoded is Map) {
              parsed = Map<String, dynamic>.from(decoded);
            } else {
              parsed = {'type': 'video_call_invite', 'roomName': payload};
            }
          } catch (_) {
            parsed = {'type': 'video_call_invite', 'roomName': payload};
          }
          pendingNotificationData = parsed;
          localNotificationClickController.add(parsed);
        },
      );
      _localNotificationsInitialized = true;
      debugPrint('LIDY_DEBUG: Local notifications initialized');
    } catch (e) {
      debugPrint('Local notifications initialization failed: $e');
    }
  }

  static Future<void> _initializeHive() async {
    try {
      debugPrint('LIDY_DEBUG: Initializing Hive...');
      await Hive.initFlutter();

      if (!_hiveAdaptersRegistered) {
        Hive.registerAdapter(UserProfileAdapter());
        Hive.registerAdapter(ChatMessageAdapter());
        Hive.registerAdapter(FriendAdapter());
        Hive.registerAdapter(ChatroomParticipantAdapter());
        Hive.registerAdapter(ChatroomAdapter());
        _hiveAdaptersRegistered = true;
      }

      await HiveService().openBoxes();
      debugPrint('LIDY_DEBUG: Hive initialized and boxes opened.');
    } catch (e) {
      debugPrint('Hive initialization failed: $e');
      rethrow;
    }
  }
}

class MyApp extends StatefulWidget {
  const MyApp({super.key});

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    handleIncomingAppRoute(
      WidgetsBinding.instance.platformDispatcher.defaultRouteName,
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Future<bool> didPushRouteInformation(RouteInformation routeInformation) async {
    if (handleIncomingAppRoute(routeInformation.uri.toString())) {
      return true;
    }
    return super.didPushRouteInformation(routeInformation);
  }

  @override
  Widget build(BuildContext context) {
    // Consume the ThemeProvider
    final themeProvider = Provider.of<ThemeProvider>(context);

    // Get the locale provider
    final localeProvider = Provider.of<LocaleProvider>(context);

    return MaterialApp(
      navigatorKey:
          navigatorKey, // Add navigatorKey for accessing navigator from anywhere
      title: 'LidyTalk', // Changed title
      themeMode: themeProvider.themeMode, // Use themeMode from provider
      theme: AppTheme.build(Brightness.light),
      darkTheme: AppTheme.build(Brightness.dark),
      // Localization settings
      locale: localeProvider.locale, // Use locale from provider
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      builder: (context, child) =>
          child == null ? const SizedBox.shrink() : AppLockGate(child: child),
      // Define named routes
      initialRoute: '/', // Start with a wrapper/splash screen
      onGenerateRoute: (settings) {
        if (handleIncomingAppRoute(settings.name)) {
          return MaterialPageRoute<void>(
            builder: (_) => const AppBootstrapScreen(),
          );
        }
        return null;
      },
      routes: {
        '/': (context) =>
            const AppBootstrapScreen(), // Deferred bootstrap + auth gate
        '/login': (context) {
          // Extract initialEmail from route arguments if available
          final args =
              ModalRoute.of(context)?.settings.arguments
                  as Map<String, dynamic>?;
          final initialEmail = args != null
              ? args['initialEmail'] as String?
              : null;
          return LoginScreen(initialEmail: initialEmail);
        },
        '/signup': (context) => const SignupScreen(),
        '/main': (context) => const MainScreen(),
        '/notifications': (context) => const NotificationScreen(), // 추가
        // Add other routes here if needed
      },
    );
  }
}

class AppBootstrapScreen extends StatefulWidget {
  const AppBootstrapScreen({super.key});

  @override
  State<AppBootstrapScreen> createState() => _AppBootstrapScreenState();
}

class _AppBootstrapScreenState extends State<AppBootstrapScreen> {
  Object? _bootstrapError;
  bool _bootstrapComplete = false;

  @override
  void initState() {
    super.initState();
    _startBootstrap();
  }

  Future<void> _startBootstrap() async {
    try {
      await AppBootstrap.initialize();
      if (!mounted) return;
      await Provider.of<AuthProvider>(context, listen: false).initialize();
      if (!mounted) return;
      setState(() {
        _bootstrapComplete = true;
      });
    } catch (e) {
      debugPrint('App bootstrap failed: $e');
      if (!mounted) return;
      setState(() {
        _bootstrapError = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_bootstrapError != null) {
      return Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  Icons.error_outline,
                  size: 48,
                  color: Theme.of(context).colorScheme.error,
                ),
                const SizedBox(height: 16),
                const Text(
                  'App failed to initialize.',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Text(
                  _bootstrapError.toString(),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () {
                    setState(() {
                      _bootstrapError = null;
                    });
                    _startBootstrap();
                  },
                  child: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    if (!_bootstrapComplete) {
      return const Scaffold(
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              CircularProgressIndicator(),
              SizedBox(height: 20),
              Text(
                'Initializing...',
                style: TextStyle(fontSize: 16),
              ),
            ],
          ),
        ),
      );
    }

    return const AuthGateScreen();
  }
}

class AuthGateScreen extends StatefulWidget {
  const AuthGateScreen({super.key});

  @override
  State<AuthGateScreen> createState() => _AuthGateScreenState();
}

class _AuthGateScreenState extends State<AuthGateScreen> {
  AuthStatus? _lastHandledStatus;

  @override
  Widget build(BuildContext context) {
    return Consumer<AuthProvider>(
      builder: (context, auth, _) {
        if (_lastHandledStatus != auth.status) {
          _lastHandledStatus = auth.status;
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (!mounted) return;
            _handleAuthState(auth);
          });
        }

        return const Scaffold(
          body: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                CircularProgressIndicator(),
                SizedBox(height: 20),
                Text(
                  'Loading...',
                  style: TextStyle(fontSize: 16),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _handleAuthState(AuthProvider auth) {
    switch (auth.status) {
      case AuthStatus.authenticated:
        Navigator.pushReplacementNamed(context, '/main');
        break;
      case AuthStatus.unauthenticated:
      case AuthStatus.error:
        Navigator.pushReplacementNamed(context, '/login');
        break;
      case AuthStatus.loading:
      case AuthStatus.unknown:
        break;
    }
  }
}

class MyHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) {
    final client = super.createHttpClient(context);
    client.badCertificateCallback =
        (X509Certificate cert, String host, int port) =>
            kDebugMode &&
            (host == 'localhost' || host == '127.0.0.1' || host == '10.0.2.2');
    return client;
  }
}
