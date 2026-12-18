import 'change_password_dialog.dart';
import 'feedback_dialog.dart';
import 'phone_verification_dialog.dart';
import 'package:lidytalk/screens/auth/social_account_buttons.dart';
import 'package:lidytalk/screens/safety/safety_actions.dart';
import 'package:lidytalk/utils/safety_labels.dart';
import 'package:flutter/foundation.dart'; // Import for kDebugMode
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:lidytalk/widgets/top_banner_ad.dart';
import 'package:lidytalk/services/mobile_ads_service.dart';
import 'package:lidytalk/config/app_config.dart';
import '../../providers/auth_provider.dart'; // Assuming AuthProvider handles logout
import 'package:url_launcher/url_launcher.dart'; // Import url_launcher
import '../../providers/theme_provider.dart'; // Import ThemeProvider
import '../../widgets/language_selector.dart';
import '../../services/auth_service.dart'; // Import AuthService
import '../../services/settings_service.dart'; // Import SettingsService
import 'package:lidytalk/l10n/app_localizations.dart'; // Import from correct location
import 'package:lidytalk/utils/manual_localizations.dart'; // Import manual localizations
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/feature_labels.dart';
import 'package:lidytalk/utils/subscription_labels.dart';
import 'package:lidytalk/providers/subscription_provider.dart';
import 'package:lidytalk/widgets/app_lock_gate.dart';
import 'package:lidytalk/widgets/invite_share_sheet.dart';
import 'package:lidytalk/widgets/pro_upgrade_sheet.dart';

class SettingsScreen extends StatefulWidget {
  // Change to StatefulWidget
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  // Create State class
  bool _isDeleting = false; // State variable for loading indicator
  bool _isLoadingSettings = true; // Loading state for settings
  AutoPlayAudioOption _selectedOption =
      AutoPlayAudioOption.always; // Default value using enum
  bool _hasAppLock = false;
  bool _hideNotificationPreview = false;
  final AuthService _authService = AuthService(); // Instantiate AuthService
  final SettingsService _settingsService =
      SettingsService(); // Instantiate SettingsService

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  @override
  void dispose() {
    super.dispose();
  }

  Future<void> _loadSettings() async {
    setState(() => _isLoadingSettings = true);
    final option =
        await _settingsService.getAutoPlayAudioOption(); // Use new method
    final hasLock = await _settingsService.hasAppLock();
    final hidePreview = await _settingsService.getHideNotificationPreview();
    if (mounted) {
      setState(() {
        _selectedOption = option; // Update state with enum value
        _hasAppLock = hasLock;
        _hideNotificationPreview = hidePreview;
        _isLoadingSettings = false;
      });
    }
  }

  Future<void> _toggleAppLock(bool enable) async {
    if (enable) {
      final first = await showPinPromptDialog(
        context,
        title: FeatureLabels.text(context, 'setPinTitle'),
      );
      if (first == null || !mounted) return;
      final confirm = await showPinPromptDialog(
        context,
        title: FeatureLabels.text(context, 'confirmPinTitle'),
      );
      if (confirm == null || !mounted) return;
      if (first != confirm) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, 'pinMismatch'))),
        );
        return;
      }
      await _settingsService.setAppLockPin(first);
      if (mounted) setState(() => _hasAppLock = true);
    } else {
      final pin = await showPinPromptDialog(
        context,
        title: FeatureLabels.text(context, 'enterPinTitle'),
      );
      if (pin == null || !mounted) return;
      final valid = await _settingsService.verifyAppLockPin(pin);
      if (!mounted) return;
      if (!valid) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(FeatureLabels.text(context, 'pinMismatch'))),
        );
        return;
      }
      await _settingsService.clearAppLockPin();
      if (mounted) setState(() => _hasAppLock = false);
    }
  }

  // Function to show confirmation dialog
  Future<bool?> _showDeleteConfirmationDialog() async {
    return showDialog<bool>(
      context: context,
      builder: (context) {
        final appLocalizations = AppLocalizations.of(context);
        return AlertDialog(
          title: Text(appLocalizations?.deleteAccount ?? "Delete Account"),
          content: Text(
            appLocalizations?.deleteAccountConfirmation ??
                "Are you sure you want to permanently delete your account? This action cannot be undone.",
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: Text(appLocalizations?.cancel ?? "Cancel"),
            ),
            TextButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: Text(
                appLocalizations?.deleteAccount ?? "Delete Account",
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          ],
        );
      },
    );
  }

  // Function to handle account deletion logic
  Future<void> _handleDeleteAccount() async {
    final confirm = await _showDeleteConfirmationDialog();
    if (confirm != true) return;

    if (!mounted) return; // Check if widget is still mounted
    setState(() => _isDeleting = true);

    try {
      bool success = await _authService.deleteAccount();

      if (success) {
        // Account deleted on backend, now logout locally
        if (!mounted) return; // Check again before context use
        try {
          await Provider.of<AuthProvider>(
            context,
            listen: false,
          ).logout(notifyServer: false);
          if (!mounted) return;
          // Navigate to login screen after successful logout
          Navigator.of(
            context,
          ).pushNamedAndRemoveUntil('/login', (route) => false);
          // Optionally show success message on the login screen if needed
        } catch (logoutError) {
          // Handle logout error specifically if needed
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                ManualLocalizations.getTranslation(context, 'accountDeletedLogoutFailed', args: {'error': logoutError.toString()}),
              ),
            ),
          );
        }
      } else {
        // Deletion failed
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(ManualLocalizations.getTranslation(context, 'failedToDeleteAccount')),
          ),
        );
      }
    } catch (e) {
      // Catch potential errors from deleteAccount API call
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error deleting account: ${e.toString()}')),
      );
    } finally {
      if (mounted) {
        setState(() => _isDeleting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final appLocalizations = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(appLocalizations?.settingsTitle ?? "Settings"),
      ),
      body: SafeArea(
        child: Column(
          children: [
            const TopBannerAd(),
            Expanded(
              child: Stack(
                // Use Stack to overlay loading indicator
                children: [
                  Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(
                        maxWidth: DevicePlatform.formMaxWidth,
                      ),
                      child: ListView(
                    children: [
                      _buildProCard(context),
                      _buildAutoTranslateTile(context),
                      ListTile(leading:const Icon(Icons.block),title:Text(safetyLabel(context,'blocks')),onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>const BlockedUsersScreen()))),
                      if (!_isLoadingSettings) ...[
                        SwitchListTile(
                          secondary: const Icon(Icons.lock_outline),
                          title: Text(FeatureLabels.text(context, 'appLockTitle')),
                          subtitle: Text(FeatureLabels.text(context, 'appLockSubtitle')),
                          value: _hasAppLock,
                          onChanged: _toggleAppLock,
                        ),
                        SwitchListTile(
                          secondary: const Icon(Icons.visibility_off_outlined),
                          title: Text(FeatureLabels.text(context, 'hidePreviewTitle')),
                          subtitle: Text(FeatureLabels.text(context, 'hidePreviewSubtitle')),
                          value: _hideNotificationPreview,
                          onChanged: (value) async {
                            setState(() => _hideNotificationPreview = value);
                            final ok = await _settingsService
                                .setHideNotificationPreview(value);
                            if (!ok && mounted) {
                              setState(
                                () => _hideNotificationPreview = !value,
                              );
                              ScaffoldMessenger.of(this.context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    safetyLabel(this.context, 'error'),
                                  ),
                                ),
                              );
                            }
                          },
                        ),
                      ],
                      // Auto-play Audio Setting using RadioListTile
                      ListTile(
                        leading: const Icon(Icons.volume_up),
                        title: Text(ManualLocalizations.getTranslation(context, 'autoPlayAudioMessages')),
                        subtitle:
                            _isLoadingSettings
                                ? Text(appLocalizations?.loading ?? "Loading...")
                                : null,
                      ),
                      if (!_isLoadingSettings) ...[
                        RadioGroup<AutoPlayAudioOption>(
                          groupValue: _selectedOption,
                          onChanged: (AutoPlayAudioOption? value) async {
                            if (value != null) {
                              setState(() => _selectedOption = value);
                              await _settingsService.setAutoPlayAudioOption(
                                value,
                              );
                            }
                          },
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              RadioListTile<AutoPlayAudioOption>(
                                title: Text(ManualLocalizations.getTranslation(context, 'autoPlayAlways')),
                                value: AutoPlayAudioOption.always,
                              ),
                              RadioListTile<AutoPlayAudioOption>(
                                title: Text(ManualLocalizations.getTranslation(context, 'autoPlayHeadphonesOnly')),
                                value: AutoPlayAudioOption.headphonesOnly,
                              ),
                              RadioListTile<AutoPlayAudioOption>(
                                title: Text(ManualLocalizations.getTranslation(context, 'autoPlayOff')),
                                value: AutoPlayAudioOption.off,
                              ),
                            ],
                          ),
                        ),
                      ],
                      const Divider(), // Separator for Theme Mode
                      ListTile(
                        leading: const Icon(Icons.brightness_6), // Theme icon
                        title: Text(appLocalizations?.themeTitle ?? "Theme"),
                      ),
                      Consumer<ThemeProvider>(
                        // Consume ThemeProvider
                        builder: (context, themeProvider, child) {
                          return RadioGroup<ThemeMode>(
                            groupValue: themeProvider.themeMode,
                            onChanged: (ThemeMode? value) {
                              if (value != null) {
                                themeProvider.setThemeMode(value);
                              }
                            },
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                RadioListTile<ThemeMode>(
                                  title: Text(appLocalizations?.systemMode ?? "System"),
                                  value: ThemeMode.system,
                                ),
                                RadioListTile<ThemeMode>(
                                  title: Text(appLocalizations?.lightMode ?? "Light"),
                                  value: ThemeMode.light,
                                ),
                                RadioListTile<ThemeMode>(
                                  title: Text(appLocalizations?.darkMode ?? "Dark"),
                                  value: ThemeMode.dark,
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                      const Divider(), // Separator for Language
                      const LanguageSelector(asSettingsTile: true),
                      const Divider(), // Separator for Terms/Logout/Delete
                      Consumer<AuthProvider>(
                        builder: (context, auth, _) {
                          final profile = auth.userProfile;
                          if (profile == null) return const SizedBox.shrink();
                          final phone = profile.phone?.trim() ?? '';
                          final hasPhone = phone.isNotEmpty;
                          return ListTile(
                            key: const ValueKey('settings-phone-tile'),
                            leading: Icon(
                              hasPhone
                                  ? Icons.verified_outlined
                                  : Icons.phone_android_outlined,
                              color: hasPhone
                                  ? Theme.of(context).colorScheme.primary
                                  : null,
                            ),
                            title: Text(
                              FeatureLabels.text(
                                context,
                                hasPhone
                                    ? 'registeredPhoneTitle'
                                    : 'registerPhoneTitle',
                              ),
                            ),
                            subtitle: Text(
                              hasPhone
                                  ? phone
                                  : FeatureLabels.text(
                                      context,
                                      'registerPhoneSubtitle',
                                    ),
                            ),
                            trailing: hasPhone
                                ? null
                                : const Icon(Icons.chevron_right),
                            onTap: hasPhone || _isDeleting
                                ? null
                                : () async {
                                    if (!DevicePlatform.isMobile) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text(
                                            FeatureLabels.text(
                                              context,
                                              'phoneVerificationMobileOnly',
                                            ),
                                          ),
                                        ),
                                      );
                                      return;
                                    }
                                    final verified = await showDialog<bool>(
                                      context: context,
                                      barrierDismissible: false,
                                      builder: (_) =>
                                          const PhoneVerificationDialog(),
                                    );
                                    if (verified == true && context.mounted) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text(
                                            FeatureLabels.text(
                                              context,
                                              'phoneVerifiedSuccess',
                                            ),
                                          ),
                                        ),
                                      );
                                    }
                                  },
                          );
                        },
                      ),
                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                        child: SocialAccountButtons(linkAccount: true),
                      ),
                      ListTile(
                        leading: const Icon(Icons.share_outlined),
                        title: Text(
                          FeatureLabels.text(context, 'inviteFriendsToLidyTalk'),
                        ),
                        subtitle: Text(
                          FeatureLabels.text(context, 'inviteSubtitle'),
                        ),
                        onTap: () {
                          final user = context.read<AuthProvider>().userProfile;
                          showInviteShareSheet(context, userId: user?.userId);
                        },
                      ),
                      if (DevicePlatform.isMobile)
                        ListTile(
                          leading: const Icon(Icons.star_rate_outlined),
                          title: Text(
                            FeatureLabels.text(context, 'rateLidyTalk'),
                          ),
                          subtitle: Text(
                            FeatureLabels.text(context, 'rateLidyTalkSubtitle'),
                          ),
                          onTap: () => _launchURL(DevicePlatform.storeListingUrl()),
                        ),
                      ListTile(
                        leading: const Icon(Icons.feedback_outlined),
                        title: Text(feedbackLabel(context)),
                        subtitle: const Text('@LIDY'),
                        onTap: () async {
                          final user = context.read<AuthProvider>().userProfile;
                          if (user == null) return;
                          final sent = await showDialog<bool>(
                            context: context,
                            barrierDismissible: false,
                            builder: (_) => FeedbackDialog(senderId: user.id),
                          );
                          if (sent == true && context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                              content: Text('${feedbackLabel(context)} · @LIDY ✓'),
                            ));
                          }
                        },
                      ),
                      // Add Terms of Service ListTile
                      ValueListenableBuilder<bool>(
                        valueListenable: MobileAdsService.privacyOptionsRequired,
                        builder: (context, required, _) {
                          if (!required) return const SizedBox.shrink();
                          return ListTile(
                            leading: const Icon(Icons.privacy_tip_outlined),
                            title: Text(
                              FeatureLabels.text(context, 'adPrivacyOptions'),
                            ),
                            onTap: _isDeleting
                                ? null
                                : () => MobileAdsService.showPrivacyOptionsForm(),
                          );
                        },
                      ),
                      ListTile(
                        leading: const Icon(
                          Icons.description_outlined,
                        ), // Document icon
                        title: Text(ManualLocalizations.getTranslation(context, 'termsOfService')),
                        onTap: () => _launchURL(
                          AppConfig.termsOfServiceUrlForLocale(
                            Localizations.localeOf(context).languageCode,
                          ),
                        ),
                      ),
                      ListTile(
                        leading: const Icon(Icons.privacy_tip_outlined),
                        title: Text(
                          SubscriptionLabels.text(context, 'proPrivacyLink'),
                        ),
                        onTap: () => _launchURL(
                          AppConfig.privacyPolicyUrlForLocale(
                            Localizations.localeOf(context).languageCode,
                          ),
                        ),
                      ),
                      ListTile(
                        leading: const Icon(Icons.lock_reset),
                        title: Text(FeatureLabels.text(context, 'changePassword')),
                        onTap: _isDeleting
                            ? null
                            : () async {
                                final changed = await showDialog<bool>(
                                  context: context,
                                  barrierDismissible: false,
                                  builder: (_) => const ChangePasswordDialog(),
                                );
                                if (changed == true && context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        FeatureLabels.text(
                                          context,
                                          'passwordChangedSuccess',
                                        ),
                                      ),
                                    ),
                                  );
                                }
                              },
                      ),
                      ListTile(
                        leading: const Icon(Icons.logout),
                        title: Text(appLocalizations?.logout ?? "Logout"),
                        onTap:
                            _isDeleting
                                ? null
                                : () async {
                                  // Disable while deleting
                                  // Show confirmation dialog for logout
                                  final confirm = await showDialog<bool>(
                                    context: context,
                                    builder:
                                        (context) => AlertDialog(
                                          title: Text(appLocalizations?.logout ?? "Logout"),
                                          content: Text(
                                            appLocalizations?.logoutConfirmation ?? "Are you sure you want to logout?",
                                          ),
                                          actions: [
                                            TextButton(
                                              onPressed:
                                                  () => Navigator.of(
                                                    context,
                                                  ).pop(false),
                                              child: Text(appLocalizations?.cancel ?? "Cancel"),
                                            ),
                                            TextButton(
                                              onPressed:
                                                  () => Navigator.of(
                                                    context,
                                                  ).pop(true),
                                              child: Text(appLocalizations?.logout ?? "Logout"),
                                            ),
                                          ],
                                        ),
                                  );

                                  if (confirm == true) {
                                    // Attempt logout regardless of potential internal errors during cleanup
                                    await authProvider.logout();

                                    // Always navigate to login screen after logout attempt, even if errors occurred internally
                                    // Ensure widget is still mounted before navigating
                                    if (context.mounted) {
                                      Navigator.of(
                                        context,
                                      ).pushNamedAndRemoveUntil(
                                        '/login',
                                        (route) => false,
                                      );
                                    }
                                    // Removed the catch block that showed the SnackBar
                                  }
                                },
                      ),
                      ListTile(
                        leading: Icon(
                          Icons.delete_forever,
                          color: Theme.of(context).colorScheme.error,
                        ),
                        title: Text(
                          appLocalizations?.delete ?? "Delete Account",
                          style: TextStyle(
                            color: _isDeleting
                                ? Theme.of(context).colorScheme.onSurfaceVariant
                                : Theme.of(context).colorScheme.error,
                          ), // Dim if deleting
                        ),
                        onTap:
                            _isDeleting
                                ? null
                                : _handleDeleteAccount, // Call handler, disable if deleting
                      ),
                    ],
                  ),
                    ),
                  ),
                  // Loading Indicator Overlay
                  if (_isDeleting)
                    Container(
                      color: Theme.of(context).colorScheme.scrim.withAlpha(128),
                      child: const Center(child: CircularProgressIndicator()),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Helper function to launch URLs
  Widget _buildProCard(BuildContext context) {
    SubscriptionProvider? subscription;
    try {
      subscription = context.watch<SubscriptionProvider>();
    } catch (_) {
      return const SizedBox.shrink();
    }
    final isPro = subscription.isPro;
    final colors = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final expiresAt = subscription.proExpiresAt;
    String subtitle = SubscriptionLabels.text(context, 'proSubtitle');
    if (isPro && expiresAt != null && expiresAt.length >= 10) {
      subtitle = SubscriptionLabels.text(
        context,
        'proExpiresOn',
        args: {'date': expiresAt.substring(0, 10)},
      );
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
      child: Material(
        color: isPro ? colors.secondaryContainer.withAlpha(140) : colors.primaryContainer.withAlpha(130),
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () => ProUpgradeSheet.show(context),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                CircleAvatar(
                  backgroundColor: colors.primary,
                  foregroundColor: colors.onPrimary,
                  child: const Icon(Icons.workspace_premium_rounded),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            SubscriptionLabels.text(context, 'proTitle'),
                            style: textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: isPro ? colors.primary : colors.tertiary,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              SubscriptionLabels.text(
                                context,
                                isPro ? 'proActiveBadge' : 'proTrialBadge',
                              ),
                              style: textTheme.labelSmall?.copyWith(
                                color: isPro ? colors.onPrimary : colors.onTertiary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text(
                        subtitle,
                        style: textTheme.bodySmall?.copyWith(
                          color: colors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildAutoTranslateTile(BuildContext context) {
    SubscriptionProvider? subscription;
    try {
      subscription = context.watch<SubscriptionProvider>();
    } catch (_) {
      return const SizedBox.shrink();
    }
    final isPro = subscription.isPro;
    final enabled = isPro && subscription.autoTranslateEnabled;

    return SwitchListTile(
      secondary: const Icon(Icons.auto_awesome),
      title: Text(SubscriptionLabels.text(context, 'proAutoTranslateTitle')),
      subtitle: Text(
        SubscriptionLabels.text(
          context,
          isPro ? 'proAutoTranslateUnlocked' : 'proAutoTranslateSubtitle',
        ),
      ),
      value: enabled,
      onChanged: (value) async {
        if (!isPro) {
          await ProUpgradeSheet.show(context);
          return;
        }
        await subscription!.setAutoTranslate(value);
      },
    );
  }

  Future<void> _launchURL(String urlString) async {
    final Uri url = Uri.parse(urlString);
    if (!await launchUrl(url, mode: LaunchMode.externalApplication)) {
      // Fallback or error message if URL can't be launched
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(ManualLocalizations.getTranslation(context, 'couldNotLaunchUrl', args: {'url': urlString}))));
      }
      if (kDebugMode) {
        debugPrint('Could not launch $urlString');
      }
    }
  }
}
