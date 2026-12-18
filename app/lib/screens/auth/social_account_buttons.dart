import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart' as fb;
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:provider/provider.dart';
import 'package:lidytalk/config/app_navigation.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:flutter/services.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/services/desktop_social_auth.dart';
import 'package:lidytalk/services/hive_service.dart';
import 'package:lidytalk/utils/device_platform.dart';
import 'package:lidytalk/utils/feature_labels.dart';

class SocialAccountButtons extends StatefulWidget {
  const SocialAccountButtons({super.key, this.linkAccount = false});
  final bool linkAccount;
  @override
  State<SocialAccountButtons> createState() => _SocialAccountButtonsState();
}

class _SocialAccountButtonsState extends State<SocialAccountButtons> {
  static Future<void>? googleInitialization;
  bool busy = false;

  Future<String> authenticate(bool apple) async {
    if (DevicePlatform.isWindows || (DevicePlatform.isMacOS && apple)) {
      return DesktopSocialAuth.authenticate(apple: apple);
    }

    final fb.UserCredential result;
    if (apple) {
      result = await fb.FirebaseAuth.instance.signInWithProvider(
        fb.AppleAuthProvider()..addScope('email'),
      );
    } else {
      try {
        final google = GoogleSignIn.instance;
        await (googleInitialization ??= google.initialize());
        final account = await google.authenticate();
        result = await fb.FirebaseAuth.instance.signInWithCredential(
          fb.GoogleAuthProvider.credential(
            idToken: account.authentication.idToken,
          ),
        );
      } on MissingPluginException {
        if (DevicePlatform.isDesktop) {
          return DesktopSocialAuth.authenticate(apple: false);
        }
        rethrow;
      } on UnimplementedError {
        if (DevicePlatform.isDesktop) {
          return DesktopSocialAuth.authenticate(apple: false);
        }
        rethrow;
      }
    }
    final token = await result.user?.getIdToken();
    if (token == null) throw StateError('Missing Firebase ID token');
    return token;
  }

  Future<void> start(bool apple) async {
    if (busy) return;
    final strings = AppLocalizations.of(context)!;
    final auth = context.read<AuthProvider>();
    setState(() => busy = true);
    void message(String text) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(text)));
      }
    }

    try {
      final token = await authenticate(apple);
      if (!mounted) return;
      final data = <String, dynamic>{
        'idToken': token,
        'deviceType': DevicePlatform.currentDeviceType(),
      };
      final dio = auth.authService.dio;
      if (widget.linkAccount) {
        final validToken = await auth.authService.getValidAccessToken();
        if (!mounted) return;
        if (validToken == null) {
          message(FeatureLabels.text(context, 'sessionExpiredRelogin'));
          return;
        }
        await dio.post('/auth/social/link', data: {'idToken': token});
        await auth.markSocialLinked(apple: apple);
        message(strings.socialLinked);
        return;
      }
      var result = await dio.post('/auth/social', data: data);
      if (result.data['profileRequired'] == true) {
        if (!mounted) return;
        final profile = await showDialog<Map<String, String>>(
          context: context,
          builder: (_) => const _SocialProfileDialog(),
        );
        if (profile == null || !mounted) return;
        result = await dio.post('/auth/social', data: {...data, ...profile});
      }
      await HiveService().saveTokens(
        result.data['accessToken'] as String,
        result.data['refreshToken'] as String,
      );
      await auth.completeSession();
      if (mounted) Navigator.of(context).pushReplacementNamed('/main');
    } on DesktopAuthCancelledException {
      // User dismissed browser sign-in flow intentionally.
    } on GoogleSignInException catch (error) {
      if (error.code != GoogleSignInExceptionCode.canceled) {
        message(strings.socialUnavailable);
      }
    } on fb.FirebaseAuthException catch (error) {
      if (!{
        'canceled',
        'web-context-cancelled',
        'popup-closed-by-user',
      }.contains(error.code)) {
        message(strings.socialUnavailable);
      }
    } on DioException catch (error) {
      if (!mounted) return;
      final body = error.response?.data;
      final code = body is Map ? body['message'] : null;
      message(switch (code) {
        'LINK_EXISTING_ACCOUNT' => strings.socialExisting,
        'IDENTITY_ALREADY_LINKED' => strings.socialTaken,
        'PROFILE_TAKEN' => strings.socialProfileTaken,
        'RECENT_SIGN_IN_REQUIRED' =>
          FeatureLabels.text(context, 'socialRecentSignInRequired'),
        'VERIFIED_EMAIL_REQUIRED' =>
          FeatureLabels.text(context, 'socialVerifiedEmailRequired'),
        'INVALID_NICKNAME' =>
          FeatureLabels.text(context, 'socialInvalidNickname'),
        _ =>
          error.response == null
              ? strings.networkError
              : strings.socialUnavailable,
      });
    } catch (_) {
      message(strings.socialUnavailable);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context)!;
    final colors = Theme.of(context).colorScheme;
    final linkedState = widget.linkAccount
        ? context.select<AuthProvider, ({bool google, bool apple})>(
            (auth) => (
              google: auth.userProfile?.isGoogleLinked ?? false,
              apple: auth.userProfile?.isAppleLinked ?? false,
            ),
          )
        : (google: false, apple: false);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final apple in [false, true]) ...[
          if (apple) const SizedBox(height: 8),
          Builder(
            builder: (context) {
              final linked = apple ? linkedState.apple : linkedState.google;
              final label = apple
                  ? (widget.linkAccount
                        ? (linked
                              ? FeatureLabels.text(context, 'appleLinked')
                              : s.linkApple)
                        : s.continueApple)
                  : (widget.linkAccount
                        ? (linked
                              ? FeatureLabels.text(context, 'googleLinked')
                              : s.linkGoogle)
                        : s.continueGoogle);

              return OutlinedButton(
                onPressed: (busy || linked) ? null : () => start(apple),
                style: OutlinedButton.styleFrom(
                  backgroundColor: linked
                      ? colors.surfaceContainerHighest
                      : (apple ? Colors.black : Colors.white),
                  foregroundColor: linked
                      ? colors.onSurface
                      : (apple ? Colors.white : const Color(0xff1f1f1f)),
                  disabledBackgroundColor: linked
                      ? colors.surfaceContainerHighest
                      : (apple ? Colors.black : Colors.white),
                  disabledForegroundColor:
                      linked ? colors.onSurface : Colors.grey,
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  side: BorderSide(
                    color: linked
                        ? colors.outlineVariant
                        : (apple &&
                                  Theme.of(context).brightness ==
                                      Brightness.light
                              ? Colors.black
                              : const Color(0xff747775)),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ExcludeSemantics(
                      child: Image.asset(
                        apple
                            ? 'assets/auth/apple.png'
                            : 'assets/auth/google.png',
                        width: 20,
                        height: 20,
                        fit: BoxFit.contain,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Flexible(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    if (linked) ...[
                      const SizedBox(width: 8),
                      Icon(
                        Icons.check_circle,
                        size: 18,
                        color: colors.primary,
                      ),
                    ],
                  ],
                ),
              );
            },
          ),
        ],
      ],
    );
  }
}

class _SocialProfileDialog extends StatefulWidget {
  const _SocialProfileDialog();
  @override
  State<_SocialProfileDialog> createState() => _SocialProfileDialogState();
}

class _SocialProfileDialogState extends State<_SocialProfileDialog> {
  String nickname = '', userId = '';
  late final TextEditingController _invitedByController = TextEditingController(
    text: pendingInviteUserId?.trim() ?? '',
  );

  @override
  void dispose() {
    _invitedByController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context)!;
    final cleanInviter = _invitedByController.text
        .trim()
        .replaceFirst(RegExp(r'^@+'), '');
    final inviterValid =
        cleanInviter.isEmpty ||
        RegExp(r'^[A-Za-z0-9._-]{2,30}$').hasMatch(cleanInviter);
    return AlertDialog(
      title: Text(s.signupButton),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            maxLength: 30,
            decoration: InputDecoration(labelText: s.nickname),
            onChanged: (v) => setState(() => nickname = v.trim()),
          ),
          TextField(
            maxLength: 30,
            decoration: InputDecoration(labelText: s.userIdLabel),
            onChanged: (v) => setState(() => userId = v.trim()),
          ),
          TextField(
            controller: _invitedByController,
            maxLength: 32,
            decoration: InputDecoration(
              labelText: FeatureLabels.text(context, 'invitedByLabel'),
              helperText: FeatureLabels.text(context, 'invitedByHelper'),
              helperMaxLines: 2,
              counterText: '',
            ),
            onChanged: (_) => setState(() {}),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(s.cancel),
        ),
        FilledButton(
          onPressed:
              nickname.length >= 2 &&
                  RegExp(r'^[A-Za-z0-9._-]{3,30}$').hasMatch(userId) &&
                  inviterValid
              ? () => Navigator.pop(context, {
                  'nickname': nickname,
                  'userId': userId,
                  if (cleanInviter.isNotEmpty) 'invitedBy': cleanInviter,
                })
              : null,
          child: Text(s.signupButton),
        ),
      ],
    );
  }
}
