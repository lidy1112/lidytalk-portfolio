import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_contacts/flutter_contacts.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:lidytalk/models/friend.dart';
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/widgets/invite_share_sheet.dart';
import 'package:provider/provider.dart';

class AddFromContactsScreen extends StatefulWidget {
  const AddFromContactsScreen({super.key});

  @override
  State<AddFromContactsScreen> createState() => _AddFromContactsScreenState();
}

class _AddFromContactsScreenState extends State<AddFromContactsScreen> {
  final AuthService _authService = AuthService();
  List<Contact> _contacts = [];
  bool _isLoading = true;
  bool _isAddingAll = false;
  int _processedContacts = 0;
  int _totalContacts = 0;
  final ScrollController _scrollController = ScrollController();
  final TextEditingController _searchController = TextEditingController();
  List<Contact> _filteredContacts = [];

  @override
  void initState() {
    super.initState();
    _loadContacts();
    _searchController.addListener(_filterContacts);
  }

  @override
  void dispose() {
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _filterContacts() {
    final query = _searchController.text.toLowerCase();
    setState(() {
      if (query.isEmpty) {
        _filteredContacts = _contacts;
      } else {
        _filteredContacts = _contacts.where((contact) {
          final name = contact.displayName.toLowerCase();
          final phones = contact.phones.map(
            (p) => p.number.replaceAll(RegExp(r'\D'), ''),
          );
          return name.contains(query) || phones.any((p) => p.contains(query));
        }).toList();
      }
    });
  }

  Future<void> _loadContacts() async {
    setState(() => _isLoading = true);
    try {
      if (await FlutterContacts.requestPermission(readonly: true)) {
        List<Contact> contacts = await FlutterContacts.getContacts(
          withProperties: true,
          withPhoto: false,
        );
        if (!mounted) return;
        setState(() {
          _contacts = contacts;
          _filteredContacts = contacts; // Initialize filtered list
          _isLoading = false;
        });
      } else {
        if (!mounted) return;
        setState(() => _isLoading = false);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                AppLocalizations.of(context)?.contactsPermissionDenied ??
                    'Contacts permission denied',
              ),
            ),
          );
        }
      }
    } catch (e) {
      debugPrint('Error loading contacts: $e');
      if (!mounted) return;
      setState(() => _isLoading = false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              AppLocalizations.of(
                    context,
                  )?.failedToLoadContacts(e.toString()) ??
                  'Failed to load contacts: $e',
            ),
          ),
        );
      }
    }
  }

  Future<void> _addAllContacts() async {
    if (_isAddingAll || _isLoading) return;
    FocusManager.instance.primaryFocus?.unfocus();
    final l10n = AppLocalizations.of(context)!;
    final friends = <Map<String, dynamic>>[];
    for (final contact in _filteredContacts) {
      final phones = contact.phones
          .map((phone) => phone.number.trim())
          .where((phone) => RegExp(r'\d').hasMatch(phone))
          .toSet()
          .toList();
      if (phones.isEmpty) continue;
      friends.add({
        'name': contact.displayName.trim().isEmpty
            ? phones.first
            : contact.displayName.trim(),
        'phones': phones,
      });
    }
    if (friends.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l10n.selectedContactsNoValidPhones)),
      );
      return;
    }
    setState(() {
      _isAddingAll = true;
      _processedContacts = 0;
      _totalContacts = friends.length;
    });
    int added = 0;
    try {
      // Bound request size for large address books. Retrying is idempotent
      // because the existing bulk endpoint skips contacts already imported.
      for (var offset = 0; offset < friends.length; offset += 50) {
        final end = (offset + 50).clamp(0, friends.length);
        final count = await _authService.addContactFriends(
          friends.sublist(offset, end),
        );
        if (!mounted) return;
        if (count == null) throw StateError(l10n.failedToAddFriends);
        added += count;
        setState(() => _processedContacts = end);
      }
      if (!mounted) return;
      setState(() => _isAddingAll = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l10n.friendsAddedSuccessfully(added))),
      );
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() => _isAddingAll = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            '${l10n.friendsAddedSuccessfully(added)} ${l10n.failedToAddFriends}',
          ),
        ),
      );
    }
  }

  Future<void> _inviteFriend(Contact contact) async {
    if (contact.phones.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            AppLocalizations.of(context)?.contactHasNoPhoneNumber ??
                'This contact has no phone number.',
          ),
        ),
      );
      return;
    }

    // Try all phone numbers for the contact
    bool success = false;
    // Show loading
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => const Center(child: CircularProgressIndicator()),
    );

    for (var phone in contact.phones) {
      // Normalize: remove non-digits. Maybe handle international codes if needed.
      var normalizedPhone = phone.number.replaceAll(RegExp(r'\D'), '');

      // Attempt to search user by phone (or add by phone directly if API supports)
      // Since existing addFriend logic isn't fully visible here, let's assume we search then add.
      // But typically "Invite" might mean sending SMS if not on platform,
      // or "Add Friend" if they are. The user wants "Add Friend".

      // We will try finding the user first.
      final user = await _authService.searchUserByPhone(normalizedPhone);
      if (user != null) {
        // User exists, add them by canonical UUID
        final friend = await _authService.addFriendById(user.id);
        if (friend != null) {
          success = true;
          break;
        }
      }
    }

    if (!mounted) return;
    Navigator.of(context).pop(); // Hide loading

    if (success) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              AppLocalizations.of(
                    context,
                  )?.friendAddedSuccessfully(contact.displayName) ??
                  '${contact.displayName} added to friends!',
            ),
          ),
        );
        Navigator.of(context).pop(true); // Return true to refresh list
      }
    } else {
      if (mounted) {
        final phones = contact.phones
            .map((p) => p.number.trim())
            .where((p) => p.isNotEmpty)
            .toList();
        final currentUserId = context.read<AuthProvider>().userProfile?.userId;
        await showInviteForFriend(
          context,
          friend: Friend(
            id: contact.id,
            nickname: contact.displayName.trim().isNotEmpty
                ? contact.displayName.trim()
                : (phones.isNotEmpty ? phones.first : 'Friend'),
            phones: phones,
          ),
          userId: currentUserId,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !_isAddingAll,
      child: Scaffold(
        appBar: AppBar(
          actions: [
            TextButton(
              onPressed: _isLoading || _isAddingAll || _filteredContacts.isEmpty
                  ? null
                  : _addAllContacts,
              child: Text(AppLocalizations.of(context)!.addAll),
            ),
          ],
          title: Text(
            AppLocalizations.of(context)?.addFriendsFromContacts ??
                'Add from Contacts',
          ),
        ),
        body: Column(
          children: [
            if (_isAddingAll) ...[
              LinearProgressIndicator(
                value: _totalContacts == 0
                    ? null
                    : _processedContacts / _totalContacts,
              ),
              Text('$_processedContacts / $_totalContacts'),
            ],
            Padding(
              padding: const EdgeInsets.all(8.0),
              child: TextField(
                controller: _searchController,
                enabled: !_isAddingAll,
                onTapOutside: (_) =>
                    FocusManager.instance.primaryFocus?.unfocus(),
                decoration: InputDecoration(
                  labelText: AppLocalizations.of(context)?.search ?? 'Search',
                  prefixIcon: const Icon(Icons.search),
                  border: const OutlineInputBorder(),
                ),
              ),
            ),
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator())
                  : _filteredContacts.isEmpty
                  ? Center(
                      child: Text(
                        AppLocalizations.of(context)?.noContactsFound ??
                            'No contacts found',
                      ),
                    )
                  : ListView.builder(
                      controller: _scrollController,
                      keyboardDismissBehavior:
                          ScrollViewKeyboardDismissBehavior.onDrag,
                      itemCount: _filteredContacts.length,
                      itemBuilder: (context, index) {
                        final contact = _filteredContacts[index];
                        return ListTile(
                          leading: (contact.photo != null)
                              ? FlatAvatar(
                                  backgroundImage: MemoryImage(contact.photo!),
                                )
                              : FlatAvatar(
                                  child: Text(
                                    contact.displayName.isEmpty
                                        ? '?'
                                        : contact.displayName[0],
                                  ),
                                ),
                          title: Text(contact.displayName),
                          subtitle: Text(
                            contact.phones.isNotEmpty
                                ? contact.phones.first.number
                                : '',
                          ),
                          trailing: IconButton(
                            icon: const Icon(Icons.person_add),
                            onPressed: _isAddingAll
                                ? null
                                : () => _inviteFriend(contact),
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
