import 'package:flutter/material.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/subscription_labels.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

class ProUpgradeSheet extends StatefulWidget {
  const ProUpgradeSheet({super.key});

  static Future<void> show(BuildContext context) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => const ProUpgradeSheet(),
    );
  }

  @override
  State<ProUpgradeSheet> createState() => _ProUpgradeSheetState();
}

class _ProUpgradeSheetState extends State<ProUpgradeSheet> {
  static const String _appleTermsUrl =
      'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
  static const String _appleManageUrl =
      'https://apps.apple.com/account/subscriptions';
  static const String _googleManageUrl =
      'https://play.google.com/store/account/subscriptions';

  String _selectedProductId = AppConfig.proYearlyProductId;
  String? _lastShownEvent;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<SubscriptionProvider>().loadStoreCatalog();
    });
  }

  Future<void> _launchExternal(String url) async {
    try {
      final uri = Uri.parse(url);
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              SubscriptionLabels.text(context, 'proStoreUnavailable'),
            ),
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              SubscriptionLabels.text(context, 'proStoreUnavailable'),
            ),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<SubscriptionProvider>();
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    if (provider.isPro && provider.lastVerifiedEvent != null &&
        provider.lastVerifiedEvent != _lastShownEvent) {
      final eventKey = provider.lastVerifiedEvent!;
      _lastShownEvent = eventKey;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        provider.clearLastVerifiedEvent();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              SubscriptionLabels.text(context, eventKey),
            ),
          ),
        );
        Navigator.of(context).pop();
      });
    }

    return Padding(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 16,
        bottom: MediaQuery.viewInsetsOf(context).bottom + 24,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: colors.outlineVariant,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                CircleAvatar(
                  radius: 22,
                  backgroundColor: colors.primaryContainer,
                  child: Icon(
                    Icons.workspace_premium_rounded,
                    color: colors.primary,
                    size: 26,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        SubscriptionLabels.text(context, 'proTitle'),
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      if (provider.isPro ||
                          provider.isLoadingProducts ||
                          provider.productFor(AppConfig.proYearlyProductId) !=
                              null ||
                          provider.productFor(AppConfig.proMonthlyProductId) !=
                              null) ...[
                        const SizedBox(height: 2),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: colors.secondaryContainer,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            SubscriptionLabels.text(context, 'proTrialBadge'),
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: colors.onSecondaryContainer,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
            const SizedBox(height: 18),
            _BenefitRow(
              icon: Icons.block_flipped,
              text: SubscriptionLabels.text(context, 'proBenefitNoAds'),
            ),
            const SizedBox(height: 10),
            _BenefitRow(
              icon: Icons.auto_awesome,
              text: SubscriptionLabels.text(context, 'proBenefitAutoTranslate'),
            ),
            const SizedBox(height: 10),
            _BenefitRow(
              icon: Icons.subtitles_rounded,
              text: SubscriptionLabels.text(context, 'proBenefitCallTranslate'),
            ),
            const SizedBox(height: 10),
            _BenefitRow(
              icon: Icons.favorite_border,
              text: SubscriptionLabels.text(context, 'proBenefitSupport'),
            ),
            const SizedBox(height: 18),
            if (provider.isPro) ...[
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: colors.secondaryContainer.withAlpha(150),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: colors.primary.withAlpha(120)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: colors.primary,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            SubscriptionLabels.text(context, 'proActiveBadge'),
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: colors.onPrimary,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            provider.proPlan == AppConfig.proYearlyProductId
                                ? SubscriptionLabels.text(
                                    context,
                                    'proYearlyTitle',
                                  )
                                : SubscriptionLabels.text(
                                    context,
                                    'proMonthlyTitle',
                                  ),
                            style: theme.textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (provider.proExpiresAt != null &&
                        provider.proExpiresAt!.length >= 10) ...[
                      const SizedBox(height: 8),
                      Text(
                        SubscriptionLabels.text(
                          context,
                          'proExpiresOn',
                          args: {'date': provider.proExpiresAt!.substring(0, 10)},
                        ),
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: colors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                icon: const Icon(Icons.open_in_new),
                onPressed: () => _launchExternal(
                  provider.proPlatform == 'google'
                      ? _googleManageUrl
                      : _appleManageUrl,
                ),
                style: FilledButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                label: Text(
                  SubscriptionLabels.text(context, 'proManageSubscription'),
                ),
              ),
            ] else ...[
            _PlanOptionCard(
              title: SubscriptionLabels.text(context, 'proYearlyTitle'),
              price: provider.displayPrice(
                AppConfig.proYearlyProductId,
                '--',
              ),
              badge: SubscriptionLabels.text(context, 'proSaveBadge'),
              selected: _selectedProductId == AppConfig.proYearlyProductId,
              onTap: () => setState(
                () => _selectedProductId = AppConfig.proYearlyProductId,
              ),
            ),
            const SizedBox(height: 10),
            _PlanOptionCard(
              title: SubscriptionLabels.text(context, 'proMonthlyTitle'),
              price: provider.displayPrice(
                AppConfig.proMonthlyProductId,
                '--',
              ),
              selected: _selectedProductId == AppConfig.proMonthlyProductId,
              onTap: () => setState(
                () => _selectedProductId = AppConfig.proMonthlyProductId,
              ),
            ),
            if (provider.errorCode != null) ...[
              const SizedBox(height: 12),
              Text(
                SubscriptionLabels.text(context, provider.errorCode!),
                style: theme.textTheme.bodySmall?.copyWith(color: colors.error),
                textAlign: TextAlign.center,
              ),
            ],
            const SizedBox(height: 16),
            FilledButton(
              onPressed: provider.isPurchasing || provider.isLoadingProducts
                  ? null
                  : () => provider.purchasePlan(_selectedProductId),
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: provider.isPurchasing
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text(
                      SubscriptionLabels.text(context, 'proStartTrialCta'),
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 16,
                      ),
                    ),
            ),
            const SizedBox(height: 6),
            TextButton(
              onPressed: provider.isPurchasing ? null : provider.restorePurchases,
              child: Text(
                SubscriptionLabels.text(context, 'proRestorePurchases'),
              ),
            ),
            ],
            const SizedBox(height: 4),
            Text(
              SubscriptionLabels.text(context, 'proDisclaimer'),
              style: theme.textTheme.bodySmall?.copyWith(
                color: colors.onSurfaceVariant,
                fontSize: 11,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 6),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                TextButton(
                  onPressed: () {
                    final locale = Localizations.localeOf(context).languageCode;
                    final termsUrl = DevicePlatform.isIOS
                        ? _appleTermsUrl
                        : AppConfig.termsOfServiceUrlForLocale(locale);
                    _launchExternal(termsUrl);
                  },
                  child: Text(
                    SubscriptionLabels.text(context, 'proTermsLink'),
                    style: theme.textTheme.labelSmall,
                  ),
                ),
                const Text('·'),
                TextButton(
                  onPressed: () => _launchExternal(
                    AppConfig.privacyPolicyUrlForLocale(
                      Localizations.localeOf(context).languageCode,
                    ),
                  ),
                  child: Text(
                    SubscriptionLabels.text(context, 'proPrivacyLink'),
                    style: theme.textTheme.labelSmall,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _BenefitRow extends StatelessWidget {
  const _BenefitRow({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Row(
      children: [
        Icon(icon, size: 20, color: colors.primary),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
      ],
    );
  }
}

class _PlanOptionCard extends StatelessWidget {
  const _PlanOptionCard({
    required this.title,
    required this.price,
    this.badge,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final String price;
  final String? badge;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          color: selected ? colors.primaryContainer.withAlpha(90) : colors.surface,
          border: Border.all(
            color: selected ? colors.primary : colors.outlineVariant,
            width: selected ? 2 : 1,
          ),
        ),
        child: Row(
          children: [
            Icon(
              selected ? Icons.radio_button_checked : Icons.radio_button_off,
              color: selected ? colors.primary : colors.onSurfaceVariant,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                title,
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            if (badge != null) ...[
              Container(
                margin: const EdgeInsets.only(right: 8),
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: colors.primary,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  badge!,
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: colors.onPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
            Text(
              price,
              style: theme.textTheme.titleSmall?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
