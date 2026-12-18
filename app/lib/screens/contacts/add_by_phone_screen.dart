import 'package:lidytalk/widgets/flat_avatar.dart';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:intl_phone_field/intl_phone_field.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/l10n/app_localizations.dart'; // Import for localization

class AddByPhoneScreen extends StatefulWidget {
  const AddByPhoneScreen({super.key});

  @override
  State<AddByPhoneScreen> createState() => _AddByPhoneScreenState();
}

class _AddByPhoneScreenState extends State<AddByPhoneScreen> {
  final AuthService _authService = AuthService();
  final TextEditingController _phoneController =
      TextEditingController(); // For number part if needed
  String? _fullPhoneNumber; // To store complete number with country code
  UserProfile? _searchedUser;
  bool _isLoading = false;
  bool _searchAttempted = false; // To know if a search was performed
  String? _errorMessage;

  @override
  void dispose() {
    _phoneController.dispose();
    super.dispose();
  }

  Future<void> _searchPhone() async {
    if (_fullPhoneNumber == null || _fullPhoneNumber!.isEmpty) {
      setState(() {
        _errorMessage = AppLocalizations.of(context)?.enterPhoneNumberPrompt ?? 'Please enter a phone number.';
        _searchAttempted = false;
        _searchedUser = null;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _searchAttempted = true; // Mark that search was attempted
      _searchedUser = null; // Reset previous result
      _errorMessage = null; // Clear previous error
    });

    try {
      final user = await _authService.searchUserByPhone(_fullPhoneNumber!);
      if (mounted) {
        setState(() {
          _searchedUser = user;
          if (user == null) {
            _errorMessage = AppLocalizations.of(context)?.phoneUserNotFound ?? 'User not found.';
          }
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = AppLocalizations.of(context)?.errorSearchingUser(e.toString()) ?? 'Error searching user: ${e.toString()}';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _addFriend() async {
    if (_searchedUser == null) return;

    setState(() => _isLoading = true);

    try {
      final addedFriend = await _authService.addFriendById(_searchedUser!.id);
      if (mounted) {
        if (addedFriend != null) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(AppLocalizations.of(context)?.friendAddedSuccessfully(addedFriend.nickname) ?? '${addedFriend.nickname} added successfully!'),
            ),
          );
          Navigator.pop(context, true); // Return true to refresh friend list
        } else {
          final l10n = AppLocalizations.of(context);
          final status = _authService.lastAddFriendStatusCode;
          final String feedback;
          if (status == 400) {
            final serverMsg = _authService.lastAddFriendErrorMessage;
            feedback = (serverMsg != null && serverMsg.trim().isNotEmpty)
                ? serverMsg
                : (l10n?.errorAddingFriend('400') ??
                    'Cannot add this user as a friend.');
          } else if (status == 404) {
            feedback = l10n?.userNotFound ?? 'User not found.';
          } else if (status == 409) {
            feedback = l10n?.failedToAddFriendAlreadyFriend ??
                'Failed to add friend. They might already be your friend.';
          } else {
            final serverMsg = _authService.lastAddFriendErrorMessage;
            feedback = (serverMsg != null && serverMsg.trim().isNotEmpty)
                ? serverMsg
                : (l10n?.failedToAddFriendAlreadyFriend ??
                    'Failed to add friend. They might already be your friend.');
          }
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(feedback)),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppLocalizations.of(context)?.errorAddingFriend(e.toString()) ?? 'Error adding friend: ${e.toString()}')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.of(context)?.addFriendByPhone ?? 'Add Friend by Phone')),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            IntlPhoneField(
              controller: _phoneController,
              decoration: InputDecoration(
                labelText: AppLocalizations.of(context)?.phoneNumber ?? 'Phone Number',
                border: const OutlineInputBorder(borderSide: BorderSide()),
              ),
              initialCountryCode: AppConfig.defaultCountryCode(
                Platform.localeName,
              ),
              onChanged: (phone) {
                _fullPhoneNumber = phone.completeNumber;
              },
              onCountryChanged: (country) {
                final raw = _phoneController.text.trim();
                _fullPhoneNumber = raw.isEmpty ? '' : '+${country.dialCode}$raw';
              },
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: _isLoading ? null : _searchPhone,
              child:
                  _isLoading &&
                          _searchAttempted // Show loading only during search
                      ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                      : Text(AppLocalizations.of(context)?.search ?? 'Search'),
            ),
            const SizedBox(height: 24),
            if (_isLoading &&
                !_searchAttempted) // Show general loading if adding friend
              const CircularProgressIndicator(),
            if (_errorMessage != null)
              Padding(
                padding: const EdgeInsets.only(top: 16.0),
                child: Text(
                  _errorMessage!,
                  style: const TextStyle(color: Colors.red),
                ),
              ),
            if (_searchAttempted && !_isLoading && _searchedUser != null)
              _buildSearchResult(_searchedUser!),
            if (_searchAttempted &&
                !_isLoading &&
                _searchedUser == null &&
                _errorMessage == null)
              Padding(
                padding: const EdgeInsets.only(top: 16.0),
                child: Text(AppLocalizations.of(context)?.phoneUserNotFound ?? 'User not found.'),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildSearchResult(UserProfile user) {
    final String? imageUrl = user.profileImageUrl;
    final String? fullImageUrl =
        imageUrl != null && imageUrl.isNotEmpty
            ? AppConfig.resolveUrl(imageUrl)
            : null;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Row(
          children: [
            FlatAvatar(
              radius: 30,
              backgroundImage:
                  fullImageUrl != null ? NetworkImage(fullImageUrl) : null,
              child: fullImageUrl == null ? const Icon(Icons.person) : null,
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    user.nickname,
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  if (user.statusMessage != null &&
                      user.statusMessage!.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 4.0),
                      child: Text(
                        user.statusMessage!,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ),
                ],
              ),
            ),
            ElevatedButton(
              onPressed: _isLoading ? null : _addFriend,
              child: Text(AppLocalizations.of(context)?.addFriend ?? 'Add Friend'),
            ),
          ],
        ),
      ),
    );
  }
}
