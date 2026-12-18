import 'package:lidytalk/widgets/flat_avatar.dart';
import 'dart:io';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:intl_phone_field/intl_phone_field.dart';
import 'package:lidytalk/models/user_profile.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/screens/contacts/add_from_contacts_screen.dart';

enum SearchType { phone, userId, contacts }

class AddFriendScreen extends StatefulWidget {
  const AddFriendScreen({super.key, this.initialUserId});

  final String? initialUserId;

  @override
  State<AddFriendScreen> createState() => _AddFriendScreenState();
}

class _AddFriendScreenState extends State<AddFriendScreen> {
  final AuthService _authService = AuthService();
  final TextEditingController _phoneController = TextEditingController();
  final TextEditingController _userIdController = TextEditingController();

  SearchType _searchType = SearchType.userId;
  String? _fullPhoneNumber;
  List<UserProfile> _searchResults = [];
  bool _isLoading = false;
  bool _searchAttempted = false;
  String? _errorMessage;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    final prefill = widget.initialUserId?.trim().replaceFirst(RegExp(r'^@+'), '');
    if (prefill != null && prefill.length >= 2) {
      _searchType = SearchType.userId;
      _userIdController.text = prefill;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _searchUserId(prefill);
      });
    }
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _userIdController.dispose();
    _debounce?.cancel();
    super.dispose();
  }

  // Debounced search for userId
  void _onUserIdChanged(String value) {
    if (_debounce?.isActive ?? false) _debounce!.cancel();

    if (value.trim().length < 2) {
      setState(() {
        _searchResults = [];
        _searchAttempted = false;
        _errorMessage = null;
      });
      return;
    }

    _debounce = Timer(const Duration(milliseconds: 500), () {
      _searchUserId(value.trim());
    });
  }

  Future<void> _searchUserId(String query) async {
    if (query.length < 2) {
      setState(() {
        _errorMessage =
            AppLocalizations.of(context)?.searchUserIdMinChars ??
            'User ID must be at least 2 characters';
        _searchAttempted = false;
        _searchResults = [];
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _searchAttempted = true;
      _searchResults = [];
      _errorMessage = null;
    });

    try {
      final users = await _authService.searchUsersByUserId(query);
      if (mounted) {
        setState(() {
          _searchResults = users;
          if (users.isEmpty) {
            _errorMessage =
                AppLocalizations.of(context)?.noUsersFoundWithUserId ??
                'No users found with this User ID';
          }
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage =
              AppLocalizations.of(context)?.errorSearchingUser(e.toString()) ??
              'Error searching user: ${e.toString()}';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _searchPhone() async {
    if (_fullPhoneNumber == null || _fullPhoneNumber!.isEmpty) {
      setState(() {
        _errorMessage =
            AppLocalizations.of(context)?.enterPhoneNumberPrompt ??
            'Please enter a phone number.';
        _searchAttempted = false;
        _searchResults = [];
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _searchAttempted = true;
      _searchResults = [];
      _errorMessage = null;
    });

    try {
      final user = await _authService.searchUserByPhone(_fullPhoneNumber!);
      if (mounted) {
        setState(() {
          if (user != null) {
            _searchResults = [user];
          } else {
            _errorMessage =
                AppLocalizations.of(context)?.phoneUserNotFound ??
                'User not found.';
          }
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage =
              AppLocalizations.of(context)?.errorSearchingUser(e.toString()) ??
              'Error searching user: ${e.toString()}';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _addFriend(UserProfile user) async {
    setState(() => _isLoading = true);

    try {
      final addedFriend = _searchType == SearchType.userId
          ? await _authService.addFriendByUserId(user.userId ?? '')
          : await _authService.addFriendById(user.id);

      if (mounted) {
        if (addedFriend != null) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                AppLocalizations.of(
                      context,
                    )?.friendAddedSuccessfully(addedFriend.nickname) ??
                    '${addedFriend.nickname} added successfully!',
              ),
            ),
          );
          Navigator.pop(context, true);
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
          } else {
            feedback = l10n?.failedToAddFriendAlreadyFriend ??
                'Failed to add friend. They might already be your friend.';
          }
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(feedback)),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              AppLocalizations.of(context)?.errorAddingFriend(e.toString()) ??
                  'Error adding friend: ${e.toString()}',
            ),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _openContactsScreen() async {
    final result = await Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const AddFromContactsScreen()),
    );

    if (result == true && mounted) {
      // If friends were added from contacts screen, define success and pop
      // Assuming AddFromContactsScreen returns true on success
      Navigator.pop(context, true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.of(context)?.addFriend ?? 'Add Friend'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Toggle between Phone, UserId, and Contacts
            Center(
              child: SegmentedButton<SearchType>(
                segments: [
                  ButtonSegment(
                    value: SearchType.userId,
                    label: Text(
                      AppLocalizations.of(context)?.userIdLabel ?? 'User ID',
                    ),
                    icon: const Icon(Icons.person_outline),
                  ),
                  ButtonSegment(
                    value: SearchType.phone,
                    label: Text(
                      AppLocalizations.of(context)?.phoneLabel ?? 'Phone',
                    ),
                    icon: const Icon(Icons.phone_outlined),
                  ),
                  ButtonSegment(
                    value: SearchType.contacts,
                    label: Text(
                      AppLocalizations.of(context)?.contactsLabel ?? 'Contacts',
                    ),
                    icon: const Icon(Icons.contacts_outlined),
                  ),
                ],
                selected: {_searchType},
                onSelectionChanged: (Set<SearchType> newSelection) {
                  setState(() {
                    _searchType = newSelection.first;
                    _searchResults = [];
                    _searchAttempted = false;
                    _errorMessage = null;
                  });
                },
              ),
            ),
            const SizedBox(height: 20),

            // UI based on type
            if (_searchType == SearchType.contacts) ...[
              Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const SizedBox(height: 40),
                    const Icon(
                      Icons.import_contacts,
                      size: 80,
                      color: Colors.blueGrey,
                    ),
                    const SizedBox(height: 20),
                    Text(
                      AppLocalizations.of(context)?.findFriendsFromContacts ??
                          'Find friends from your contacts',
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      AppLocalizations.of(context)?.syncContactsDescription ??
                          'Sync your contacts to find friends who are already using Lidytalk.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.grey[600]),
                    ),
                    const SizedBox(height: 30),
                    ElevatedButton.icon(
                      onPressed: _openContactsScreen,
                      icon: const Icon(Icons.contacts),
                      label: Text(
                        AppLocalizations.of(context)?.accessContacts ??
                            'Access Contacts',
                      ),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 32,
                          vertical: 12,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ] else if (_searchType == SearchType.userId) ...[
              TextField(
                controller: _userIdController,
                decoration: InputDecoration(
                  labelText:
                      AppLocalizations.of(context)?.userIdLabel ?? 'User ID',
                  hintText:
                      AppLocalizations.of(context)?.searchByUserIdHint ??
                      'Search by User ID',
                  prefixIcon: const Icon(Icons.search),
                  border: const OutlineInputBorder(),
                  suffixIcon: _isLoading
                      ? const Padding(
                          padding: EdgeInsets.all(12.0),
                          child: SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        )
                      : null,
                ),
                onChanged: _onUserIdChanged,
              ),
              const SizedBox(height: 8),
              Text(
                AppLocalizations.of(context)?.searchUserIdMinChars ??
                    'Type at least 2 characters to search',
                style: TextStyle(fontSize: 12, color: Colors.grey[600]),
              ),
            ] else ...[
              IntlPhoneField(
                controller: _phoneController,
                decoration: InputDecoration(
                  labelText:
                      AppLocalizations.of(context)?.phoneNumber ??
                      'Phone Number',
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
                child: _isLoading && _searchAttempted
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(AppLocalizations.of(context)?.search ?? 'Search'),
              ),
            ],

            const SizedBox(height: 24),

            // Error message (Only for search types, contacts handles its own errors in separate screen)
            if (_searchType != SearchType.contacts && _errorMessage != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 16.0),
                child: Text(
                  _errorMessage!,
                  style: const TextStyle(color: Colors.red),
                ),
              ),

            // Search results (Only for search types)
            if (_searchType != SearchType.contacts)
              Expanded(child: _buildSearchResults()),
          ],
        ),
      ),
    );
  }

  Widget _buildSearchResults() {
    if (!_searchAttempted && _searchResults.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              _searchType == SearchType.userId
                  ? Icons.person_search
                  : Icons.phone_in_talk,
              size: 64,
              color: Colors.grey[400],
            ),
            const SizedBox(height: 16),
            Text(
              _searchType == SearchType.userId
                  ? AppLocalizations.of(context)?.searchForFriendsByUserId ??
                        'Search for friends by User ID'
                  : AppLocalizations.of(context)?.searchForFriendsByPhone ??
                        'Search for friends by Phone Number',
              style: TextStyle(color: Colors.grey[600]),
            ),
          ],
        ),
      );
    }

    if (_isLoading && _searchResults.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_searchResults.isEmpty && _searchAttempted && _errorMessage == null) {
      return Center(
        child: Text(
          AppLocalizations.of(context)?.noUsersFoundGeneric ?? 'No users found',
          style: TextStyle(color: Colors.grey[600]),
        ),
      );
    }

    return ListView.builder(
      itemCount: _searchResults.length,
      itemBuilder: (context, index) {
        return _buildUserCard(_searchResults[index]);
      },
    );
  }

  Widget _buildUserCard(UserProfile user) {
    final String? imageUrl = user.profileImageUrl;
    final String? fullImageUrl = imageUrl != null && imageUrl.isNotEmpty
        ? AppConfig.resolveUrl(imageUrl)
        : null;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(12.0),
        child: Row(
          children: [
            FlatAvatar(
              radius: 28,
              backgroundImage: fullImageUrl != null
                  ? NetworkImage(fullImageUrl)
                  : null,
              child: fullImageUrl == null ? const Icon(Icons.person) : null,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    user.nickname,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  if (user.userId != null && user.userId!.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 2.0),
                      child: Text(
                        '@${user.userId}',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: Colors.grey[600],
                        ),
                      ),
                    ),
                  if (user.statusMessage != null &&
                      user.statusMessage!.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 4.0),
                      child: Text(
                        user.statusMessage!,
                        style: Theme.of(context).textTheme.bodySmall,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                ],
              ),
            ),
            ElevatedButton.icon(
              onPressed: _isLoading ? null : () => _addFriend(user),
              icon: const Icon(Icons.person_add, size: 18),
              label: Text(AppLocalizations.of(context)?.addFriend ?? 'Add'),
            ),
          ],
        ),
      ),
    );
  }
}
