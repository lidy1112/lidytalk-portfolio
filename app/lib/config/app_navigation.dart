import 'dart:async';
import 'package:flutter/material.dart';

/// Root navigator key used by services/providers (e.g., forced logout redirects).
final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

/// Pending referrer `@userId` captured from an incoming `/invite?by=...` deep link.
String? pendingInviteUserId;

final StreamController<String> inviteDeepLinkController =
    StreamController<String>.broadcast();
