import AppTrackingTransparency
import CallKit
import Flutter
import PushKit
import UIKit
import FirebaseAnalytics
import FirebaseAuth
import FirebaseMessaging
import flutter_callkit_incoming

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate, PKPushRegistryDelegate, CXProviderDelegate {
  private var voipRegistry: PKPushRegistry?
  private var fallbackCallProvider: CXProvider?
  private var fallbackCallsByUUID: [UUID: [String: Any]] = [:]
  private var pendingFallbackAnswer: [String: Any]?
  private var fallbackCallChannel: FlutterMethodChannel?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    Self.syncMeasurement()
    if #available(iOS 10.0, *) {
      UNUserNotificationCenter.current().delegate = self
    }
    setupVoipPushRegistry()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  private func setupVoipPushRegistry() {
    let registry = PKPushRegistry(queue: DispatchQueue.main)
    registry.delegate = self
    registry.desiredPushTypes = [.voIP]
    voipRegistry = registry
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let badge = FlutterMethodChannel(
      name: "com.lidy.lidytalk/badge",
      binaryMessenger: engineBridge.applicationRegistrar.messenger()
    )
    badge.setMethodCallHandler { call, result in
      guard call.method == "setCount", let count = call.arguments as? Int else {
        result(FlutterMethodNotImplemented)
        return
      }
      Task { @MainActor in
        do {
          if #available(iOS 16.0, *) {
            try await UNUserNotificationCenter.current().setBadgeCount(count)
          } else {
            UIApplication.shared.applicationIconBadgeNumber = count
          }
          result(nil)
        } catch {
          result(FlutterError(code: "badge_update_failed", message: error.localizedDescription, details: nil))
        }
      }
    }
    let tracking = FlutterMethodChannel(
      name: "com.lidy.lidytalk/tracking",
      binaryMessenger: engineBridge.applicationRegistrar.messenger()
    )
    tracking.setMethodCallHandler { call, result in
      guard call.method == "requestAuthorization" else {
        result(FlutterMethodNotImplemented)
        return
      }
      Task { @MainActor in
        let allowed = await Self.canUseTracking()
        Self.syncMeasurement()
        result(allowed)
      }
    }
    let fallbackCall = FlutterMethodChannel(
      name: "com.lidy.lidytalk/fallback_call",
      binaryMessenger: engineBridge.applicationRegistrar.messenger()
    )
    fallbackCall.setMethodCallHandler { [weak self] call, result in
      guard call.method == "consumePendingAnswer" else {
        result(FlutterMethodNotImplemented)
        return
      }
      let payload = self?.pendingFallbackAnswer
      self?.pendingFallbackAnswer = nil
      result(payload)
    }
    fallbackCallChannel = fallbackCall
  }

  @MainActor
  private static func canUseTracking() async -> Bool {
    for _ in 0..<30 {
      let status = ATTrackingManager.trackingAuthorizationStatus
      if status != .notDetermined {
        return status == .authorized
      }

      if UIApplication.shared.applicationState == .active {
        let decision = await ATTrackingManager.requestTrackingAuthorization()
        if decision != .notDetermined {
          return decision == .authorized
        }
      }

      // The scene may still be activating after the notification prompt.
      try? await Task.sleep(nanoseconds: 250_000_000)
    }
    return false
  }

  static func syncMeasurement() {
    let allowed = ATTrackingManager.trackingAuthorizationStatus == .authorized
    if !allowed { Analytics.setAnalyticsCollectionEnabled(false) }
    let status: ConsentStatus = allowed ? .granted : .denied
    Analytics.setConsent([.analyticsStorage: status, .adStorage: status, .adUserData: status, .adPersonalization: status])
    if allowed { Analytics.setAnalyticsCollectionEnabled(true) }
  }

  // CallKit 이벤트를 위해 필요한 경우 추가적인 핸들링
  override func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
      return super.application(application, continue: userActivity, restorationHandler: restorationHandler)
  }

  override func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Foundation.Data) {
    Messaging.messaging().apnsToken = deviceToken
    super.application(application, didRegisterForRemoteNotificationsWithDeviceToken: deviceToken)
  }

  override func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
    print("Failed to register for remote notifications: \(error)")
    super.application(application, didFailToRegisterForRemoteNotificationsWithError: error)
  }

  // MARK: - PKPushRegistryDelegate (VoIP Push / CallKit)

  func pushRegistry(_ registry: PKPushRegistry, didUpdate credentials: PKPushCredentials, for type: PKPushType) {
    guard type == .voIP else { return }
    let token = credentials.token.map { String(format: "%02x", $0) }.joined()
    UserDefaults.standard.set(token, forKey: "DevicePushTokenVoIP")
    SwiftFlutterCallkitIncomingPlugin.sharedInstance?.setDevicePushTokenVoIP(token)
  }

  func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
    guard type == .voIP else { return }
    UserDefaults.standard.removeObject(forKey: "DevicePushTokenVoIP")
    SwiftFlutterCallkitIncomingPlugin.sharedInstance?.setDevicePushTokenVoIP("")
  }

  func pushRegistry(
    _ registry: PKPushRegistry,
    didReceiveIncomingPushWith payload: PKPushPayload,
    for type: PKPushType,
    completion: @escaping () -> Void
  ) {
    guard type == .voIP else {
      completion()
      return
    }

    let raw = payload.dictionaryPayload
    let callerName = (raw["senderName"] as? String)
      ?? (raw["callerName"] as? String)
      ?? "LidyTalk"
    let roomName = raw["roomName"] as? String ?? ""
    let senderId = (raw["senderId"] as? String) ?? (raw["callerId"] as? String) ?? ""
    let callType = (raw["callType"] as? String) ?? "video"
    let isAudio = callType == "audio"
    let callUUID = (raw["uuid"] as? String).flatMap(UUID.init(uuidString:)) ?? UUID()

    let extra: [String: Any] = [
      "uuid": callUUID.uuidString,
      "type": "video_call_invite",
      "roomName": roomName,
      "senderId": senderId,
      "callerId": senderId,
      "senderName": callerName,
      "callerName": callerName,
      "callType": callType,
    ]

    let callArgs: [String: Any] = [
      "id": callUUID.uuidString,
      "nameCaller": callerName,
      "appName": "LidyTalk",
      "handle": isAudio ? "Voice Call" : "Video Call",
      "type": isAudio ? 0 : 1,
      "duration": 40000,
      "extra": extra,
      "ios": [
        "iconName": "AppIcon",
        "handleType": "generic",
        "supportsVideo": true,
        "maximumCallGroups": 1,
        "maximumCallsPerCallGroup": 1,
        "audioSessionMode": isAudio ? "voiceChat" : "videoChat",
        "audioSessionActive": true,
        "audioSessionPreferredSampleRate": 44100.0,
        "audioSessionPreferredIOBufferDuration": 0.005,
        "configureAudioSession": true,
      ],
    ]

    if let plugin = SwiftFlutterCallkitIncomingPlugin.sharedInstance {
      let callData = flutter_callkit_incoming.Data(args: callArgs)
      plugin.showCallkitIncoming(callData, fromPushKit: true) {
        completion()
      }
      return
    }

    // Fallback when PushKit wakes the app cold before Flutter plugins register:
    // iOS 13+ requires reporting a CallKit call synchronously inside this callback.
    let provider: CXProvider
    if let existing = fallbackCallProvider {
      provider = existing
    } else {
      let config: CXProviderConfiguration
      if #available(iOS 14.0, *) {
        config = CXProviderConfiguration()
      } else {
        config = CXProviderConfiguration(localizedName: "LidyTalk")
      }
      config.supportsVideo = true
      config.maximumCallsPerCallGroup = 1
      config.supportedHandleTypes = [.generic]
      provider = CXProvider(configuration: config)
      provider.setDelegate(self, queue: nil)
      fallbackCallProvider = provider
    }

    let update = CXCallUpdate()
    update.localizedCallerName = callerName
    update.remoteHandle = CXHandle(type: .generic, value: callerName)
    update.hasVideo = !isAudio
    fallbackCallsByUUID[callUUID] = extra
    provider.reportNewIncomingCall(with: callUUID, update: update) { [weak self] err in
      if err != nil {
        self?.fallbackCallsByUUID.removeValue(forKey: callUUID)
      }
      completion()
    }
  }

  func providerDidReset(_ provider: CXProvider) {
    fallbackCallsByUUID.removeAll()
    pendingFallbackAnswer = nil
  }

  func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
    if let extra = fallbackCallsByUUID.removeValue(forKey: action.callUUID) {
      pendingFallbackAnswer = extra
      fallbackCallChannel?.invokeMethod("answered", arguments: extra)
    }
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
    fallbackCallsByUUID.removeValue(forKey: action.callUUID)
    if let pending = pendingFallbackAnswer,
       let uuid = pending["uuid"] as? String,
       uuid == action.callUUID.uuidString {
      pendingFallbackAnswer = nil
    }
    action.fulfill()
  }
}

// With UIScene enabled, authentication redirects arrive here, not at AppDelegate.
class SceneDelegate: FlutterSceneDelegate {
  override func sceneDidBecomeActive(_ scene: UIScene) {
    super.sceneDidBecomeActive(scene)
    AppDelegate.syncMeasurement()
  }
  override func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    let unhandledContexts = Set(URLContexts.filter { context in
      let handled = Auth.auth().canHandle(context.url)
      #if DEBUG
      if handled {
        print("Phone auth redirect handled by Firebase")
      }
      #endif
      return !handled
    })
    if !unhandledContexts.isEmpty {
      super.scene(scene, openURLContexts: unhandledContexts)
    }
  }
}
