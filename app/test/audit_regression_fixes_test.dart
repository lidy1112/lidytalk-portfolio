import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/main.dart' show handleIncomingAppRoute, pendingInviteUserId;
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/services/subscription_service.dart';
import 'package:lidytalk/utils/subscription_labels.dart';
import 'package:lidytalk/utils/system_message_labels.dart';
import 'package:lidytalk/utils/voice_message_labels.dart';
import 'package:lidytalk/widgets/pro_upgrade_sheet.dart';
import 'package:provider/provider.dart';

class _EmptyRestoreService extends SubscriptionService {
  _EmptyRestoreService(this.controller)
    : super(inAppPurchase: null, authService: null);

  final StreamController<List<PurchaseDetails>> controller;
  bool restoreInvoked = false;

  @override
  Stream<List<PurchaseDetails>> get purchaseStream => controller.stream;

  @override
  Future<bool> isStoreAvailable() async => true;

  @override
  Future<List<ProductDetails>> loadProducts() async => const [];

  @override
  Future<void> restorePurchases() async {
    restoreInvoked = true;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('UserProfile.copyWith preserves Pro and social link fields', () {
    final original = UserProfile(
      id: 'u1',
      email: 'alice@example.com',
      nickname: 'Alice',
      statusMessage: 'Hi',
      profileImageUrl: '/uploads/a.png',
      userId: 'alice',
      googleLinked: true,
      appleLinked: true,
      isPro: true,
      proPlan: AppConfig.proYearlyProductId,
      proPlatform: 'apple',
      proExpiresAt: '2027-01-01T00:00:00.000Z',
      proAutoRenew: true,
      autoTranslateEnabled: true,
    );

    final updated = original.copyWith(nickname: 'Alice 2');

    expect(updated.nickname, 'Alice 2');
    expect(updated.isPro, isTrue);
    expect(updated.hasActivePro, isTrue);
    expect(updated.isAutoTranslateActive, isTrue);
    expect(updated.googleLinked, isTrue);
    expect(updated.appleLinked, isTrue);
    expect(updated.proPlan, AppConfig.proYearlyProductId);
    expect(updated.proExpiresAt, '2027-01-01T00:00:00.000Z');
  });

  test('AppConfig handles missing region codes and localized legal links', () {
    expect(AppConfig.defaultCountryCode('C'), 'US');
    expect(AppConfig.defaultCountryCode('en'), 'US');
    expect(AppConfig.defaultCountryCode('en_US.UTF-8'), 'US');
    expect(AppConfig.defaultCountryCode('ko_KR'), 'KR');
    expect(AppConfig.defaultCountryCode('pt-BR'), 'BR');
    expect(
      AppConfig.termsOfServiceUrlForLocale('ko'),
      'https://lidytalk.com/terms-of-service-ko.html',
    );
    expect(
      AppConfig.termsOfServiceUrlForLocale('ja'),
      'https://lidytalk.com/terms-of-service-en.html',
    );
    expect(
      AppConfig.privacyPolicyUrlForLocale('ko'),
      'https://lidytalk.com/privacy-policy-ko.html',
    );
  });

  test(
    'SubscriptionProvider.restorePurchases clears spinner on empty restore stream',
    () async {
      final controller = StreamController<List<PurchaseDetails>>.broadcast();
      final service = _EmptyRestoreService(controller);
      final provider = SubscriptionProvider(
        service: service,
        restoreTimeout: const Duration(milliseconds: 30),
      );

      await provider.restorePurchases();
      expect(service.restoreInvoked, isTrue);
      expect(provider.isPurchasing, isTrue);

      await Future<void>.delayed(const Duration(milliseconds: 80));
      expect(provider.isPurchasing, isFalse);
      expect(provider.errorCode, 'proNothingToRestore');

      provider.dispose();
      await controller.close();
    },
  );

  testWidgets('ProUpgradeSheet shows active plan card when user is already Pro', (
    tester,
  ) async {
    final controller = StreamController<List<PurchaseDetails>>.broadcast();
    final service = _EmptyRestoreService(controller);
    final provider = SubscriptionProvider(service: service);
    provider.setEntitlementForTest(
      isPro: true,
      autoTranslateEnabled: true,
      proPlan: AppConfig.proYearlyProductId,
      proExpiresAt: '2027-12-31T00:00:00.000Z',
    );

    await tester.pumpWidget(
      ChangeNotifierProvider<SubscriptionProvider>.value(
        value: provider,
        child: const MaterialApp(
          locale: Locale('en'),
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Scaffold(body: ProUpgradeSheet()),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text(SubscriptionLabels.text(tester.element(find.byType(ProUpgradeSheet)), 'proActiveBadge')),
      findsOneWidget,
    );
    expect(
      find.text(SubscriptionLabels.text(tester.element(find.byType(ProUpgradeSheet)), 'proManageSubscription')),
      findsOneWidget,
    );
    expect(
      find.text(SubscriptionLabels.text(tester.element(find.byType(ProUpgradeSheet)), 'proStartTrialCta')),
      findsNothing,
    );

    provider.dispose();
    await controller.close();
  });

  testWidgets('VoiceMessageLabels delegates additional languages cleanly', (
    tester,
  ) async {
    late String itPreview;
    late String ruRecord;
    late String skMic;

    Future<void> captureLocale(Locale locale, void Function(BuildContext) cb) async {
      await tester.pumpWidget(
        MaterialApp(
          locale: locale,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Builder(
            builder: (ctx) {
              cb(ctx);
              return const SizedBox.shrink();
            },
          ),
        ),
      );
    }

    await captureLocale(const Locale('it'), (ctx) => itPreview = VoiceMessageLabels.preview(ctx));
    await captureLocale(const Locale('ru'), (ctx) => ruRecord = VoiceMessageLabels.record(ctx));
    await captureLocale(const Locale('sk'), (ctx) => skMic = VoiceMessageLabels.microphonePermission(ctx));

    expect(itPreview, isNot('Voice message'));
    expect(ruRecord, isNot('Record voice message'));
    expect(skMic, isNot('Allow microphone access to record a voice message.'));
  });

  test('SystemMessageLabels localizes structured invite and leave events', () {
    final inviteKo = SystemMessageLabels.formatFromMetadata(
      lang: 'ko',
      content: 'Invited Bob.',
      metadata: {
        'systemEvent': {
          'kind': 'invite',
          'actorName': 'Alice',
          'targets': ['Bob'],
        },
      },
    );
    expect(inviteKo, contains('Alice'));
    expect(inviteKo, contains('Bob'));
    expect(inviteKo, contains('초대'));

    final leaveJa = SystemMessageLabels.formatFromMetadata(
      lang: 'ja',
      content: 'Bob left the chatroom.',
      metadata: {
        'systemEvent': {
          'kind': 'leave',
          'actorName': 'Bob',
        },
      },
    );
    expect(leaveJa, contains('Bob'));
    expect(leaveJa, contains('退出'));
  });

  test('handleIncomingAppRoute extracts inviter handle from web and custom URLs', () {
    pendingInviteUserId = null;
    expect(handleIncomingAppRoute('https://lidytalk.com/invite?by=alice_99'), isTrue);
    expect(pendingInviteUserId, 'alice_99');

    pendingInviteUserId = null;
    expect(handleIncomingAppRoute('lidytalk://invite?by=@bob'), isTrue);
    expect(pendingInviteUserId, 'bob');

    expect(handleIncomingAppRoute('/main'), isFalse);
  });
}
