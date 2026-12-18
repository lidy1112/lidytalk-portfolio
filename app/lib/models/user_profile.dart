import 'package:hive_ce/hive.dart';
import 'package:json_annotation/json_annotation.dart'; // Import json_annotation

part 'user_profile.g.dart'; // This file will be generated

@HiveType(typeId: 0) // Unique typeId for this model
@JsonSerializable(createFactory: false) // Add JsonSerializable annotation
class UserProfile extends HiveObject {
  @HiveField(0)
  final String id;

  @HiveField(1)
  final String email;

  @HiveField(2)
  String nickname; // Make mutable if it can change

  @HiveField(3)
  String? statusMessage; // Make mutable

  @HiveField(4)
  String? profileImageUrl; // Make mutable

  // Add other fields if needed from your API response (e.g., name, phone)
  @HiveField(5) // Assign next available index
  String? name; // Make mutable if needed
  @HiveField(6) // Assign next available index
  String? phone; // Make mutable if needed
  @HiveField(7) // Assign next available index
  String? userId; // User ID field
  @HiveField(8)
  bool? googleLinked;
  @HiveField(9)
  bool? appleLinked;
  @HiveField(10)
  bool? isPro;
  @HiveField(11)
  String? proPlan;
  @HiveField(12)
  String? proPlatform;
  @HiveField(13)
  String? proExpiresAt;
  @HiveField(14)
  bool? proAutoRenew;
  @HiveField(15)
  bool? autoTranslateEnabled;

  UserProfile({
    required this.id,
    required this.email,
    required this.nickname,
    this.statusMessage,
    this.profileImageUrl,
    this.name, // Add to constructor
    this.phone, // Add to constructor
    this.userId, // Add to constructor
    this.googleLinked,
    this.appleLinked,
    this.isPro,
    this.proPlan,
    this.proPlatform,
    this.proExpiresAt,
    this.proAutoRenew,
    this.autoTranslateEnabled,
  });

  bool get isGoogleLinked => googleLinked == true;
  bool get isAppleLinked => appleLinked == true;

  bool get hasActivePro {
    final expiresRaw = proExpiresAt;
    if (expiresRaw != null && expiresRaw.isNotEmpty) {
      final parsed = DateTime.tryParse(expiresRaw);
      if (parsed != null) {
        return parsed.toUtc().isAfter(DateTime.now().toUtc());
      }
    }
    return isPro == true;
  }

  bool get isAutoTranslateActive =>
      hasActivePro && autoTranslateEnabled == true;

  // Optional: Factory constructor to create from API JSON
  factory UserProfile.fromJson(Map<String, dynamic> json) {
    return UserProfile(
      id: json['id'] as String? ?? '', // Handle potential null with default
      email:
          json['email'] as String? ?? '', // Handle potential null with default
      nickname:
          json['nickname'] as String? ??
          '', // Handle potential null with default
      statusMessage: json['statusMessage'] as String?,
      profileImageUrl: json['profileImageUrl'] as String?,
      name: json['name'] as String?, // Add name mapping
      phone: json['phone'] as String?, // Add phone mapping
      userId: json['userId'] as String?, // Add userId mapping
      googleLinked: json['googleLinked'] as bool?,
      appleLinked: json['appleLinked'] as bool?,
      isPro: json['isPro'] as bool?,
      proPlan: json['proPlan'] as String?,
      proPlatform: json['proPlatform'] as String?,
      proExpiresAt: json['proExpiresAt'] as String?,
      proAutoRenew: json['proAutoRenew'] as bool?,
      autoTranslateEnabled: json['autoTranslateEnabled'] as bool?,
    );
  }

  // Optional: Method to update fields (useful if profile data changes)
  // Remember to call save() on the HiveObject after updating fields
  UserProfile copyWith({
    String? id,
    String? email,
    String? nickname,
    String? statusMessage,
    String? profileImageUrl,
    String? name,
    String? phone,
    String? userId,
    bool? googleLinked,
    bool? appleLinked,
    bool? isPro,
    String? proPlan,
    String? proPlatform,
    String? proExpiresAt,
    bool? proAutoRenew,
    bool? autoTranslateEnabled,
  }) {
    return UserProfile(
      id: id ?? this.id,
      email: email ?? this.email,
      nickname: nickname ?? this.nickname,
      statusMessage: statusMessage ?? this.statusMessage,
      profileImageUrl: profileImageUrl ?? this.profileImageUrl,
      name: name ?? this.name,
      phone: phone ?? this.phone,
      userId: userId ?? this.userId,
      googleLinked: googleLinked ?? this.googleLinked,
      appleLinked: appleLinked ?? this.appleLinked,
      isPro: isPro ?? this.isPro,
      proPlan: proPlan ?? this.proPlan,
      proPlatform: proPlatform ?? this.proPlatform,
      proExpiresAt: proExpiresAt ?? this.proExpiresAt,
      proAutoRenew: proAutoRenew ?? this.proAutoRenew,
      autoTranslateEnabled: autoTranslateEnabled ?? this.autoTranslateEnabled,
    );
  }

  void update({
    String? nickname,
    String? statusMessage,
    String? profileImageUrl,
  }) {
    bool changed = false;
    if (nickname != null && this.nickname != nickname) {
      this.nickname = nickname;
      changed = true;
    }
    if (statusMessage != null && this.statusMessage != statusMessage) {
      this.statusMessage = statusMessage;
      changed = true;
    }
    if (profileImageUrl != null && this.profileImageUrl != profileImageUrl) {
      this.profileImageUrl = profileImageUrl;
      changed = true;
    }
    if (changed) {
      save(); // Save changes to Hive
    }
  }

  // Add toJson method for json_serializable
  Map<String, dynamic> toJson() => _$UserProfileToJson(this);
}
