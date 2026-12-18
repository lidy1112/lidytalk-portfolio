import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_bn.dart';
import 'app_localizations_cs.dart';
import 'app_localizations_da.dart';
import 'app_localizations_de.dart';
import 'app_localizations_el.dart';
import 'app_localizations_en.dart';
import 'app_localizations_es.dart';
import 'app_localizations_fa.dart';
import 'app_localizations_fi.dart';
import 'app_localizations_fil.dart';
import 'app_localizations_fr.dart';
import 'app_localizations_he.dart';
import 'app_localizations_hi.dart';
import 'app_localizations_hr.dart';
import 'app_localizations_hu.dart';
import 'app_localizations_id.dart';
import 'app_localizations_it.dart';
import 'app_localizations_ja.dart';
import 'app_localizations_ko.dart';
import 'app_localizations_ms.dart';
import 'app_localizations_nl.dart';
import 'app_localizations_no.dart';
import 'app_localizations_pl.dart';
import 'app_localizations_pt.dart';
import 'app_localizations_ro.dart';
import 'app_localizations_ru.dart';
import 'app_localizations_sk.dart';
import 'app_localizations_sv.dart';
import 'app_localizations_ta.dart';
import 'app_localizations_th.dart';
import 'app_localizations_tr.dart';
import 'app_localizations_uk.dart';
import 'app_localizations_ur.dart';
import 'app_localizations_vi.dart';
import 'app_localizations_zh.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations? of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('bn'),
    Locale('cs'),
    Locale('da'),
    Locale('de'),
    Locale('el'),
    Locale('en'),
    Locale('es'),
    Locale('fa'),
    Locale('fi'),
    Locale('fil'),
    Locale('fr'),
    Locale('he'),
    Locale('hi'),
    Locale('hr'),
    Locale('hu'),
    Locale('id'),
    Locale('it'),
    Locale('ja'),
    Locale('ko'),
    Locale('ms'),
    Locale('nl'),
    Locale('no'),
    Locale('pl'),
    Locale('pt'),
    Locale('pt', 'BR'),
    Locale('ro'),
    Locale('ru'),
    Locale('sk'),
    Locale('sv'),
    Locale('ta'),
    Locale('th'),
    Locale('tr'),
    Locale('uk'),
    Locale('ur'),
    Locale('vi'),
    Locale('zh'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'LidyTalk'**
  String get appTitle;

  /// No description provided for @loginTitle.
  ///
  /// In en, this message translates to:
  /// **'Login'**
  String get loginTitle;

  /// No description provided for @signupTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign Up'**
  String get signupTitle;

  /// No description provided for @emailHint.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get emailHint;

  /// No description provided for @passwordHint.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get passwordHint;

  /// No description provided for @nameHint.
  ///
  /// In en, this message translates to:
  /// **'Full Name'**
  String get nameHint;

  /// No description provided for @confirmPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'Confirm Password'**
  String get confirmPasswordHint;

  /// No description provided for @loginButton.
  ///
  /// In en, this message translates to:
  /// **'Login'**
  String get loginButton;

  /// No description provided for @signupButton.
  ///
  /// In en, this message translates to:
  /// **'Sign Up'**
  String get signupButton;

  /// No description provided for @forgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot Password?'**
  String get forgotPassword;

  /// No description provided for @noAccount.
  ///
  /// In en, this message translates to:
  /// **'Don\'t have an account?'**
  String get noAccount;

  /// No description provided for @hasAccount.
  ///
  /// In en, this message translates to:
  /// **'Already have an account?'**
  String get hasAccount;

  /// No description provided for @verifyEmail.
  ///
  /// In en, this message translates to:
  /// **'Check Your Email'**
  String get verifyEmail;

  /// No description provided for @verifyPhone.
  ///
  /// In en, this message translates to:
  /// **'Verify Phone Number'**
  String get verifyPhone;

  /// No description provided for @enterDetails.
  ///
  /// In en, this message translates to:
  /// **'Enter Your Details'**
  String get enterDetails;

  /// No description provided for @registrationComplete.
  ///
  /// In en, this message translates to:
  /// **'Registration Complete'**
  String get registrationComplete;

  /// No description provided for @rememberEmail.
  ///
  /// In en, this message translates to:
  /// **'Remember Email'**
  String get rememberEmail;

  /// No description provided for @enterEmailPrompt.
  ///
  /// In en, this message translates to:
  /// **'Please enter your email address to receive a verification link.'**
  String get enterEmailPrompt;

  /// No description provided for @validEmailRequired.
  ///
  /// In en, this message translates to:
  /// **'Please enter a valid email'**
  String get validEmailRequired;

  /// No description provided for @sendVerificationEmail.
  ///
  /// In en, this message translates to:
  /// **'Send Verification Email'**
  String get sendVerificationEmail;

  /// No description provided for @emailVerificationSent.
  ///
  /// In en, this message translates to:
  /// **'A verification link has been sent to {email}. Please check your inbox (and spam folder) and click the link.'**
  String emailVerificationSent(String email);

  /// No description provided for @clickLinkThenButton.
  ///
  /// In en, this message translates to:
  /// **'Once you have clicked the link, press the button below.'**
  String get clickLinkThenButton;

  /// No description provided for @emailVerified.
  ///
  /// In en, this message translates to:
  /// **'I Have Verified My Email'**
  String get emailVerified;

  /// No description provided for @resendVerificationEmail.
  ///
  /// In en, this message translates to:
  /// **'Resend Verification Email'**
  String get resendVerificationEmail;

  /// No description provided for @enterPhonePrompt.
  ///
  /// In en, this message translates to:
  /// **'Please enter your phone number to receive a verification code.'**
  String get enterPhonePrompt;

  /// No description provided for @phoneNumber.
  ///
  /// In en, this message translates to:
  /// **'Phone Number'**
  String get phoneNumber;

  /// No description provided for @sendVerificationCode.
  ///
  /// In en, this message translates to:
  /// **'Send Verification Code'**
  String get sendVerificationCode;

  /// No description provided for @enterCodeSentToPhone.
  ///
  /// In en, this message translates to:
  /// **'Enter the code sent to your phone:'**
  String get enterCodeSentToPhone;

  /// No description provided for @verificationCode.
  ///
  /// In en, this message translates to:
  /// **'Verification Code (OTP)'**
  String get verificationCode;

  /// No description provided for @enter6DigitCode.
  ///
  /// In en, this message translates to:
  /// **'Please enter the 6-digit code'**
  String get enter6DigitCode;

  /// No description provided for @enterYourDetails.
  ///
  /// In en, this message translates to:
  /// **'Finally, please enter your details.'**
  String get enterYourDetails;

  /// No description provided for @nameOptional.
  ///
  /// In en, this message translates to:
  /// **'Name (Optional)'**
  String get nameOptional;

  /// No description provided for @nickname.
  ///
  /// In en, this message translates to:
  /// **'Nickname'**
  String get nickname;

  /// No description provided for @nicknameRequired.
  ///
  /// In en, this message translates to:
  /// **'Please enter a nickname'**
  String get nicknameRequired;

  /// No description provided for @passwordRequired.
  ///
  /// In en, this message translates to:
  /// **'Please enter a password'**
  String get passwordRequired;

  /// No description provided for @passwordRequirements.
  ///
  /// In en, this message translates to:
  /// **'Password does not meet all requirements'**
  String get passwordRequirements;

  /// No description provided for @confirmPasswordRequired.
  ///
  /// In en, this message translates to:
  /// **'Please confirm your password'**
  String get confirmPasswordRequired;

  /// No description provided for @passwordsDoNotMatch.
  ///
  /// In en, this message translates to:
  /// **'Passwords do not match'**
  String get passwordsDoNotMatch;

  /// No description provided for @register.
  ///
  /// In en, this message translates to:
  /// **'Register'**
  String get register;

  /// No description provided for @atLeast8Chars.
  ///
  /// In en, this message translates to:
  /// **'At least 8 characters'**
  String get atLeast8Chars;

  /// No description provided for @containsLowercase.
  ///
  /// In en, this message translates to:
  /// **'Contains a lowercase letter'**
  String get containsLowercase;

  /// No description provided for @containsNumber.
  ///
  /// In en, this message translates to:
  /// **'Contains a number'**
  String get containsNumber;

  /// No description provided for @registrationSuccessful.
  ///
  /// In en, this message translates to:
  /// **'Registration Successful!'**
  String get registrationSuccessful;

  /// No description provided for @goToLogin.
  ///
  /// In en, this message translates to:
  /// **'Go to Login'**
  String get goToLogin;

  /// No description provided for @delete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get delete;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @deleteConfirmation.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to delete this item?'**
  String get deleteConfirmation;

  /// No description provided for @settingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settingsTitle;

  /// No description provided for @profileTitle.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get profileTitle;

  /// No description provided for @friendsTitle.
  ///
  /// In en, this message translates to:
  /// **'Friends'**
  String get friendsTitle;

  /// No description provided for @chatsTitle.
  ///
  /// In en, this message translates to:
  /// **'Chats'**
  String get chatsTitle;

  /// No description provided for @notificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notificationsTitle;

  /// No description provided for @themeTitle.
  ///
  /// In en, this message translates to:
  /// **'Theme'**
  String get themeTitle;

  /// No description provided for @darkMode.
  ///
  /// In en, this message translates to:
  /// **'Dark Mode'**
  String get darkMode;

  /// No description provided for @lightMode.
  ///
  /// In en, this message translates to:
  /// **'Light Mode'**
  String get lightMode;

  /// No description provided for @systemMode.
  ///
  /// In en, this message translates to:
  /// **'System Mode'**
  String get systemMode;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @logout.
  ///
  /// In en, this message translates to:
  /// **'Logout'**
  String get logout;

  /// No description provided for @send.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get send;

  /// No description provided for @typing.
  ///
  /// In en, this message translates to:
  /// **'typing...'**
  String get typing;

  /// No description provided for @online.
  ///
  /// In en, this message translates to:
  /// **'Online'**
  String get online;

  /// No description provided for @offline.
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get offline;

  /// No description provided for @inviteFriends.
  ///
  /// In en, this message translates to:
  /// **'Invite Friends'**
  String get inviteFriends;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Search...'**
  String get searchHint;

  /// No description provided for @noMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get noMessages;

  /// No description provided for @noFriends.
  ///
  /// In en, this message translates to:
  /// **'No friends yet'**
  String get noFriends;

  /// No description provided for @addFriend.
  ///
  /// In en, this message translates to:
  /// **'Add Friend'**
  String get addFriend;

  /// No description provided for @removeFriend.
  ///
  /// In en, this message translates to:
  /// **'Remove Friend'**
  String get removeFriend;

  /// No description provided for @confirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get confirm;

  /// No description provided for @deleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete Account'**
  String get deleteAccount;

  /// No description provided for @edit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get edit;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @error.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get error;

  /// No description provided for @success.
  ///
  /// In en, this message translates to:
  /// **'Success'**
  String get success;

  /// No description provided for @loading.
  ///
  /// In en, this message translates to:
  /// **'Loading...'**
  String get loading;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get retry;

  /// No description provided for @ok.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get ok;

  /// No description provided for @logoutConfirmation.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to log out?'**
  String get logoutConfirmation;

  /// No description provided for @deleteAccountConfirmation.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to permanently delete your account? This action cannot be undone.'**
  String get deleteAccountConfirmation;

  /// No description provided for @done.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get done;

  /// No description provided for @selectFriends.
  ///
  /// In en, this message translates to:
  /// **'Select Friends'**
  String get selectFriends;

  /// No description provided for @noFriendsToInvite.
  ///
  /// In en, this message translates to:
  /// **'No friends available to invite'**
  String get noFriendsToInvite;

  /// No description provided for @currentParticipants.
  ///
  /// In en, this message translates to:
  /// **'Current Participants'**
  String get currentParticipants;

  /// No description provided for @favoritesHeader.
  ///
  /// In en, this message translates to:
  /// **'Favorites'**
  String get favoritesHeader;

  /// No description provided for @friendsHeader.
  ///
  /// In en, this message translates to:
  /// **'Friends'**
  String get friendsHeader;

  /// No description provided for @videoCall.
  ///
  /// In en, this message translates to:
  /// **'Video Call'**
  String get videoCall;

  /// No description provided for @startChat.
  ///
  /// In en, this message translates to:
  /// **'Start Chat'**
  String get startChat;

  /// No description provided for @favorite.
  ///
  /// In en, this message translates to:
  /// **'Favorite'**
  String get favorite;

  /// No description provided for @block.
  ///
  /// In en, this message translates to:
  /// **'Block'**
  String get block;

  /// No description provided for @unblock.
  ///
  /// In en, this message translates to:
  /// **'Unblock'**
  String get unblock;

  /// No description provided for @deleteFriend.
  ///
  /// In en, this message translates to:
  /// **'Delete Friend'**
  String get deleteFriend;

  /// No description provided for @deleteFriendConfirmation.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to delete {name}?'**
  String deleteFriendConfirmation(String name);

  /// No description provided for @friendDeletedSuccess.
  ///
  /// In en, this message translates to:
  /// **'Friend deleted successfully.'**
  String get friendDeletedSuccess;

  /// No description provided for @failedToDeleteFriend.
  ///
  /// In en, this message translates to:
  /// **'Failed to delete friend.'**
  String get failedToDeleteFriend;

  /// No description provided for @failedToUpdateFavorite.
  ///
  /// In en, this message translates to:
  /// **'Failed to update favorite status.'**
  String get failedToUpdateFavorite;

  /// No description provided for @failedToUpdateBlock.
  ///
  /// In en, this message translates to:
  /// **'Failed to update block status.'**
  String get failedToUpdateBlock;

  /// No description provided for @addFriendImplementation.
  ///
  /// In en, this message translates to:
  /// **'Add friend functionality will be implemented here'**
  String get addFriendImplementation;

  /// No description provided for @noFriendsYet.
  ///
  /// In en, this message translates to:
  /// **'No friends yet. Add some!'**
  String get noFriendsYet;

  /// No description provided for @noFriendsFoundForSearch.
  ///
  /// In en, this message translates to:
  /// **'No friends found for your search.'**
  String get noFriendsFoundForSearch;

  /// No description provided for @searchFriends.
  ///
  /// In en, this message translates to:
  /// **'Search friends...'**
  String get searchFriends;

  /// No description provided for @contactsPermissionDenied.
  ///
  /// In en, this message translates to:
  /// **'Contacts permission denied.'**
  String get contactsPermissionDenied;

  /// No description provided for @failedToLoadFriends.
  ///
  /// In en, this message translates to:
  /// **'Failed to load friends: {error}'**
  String failedToLoadFriends(String error);

  /// No description provided for @registrationFailed.
  ///
  /// In en, this message translates to:
  /// **'Registration failed. Please check details and try again.'**
  String get registrationFailed;

  /// No description provided for @loginFailed.
  ///
  /// In en, this message translates to:
  /// **'Login failed. Please check your email and password.'**
  String get loginFailed;

  /// No description provided for @emailNotVerified.
  ///
  /// In en, this message translates to:
  /// **'Email not verified. Please check your inbox and verify your email.'**
  String get emailNotVerified;

  /// No description provided for @invalidCredentials.
  ///
  /// In en, this message translates to:
  /// **'Invalid email or password.'**
  String get invalidCredentials;

  /// No description provided for @weakPassword.
  ///
  /// In en, this message translates to:
  /// **'Password is too weak. Please use a stronger password.'**
  String get weakPassword;

  /// No description provided for @emailAlreadyInUse.
  ///
  /// In en, this message translates to:
  /// **'The email address is already in use by another account.'**
  String get emailAlreadyInUse;

  /// No description provided for @userNotFound.
  ///
  /// In en, this message translates to:
  /// **'User not found. Please check your email or sign up.'**
  String get userNotFound;

  /// No description provided for @networkError.
  ///
  /// In en, this message translates to:
  /// **'Network error. Please check your connection and try again.'**
  String get networkError;

  /// No description provided for @authError.
  ///
  /// In en, this message translates to:
  /// **'An error occurred during authentication: {error}'**
  String authError(String error);

  /// No description provided for @inviteFriendsSuccess.
  ///
  /// In en, this message translates to:
  /// **'Friends invited successfully!'**
  String get inviteFriendsSuccess;

  /// No description provided for @failedToInviteFriends.
  ///
  /// In en, this message translates to:
  /// **'Failed to invite friends.'**
  String get failedToInviteFriends;

  /// No description provided for @passwordResetEmailSent.
  ///
  /// In en, this message translates to:
  /// **'Password reset email sent (if account exists).'**
  String get passwordResetEmailSent;

  /// No description provided for @passwordResetEmailFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to send password reset email.'**
  String get passwordResetEmailFailed;

  /// No description provided for @accountDeletedLogoutFailed.
  ///
  /// In en, this message translates to:
  /// **'Account deleted, but logout failed: {error}'**
  String accountDeletedLogoutFailed(String error);

  /// No description provided for @failedToDeleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Failed to delete account. Please try again.'**
  String get failedToDeleteAccount;

  /// No description provided for @errorDeletingAccount.
  ///
  /// In en, this message translates to:
  /// **'Error deleting account: {error}'**
  String errorDeletingAccount(String error);

  /// No description provided for @autoPlayAudioMessages.
  ///
  /// In en, this message translates to:
  /// **'Auto-play Audio Messages'**
  String get autoPlayAudioMessages;

  /// No description provided for @autoPlayAlways.
  ///
  /// In en, this message translates to:
  /// **'Always'**
  String get autoPlayAlways;

  /// No description provided for @autoPlayHeadphonesOnly.
  ///
  /// In en, this message translates to:
  /// **'Headphones/Bluetooth Only'**
  String get autoPlayHeadphonesOnly;

  /// No description provided for @autoPlayOff.
  ///
  /// In en, this message translates to:
  /// **'Off'**
  String get autoPlayOff;

  /// No description provided for @termsOfService.
  ///
  /// In en, this message translates to:
  /// **'Terms of Service'**
  String get termsOfService;

  /// No description provided for @couldNotLaunchUrl.
  ///
  /// In en, this message translates to:
  /// **'Could not launch {url}'**
  String couldNotLaunchUrl(String url);

  /// No description provided for @englishLanguage.
  ///
  /// In en, this message translates to:
  /// **'English'**
  String get englishLanguage;

  /// No description provided for @koreanLanguage.
  ///
  /// In en, this message translates to:
  /// **'한국어'**
  String get koreanLanguage;

  /// No description provided for @userIdNotFound.
  ///
  /// In en, this message translates to:
  /// **'User ID not found. Cannot start chat.'**
  String get userIdNotFound;

  /// No description provided for @failedToCreateChatroom.
  ///
  /// In en, this message translates to:
  /// **'Failed to create or get chatroom.'**
  String get failedToCreateChatroom;

  /// No description provided for @errorStartingChat.
  ///
  /// In en, this message translates to:
  /// **'Error starting chat: {error}'**
  String errorStartingChat(String error);

  /// No description provided for @failedToOpenContacts.
  ///
  /// In en, this message translates to:
  /// **'Failed to open add from contacts: {error}'**
  String failedToOpenContacts(String error);

  /// No description provided for @unknown.
  ///
  /// In en, this message translates to:
  /// **'Unknown'**
  String get unknown;

  /// No description provided for @yesterday.
  ///
  /// In en, this message translates to:
  /// **'Yesterday'**
  String get yesterday;

  /// No description provided for @noChatsYet.
  ///
  /// In en, this message translates to:
  /// **'No chats yet.'**
  String get noChatsYet;

  /// No description provided for @noMessagesYet.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get noMessagesYet;

  /// No description provided for @errorLoadingChats.
  ///
  /// In en, this message translates to:
  /// **'Error loading chats: {error}'**
  String errorLoadingChats(String error);

  /// No description provided for @failedToConnectChat.
  ///
  /// In en, this message translates to:
  /// **'Failed to connect to chat service. Please try again.'**
  String get failedToConnectChat;

  /// No description provided for @couldNotEstablishConnection.
  ///
  /// In en, this message translates to:
  /// **'Could not establish chat connection.'**
  String get couldNotEstablishConnection;

  /// No description provided for @emptyChat.
  ///
  /// In en, this message translates to:
  /// **'Empty Chat'**
  String get emptyChat;

  /// No description provided for @groupChat.
  ///
  /// In en, this message translates to:
  /// **'Group Chat'**
  String get groupChat;

  /// No description provided for @chatUser.
  ///
  /// In en, this message translates to:
  /// **'Chat User'**
  String get chatUser;

  /// No description provided for @addFriendsFromContacts.
  ///
  /// In en, this message translates to:
  /// **'Add Friends from Contacts'**
  String get addFriendsFromContacts;

  /// No description provided for @selectAll.
  ///
  /// In en, this message translates to:
  /// **'Select All'**
  String get selectAll;

  /// No description provided for @deselectAll.
  ///
  /// In en, this message translates to:
  /// **'Deselect All'**
  String get deselectAll;

  /// No description provided for @contactHasNoPhoneNumber.
  ///
  /// In en, this message translates to:
  /// **'Contact has no phone number.'**
  String get contactHasNoPhoneNumber;

  /// No description provided for @permissionDeniedCannotLoadContacts.
  ///
  /// In en, this message translates to:
  /// **'Permission denied. Cannot load contacts.'**
  String get permissionDeniedCannotLoadContacts;

  /// No description provided for @failedToLoadContacts.
  ///
  /// In en, this message translates to:
  /// **'Failed to load contacts: {error}'**
  String failedToLoadContacts(String error);

  /// No description provided for @noContactsFound.
  ///
  /// In en, this message translates to:
  /// **'No contacts found on your device.'**
  String get noContactsFound;

  /// No description provided for @loadingContacts.
  ///
  /// In en, this message translates to:
  /// **'Loading contacts...'**
  String get loadingContacts;

  /// No description provided for @noPhoneNumber.
  ///
  /// In en, this message translates to:
  /// **'No phone number'**
  String get noPhoneNumber;

  /// No description provided for @pleaseSelectContactsToAdd.
  ///
  /// In en, this message translates to:
  /// **'Please select contacts to add.'**
  String get pleaseSelectContactsToAdd;

  /// No description provided for @selectedContactsNoValidPhones.
  ///
  /// In en, this message translates to:
  /// **'Selected contacts have no valid phone numbers.'**
  String get selectedContactsNoValidPhones;

  /// No description provided for @authErrorPleaseLoginAgain.
  ///
  /// In en, this message translates to:
  /// **'Authentication error. Please log in again.'**
  String get authErrorPleaseLoginAgain;

  /// No description provided for @failedToAddFriends.
  ///
  /// In en, this message translates to:
  /// **'Failed to add friends.'**
  String get failedToAddFriends;

  /// No description provided for @serverError.
  ///
  /// In en, this message translates to:
  /// **'Server error: {code}'**
  String serverError(String code);

  /// No description provided for @noContactsToAdd.
  ///
  /// In en, this message translates to:
  /// **'No contacts loaded to add.'**
  String get noContactsToAdd;

  /// No description provided for @addAll.
  ///
  /// In en, this message translates to:
  /// **'Add All'**
  String get addAll;

  /// No description provided for @addSelected.
  ///
  /// In en, this message translates to:
  /// **'Add Selected ({count})'**
  String addSelected(int count);

  /// No description provided for @contactAccessRequired.
  ///
  /// In en, this message translates to:
  /// **'Contact access required.'**
  String get contactAccessRequired;

  /// No description provided for @allowContactAccessMessage.
  ///
  /// In en, this message translates to:
  /// **'Allowing contact access makes it easy to find and add your LidyTalk friends.'**
  String get allowContactAccessMessage;

  /// No description provided for @allowAccess.
  ///
  /// In en, this message translates to:
  /// **'Allow Access'**
  String get allowAccess;

  /// No description provided for @contactsPermissionPermanentlyDenied.
  ///
  /// In en, this message translates to:
  /// **'Contacts permission permanently denied. Please allow access manually in settings.'**
  String get contactsPermissionPermanentlyDenied;

  /// No description provided for @settings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settings;

  /// No description provided for @friendsAddedSuccessfully.
  ///
  /// In en, this message translates to:
  /// **'{count} friends added successfully.'**
  String friendsAddedSuccessfully(int count);

  /// No description provided for @leaveChatroom.
  ///
  /// In en, this message translates to:
  /// **'Leave Chatroom'**
  String get leaveChatroom;

  /// No description provided for @leaveChatConfirmation.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to leave this chatroom?'**
  String get leaveChatConfirmation;

  /// No description provided for @leaveChatWarning.
  ///
  /// In en, this message translates to:
  /// **'You will not be able to rejoin unless invited again.'**
  String get leaveChatWarning;

  /// No description provided for @leaveButton.
  ///
  /// In en, this message translates to:
  /// **'Leave'**
  String get leaveButton;

  /// No description provided for @leavingChatroom.
  ///
  /// In en, this message translates to:
  /// **'Leaving chatroom...'**
  String get leavingChatroom;

  /// No description provided for @leftChatroomSuccess.
  ///
  /// In en, this message translates to:
  /// **'Successfully left the chatroom.'**
  String get leftChatroomSuccess;

  /// No description provided for @failedToLeaveChatroom.
  ///
  /// In en, this message translates to:
  /// **'Failed to leave chatroom.'**
  String get failedToLeaveChatroom;

  /// No description provided for @errorLeavingChatroom.
  ///
  /// In en, this message translates to:
  /// **'Error leaving chatroom: {error}'**
  String errorLeavingChatroom(String error);

  /// No description provided for @leaveChat.
  ///
  /// In en, this message translates to:
  /// **'Leave Chat'**
  String get leaveChat;

  /// No description provided for @returningFromInviteScreen.
  ///
  /// In en, this message translates to:
  /// **'Returning from invite screen.'**
  String get returningFromInviteScreen;

  /// No description provided for @myProfile.
  ///
  /// In en, this message translates to:
  /// **'My Profile'**
  String get myProfile;

  /// No description provided for @profileImageUpdatedSuccess.
  ///
  /// In en, this message translates to:
  /// **'Profile image updated successfully.'**
  String get profileImageUpdatedSuccess;

  /// No description provided for @failedToUploadProfileImage.
  ///
  /// In en, this message translates to:
  /// **'Failed to upload profile image.'**
  String get failedToUploadProfileImage;

  /// No description provided for @errorUploadingImage.
  ///
  /// In en, this message translates to:
  /// **'Error uploading image: {error}'**
  String errorUploadingImage(String error);

  /// No description provided for @nicknameCannotBeEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nickname cannot be empty.'**
  String get nicknameCannotBeEmpty;

  /// No description provided for @nicknameUpdatedSuccess.
  ///
  /// In en, this message translates to:
  /// **'Nickname updated successfully.'**
  String get nicknameUpdatedSuccess;

  /// No description provided for @failedToUpdateNickname.
  ///
  /// In en, this message translates to:
  /// **'Failed to update nickname.'**
  String get failedToUpdateNickname;

  /// No description provided for @errorUpdatingNickname.
  ///
  /// In en, this message translates to:
  /// **'Error updating nickname: {error}'**
  String errorUpdatingNickname(String error);

  /// No description provided for @statusMessage.
  ///
  /// In en, this message translates to:
  /// **'Status Message'**
  String get statusMessage;

  /// No description provided for @statusMessageUpdatedSuccess.
  ///
  /// In en, this message translates to:
  /// **'Status message updated successfully.'**
  String get statusMessageUpdatedSuccess;

  /// No description provided for @failedToUpdateStatusMessage.
  ///
  /// In en, this message translates to:
  /// **'Failed to update status message.'**
  String get failedToUpdateStatusMessage;

  /// No description provided for @errorUpdatingStatusMessage.
  ///
  /// In en, this message translates to:
  /// **'Error updating status message: {error}'**
  String errorUpdatingStatusMessage(String error);

  /// No description provided for @noEmail.
  ///
  /// In en, this message translates to:
  /// **'No email'**
  String get noEmail;

  /// No description provided for @noStatusMessage.
  ///
  /// In en, this message translates to:
  /// **'No status message'**
  String get noStatusMessage;

  /// No description provided for @addFriendByPhone.
  ///
  /// In en, this message translates to:
  /// **'Add Friend by Phone'**
  String get addFriendByPhone;

  /// No description provided for @enterPhoneNumberPrompt.
  ///
  /// In en, this message translates to:
  /// **'Please enter a phone number.'**
  String get enterPhoneNumberPrompt;

  /// No description provided for @phoneUserNotFound.
  ///
  /// In en, this message translates to:
  /// **'User not found.'**
  String get phoneUserNotFound;

  /// No description provided for @errorSearchingUser.
  ///
  /// In en, this message translates to:
  /// **'Error searching user: {error}'**
  String errorSearchingUser(String error);

  /// No description provided for @friendAddedSuccessfully.
  ///
  /// In en, this message translates to:
  /// **'{nickname} added successfully!'**
  String friendAddedSuccessfully(String nickname);

  /// No description provided for @failedToAddFriendAlreadyFriend.
  ///
  /// In en, this message translates to:
  /// **'Failed to add friend. They might already be your friend.'**
  String get failedToAddFriendAlreadyFriend;

  /// No description provided for @errorAddingFriend.
  ///
  /// In en, this message translates to:
  /// **'Error adding friend: {error}'**
  String errorAddingFriend(String error);

  /// No description provided for @search.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get search;

  /// No description provided for @inviteWithCount.
  ///
  /// In en, this message translates to:
  /// **'Invite ({count})'**
  String inviteWithCount(int count);

  /// No description provided for @unknownCharacter.
  ///
  /// In en, this message translates to:
  /// **'?'**
  String get unknownCharacter;

  /// No description provided for @noNotifications.
  ///
  /// In en, this message translates to:
  /// **'No notifications.'**
  String get noNotifications;

  /// No description provided for @clearAllNotifications.
  ///
  /// In en, this message translates to:
  /// **'Clear All Notifications'**
  String get clearAllNotifications;

  /// No description provided for @clearAllNotificationsConfirmation.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to delete all notifications? This action cannot be undone.'**
  String get clearAllNotificationsConfirmation;

  /// No description provided for @allNotificationsDeleted.
  ///
  /// In en, this message translates to:
  /// **'All notifications have been deleted.'**
  String get allNotificationsDeleted;

  /// No description provided for @errorDeletingNotifications.
  ///
  /// In en, this message translates to:
  /// **'Error deleting notifications: {error}'**
  String errorDeletingNotifications(String error);

  /// No description provided for @chatRoom.
  ///
  /// In en, this message translates to:
  /// **'Chat Room'**
  String get chatRoom;

  /// No description provided for @findFriendsFromContacts.
  ///
  /// In en, this message translates to:
  /// **'Find friends from your contacts'**
  String get findFriendsFromContacts;

  /// No description provided for @syncContactsDescription.
  ///
  /// In en, this message translates to:
  /// **'Sync your contacts to find friends who are already using Lidytalk.'**
  String get syncContactsDescription;

  /// No description provided for @accessContacts.
  ///
  /// In en, this message translates to:
  /// **'Access Contacts'**
  String get accessContacts;

  /// No description provided for @userIdLabel.
  ///
  /// In en, this message translates to:
  /// **'User ID'**
  String get userIdLabel;

  /// No description provided for @phoneLabel.
  ///
  /// In en, this message translates to:
  /// **'Phone'**
  String get phoneLabel;

  /// No description provided for @contactsLabel.
  ///
  /// In en, this message translates to:
  /// **'Contacts'**
  String get contactsLabel;

  /// No description provided for @searchByUserIdHint.
  ///
  /// In en, this message translates to:
  /// **'Search by User ID'**
  String get searchByUserIdHint;

  /// No description provided for @searchUserIdMinChars.
  ///
  /// In en, this message translates to:
  /// **'Type at least 2 characters to search'**
  String get searchUserIdMinChars;

  /// No description provided for @noUsersFoundWithUserId.
  ///
  /// In en, this message translates to:
  /// **'No users found with this User ID'**
  String get noUsersFoundWithUserId;

  /// No description provided for @noUsersFoundGeneric.
  ///
  /// In en, this message translates to:
  /// **'No users found'**
  String get noUsersFoundGeneric;

  /// No description provided for @contactNotOnLidytalk.
  ///
  /// In en, this message translates to:
  /// **'{name} is not on Lidytalk or could not be added.'**
  String contactNotOnLidytalk(String name);

  /// No description provided for @searchForFriendsByUserId.
  ///
  /// In en, this message translates to:
  /// **'Search for friends by User ID'**
  String get searchForFriendsByUserId;

  /// No description provided for @searchForFriendsByPhone.
  ///
  /// In en, this message translates to:
  /// **'Search for friends by Phone Number'**
  String get searchForFriendsByPhone;

  /// No description provided for @videoCallDeclined.
  ///
  /// In en, this message translates to:
  /// **'The other party rejected the video call.'**
  String get videoCallDeclined;

  /// No description provided for @continueGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get continueGoogle;

  /// No description provided for @continueApple.
  ///
  /// In en, this message translates to:
  /// **'Continue with Apple'**
  String get continueApple;

  /// No description provided for @linkGoogle.
  ///
  /// In en, this message translates to:
  /// **'Link Google account'**
  String get linkGoogle;

  /// No description provided for @linkApple.
  ///
  /// In en, this message translates to:
  /// **'Link Apple account'**
  String get linkApple;

  /// No description provided for @socialLinked.
  ///
  /// In en, this message translates to:
  /// **'Account linked.'**
  String get socialLinked;

  /// No description provided for @socialExisting.
  ///
  /// In en, this message translates to:
  /// **'Sign in to your existing account first, then link this login method in Settings.'**
  String get socialExisting;

  /// No description provided for @socialTaken.
  ///
  /// In en, this message translates to:
  /// **'This login method is already linked to an account.'**
  String get socialTaken;

  /// No description provided for @socialProfileTaken.
  ///
  /// In en, this message translates to:
  /// **'Choose another nickname or user ID.'**
  String get socialProfileTaken;

  /// No description provided for @socialUnavailable.
  ///
  /// In en, this message translates to:
  /// **'This login method is currently unavailable.'**
  String get socialUnavailable;

  /// No description provided for @replyAction.
  ///
  /// In en, this message translates to:
  /// **'Reply'**
  String get replyAction;

  /// No description provided for @copyOriginalAndTranslation.
  ///
  /// In en, this message translates to:
  /// **'Copy original and translation'**
  String get copyOriginalAndTranslation;

  /// No description provided for @exportTextOnly.
  ///
  /// In en, this message translates to:
  /// **'Text only (.txt)'**
  String get exportTextOnly;

  /// No description provided for @exportWithMedia.
  ///
  /// In en, this message translates to:
  /// **'Include media and files (.html)'**
  String get exportWithMedia;

  /// No description provided for @deleteForEveryone.
  ///
  /// In en, this message translates to:
  /// **'Delete for everyone'**
  String get deleteForEveryone;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>[
    'ar',
    'bn',
    'cs',
    'da',
    'de',
    'el',
    'en',
    'es',
    'fa',
    'fi',
    'fil',
    'fr',
    'he',
    'hi',
    'hr',
    'hu',
    'id',
    'it',
    'ja',
    'ko',
    'ms',
    'nl',
    'no',
    'pl',
    'pt',
    'ro',
    'ru',
    'sk',
    'sv',
    'ta',
    'th',
    'tr',
    'uk',
    'ur',
    'vi',
    'zh',
  ].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when language+country codes are specified.
  switch (locale.languageCode) {
    case 'pt':
      {
        switch (locale.countryCode) {
          case 'BR':
            return AppLocalizationsPtBr();
        }
        break;
      }
  }

  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'bn':
      return AppLocalizationsBn();
    case 'cs':
      return AppLocalizationsCs();
    case 'da':
      return AppLocalizationsDa();
    case 'de':
      return AppLocalizationsDe();
    case 'el':
      return AppLocalizationsEl();
    case 'en':
      return AppLocalizationsEn();
    case 'es':
      return AppLocalizationsEs();
    case 'fa':
      return AppLocalizationsFa();
    case 'fi':
      return AppLocalizationsFi();
    case 'fil':
      return AppLocalizationsFil();
    case 'fr':
      return AppLocalizationsFr();
    case 'he':
      return AppLocalizationsHe();
    case 'hi':
      return AppLocalizationsHi();
    case 'hr':
      return AppLocalizationsHr();
    case 'hu':
      return AppLocalizationsHu();
    case 'id':
      return AppLocalizationsId();
    case 'it':
      return AppLocalizationsIt();
    case 'ja':
      return AppLocalizationsJa();
    case 'ko':
      return AppLocalizationsKo();
    case 'ms':
      return AppLocalizationsMs();
    case 'nl':
      return AppLocalizationsNl();
    case 'no':
      return AppLocalizationsNo();
    case 'pl':
      return AppLocalizationsPl();
    case 'pt':
      return AppLocalizationsPt();
    case 'ro':
      return AppLocalizationsRo();
    case 'ru':
      return AppLocalizationsRu();
    case 'sk':
      return AppLocalizationsSk();
    case 'sv':
      return AppLocalizationsSv();
    case 'ta':
      return AppLocalizationsTa();
    case 'th':
      return AppLocalizationsTh();
    case 'tr':
      return AppLocalizationsTr();
    case 'uk':
      return AppLocalizationsUk();
    case 'ur':
      return AppLocalizationsUr();
    case 'vi':
      return AppLocalizationsVi();
    case 'zh':
      return AppLocalizationsZh();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
