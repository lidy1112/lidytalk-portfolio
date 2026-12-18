import 'package:lidytalk/theme/app_theme.dart';
import 'package:lidytalk/widgets/flat_avatar.dart';
import 'package:flutter/material.dart';
import 'package:lidytalk/config/app_config.dart';
import 'package:lidytalk/l10n/app_localizations.dart';
import 'package:provider/provider.dart';
import 'dart:io'; // For File
import 'package:image_picker/image_picker.dart'; // Import image_picker
import 'package:lidytalk/providers/auth_provider.dart';
import 'package:lidytalk/services/auth_service.dart';
import 'package:lidytalk/models/user_profile.dart';
// Import for localization

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final AuthService _authService = AuthService();
  // Controllers for editing
  late TextEditingController _nicknameController;
  late TextEditingController _statusMessageController;
  final TextEditingController _userIdController = TextEditingController();

  bool _isEditingNickname = false;
  bool _isEditingStatusMessage = false;
  bool _isLoading = false;
  bool _isCheckingUserId = false;
  bool? _isUserIdAvailable;
  String? _userIdError;
  int _avatarRevision = 0;

  @override
  void initState() {
    super.initState();
    // Initialize controllers with current values from AuthProvider
    final profile =
        Provider.of<AuthProvider>(context, listen: false).userProfile;
    _nicknameController = TextEditingController(text: profile?.nickname ?? '');
    _statusMessageController = TextEditingController(
      text: profile?.statusMessage ?? '',
    );
  }

  @override
  void dispose() {
    _nicknameController.dispose();
    _statusMessageController.dispose();
    _userIdController.dispose();
    super.dispose();
  }

  // --- UserId Check Logic ---
  Future<void> _checkUserIdAvailability() async {
    final userId = _userIdController.text.trim();

    setState(() {
      _isUserIdAvailable = null;
      _userIdError = null;
    });

    // Validate format
    if (userId.length < 3 || userId.length > 30) {
      setState(() {
        _userIdError = 'User ID must be 3-30 characters';
        _isUserIdAvailable = false;
      });
      return;
    }

    if (!RegExp(r'^[a-zA-Z0-9._-]+$').hasMatch(userId)) {
      setState(() {
        _userIdError = 'User ID can only contain letters, numbers, and ._-';
        _isUserIdAvailable = false;
      });
      return;
    }

    setState(() => _isCheckingUserId = true);

    try {
      final isAvailable = await _authService.checkUserIdAvailable(userId);
      setState(() {
        _isCheckingUserId = false;
        _isUserIdAvailable = isAvailable;
        if (!isAvailable) {
          _userIdError = 'This User ID is already taken';
        }
      });
    } catch (e) {
      setState(() {
        _isCheckingUserId = false;
        _userIdError = 'Error checking availability';
        _isUserIdAvailable = false;
      });
    }
  }

  // --- Set UserId with Confirmation ---
  Future<void> _setUserId() async {
    final userId = _userIdController.text.trim();

    if (_isUserIdAvailable != true) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please check User ID availability first')),
      );
      return;
    }

    // Show confirmation dialog
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (BuildContext context) {
        return AlertDialog(
          title: const Text('Set User ID'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Once set, your User ID cannot be changed.',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              Text('You are about to set your User ID to:'),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                ),
                child: Text(
                  '@$userId',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              const Text('Are you sure you want to continue?'),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: const Text('Confirm'),
            ),
          ],
        );
      },
    );

    if (confirmed != true) return;

    setState(() => _isLoading = true);

    try {
      final updatedProfile = await _authService.setUserId(userId);

      if (updatedProfile != null && mounted) {
        // Update provider with new profile
        Provider.of<AuthProvider>(context, listen: false)
            .updateLocalProfile(updatedProfile);

        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('User ID set successfully!')),
        );

        setState(() {
          _userIdController.clear();
          _isUserIdAvailable = null;
          _userIdError = null;
        });
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to set User ID')),
        );
      }
    } catch (e) {
      if (mounted) {
        String errorMessage = 'Error setting User ID';
        if (e.toString().contains('409')) {
          errorMessage = 'User ID already taken or already set';
        }
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(errorMessage)),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  // --- Image Picking and Upload Logic ---
  Future<void> _pickAndUploadImage() async {
    final ImagePicker picker = ImagePicker();
    // Pick an image
    final XFile? image = await picker.pickImage(
      source: ImageSource.gallery,
    ); // Or ImageSource.camera

    if (image != null) {
      if (!mounted) return; // Check mount status early
      setState(() => _isLoading = true);
      File imageFile = File(image.path);
      try {
        final updatedProfile = await _authService.updateProfileImage(imageFile);
        if (updatedProfile != null && mounted) {
          // Update provider state with the new image URL from response
          Provider.of<AuthProvider>(
            context,
            listen: false,
          ).updateLocalProfileImage(updatedProfile.profileImageUrl ?? '');
          setState(() => _avatarRevision++);
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(AppLocalizations.of(context)?.profileImageUpdatedSuccess ?? 'Profile image updated successfully.'),
            ),
          );
        } else if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(AppLocalizations.of(context)?.failedToUploadProfileImage ?? 'Failed to upload profile image.')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(AppLocalizations.of(context)?.errorUploadingImage(e.toString()) ?? 'Error uploading image: ${e.toString()}')),
          );
        }
      } finally {
        // Ensure isLoading is set to false even if unmounted during async gap
        if (mounted) {
          setState(() => _isLoading = false);
        } else {
          _isLoading = false; // Update state directly if unmounted
        }
      }
    } else {
      // User canceled the picker
      debugPrint("Image picking cancelled.");
    }
  }

  // --- Nickname Update Logic ---
  Future<void> _updateNickname() async {
    final newNickname = _nicknameController.text.trim(); // Define newNickname
    if (newNickname.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Nickname cannot be empty.')),
      );
      return;
    }
    if (newNickname.length > 30) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Nickname must be 30 characters or less.')),
      );
      return;
    }
    // Check if nickname actually changed
    final currentNickname =
        Provider.of<AuthProvider>(
          context,
          listen: false,
        ).userProfile?.nickname ??
        '';
    if (newNickname == currentNickname) {
      setState(() => _isEditingNickname = false); // Just close editing mode
      return;
    }

    setState(() => _isLoading = true);
    try {
      bool success = await _authService.updateNickname(newNickname);
      if (success && mounted) {
        // Update provider state
        Provider.of<AuthProvider>(
          context,
          listen: false,
        ).updateLocalNickname(newNickname);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Nickname updated successfully.')),
        );
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to update nickname.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error updating nickname: ${e.toString()}')),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _isEditingNickname =
              false; // Close editing mode regardless of success/fail
        });
      } else {
        _isLoading = false;
        _isEditingNickname = false;
      }
    }
  }

  // --- Status Message Update Logic ---
  Future<void> _updateStatusMessage() async {
    final newStatusMessage = _statusMessageController.text.trim();
    // Check if status message actually changed
    final currentStatusMessage =
        Provider.of<AuthProvider>(
          context,
          listen: false,
        ).userProfile?.statusMessage ??
        '';
    if (newStatusMessage == currentStatusMessage) {
      setState(
        () => _isEditingStatusMessage = false,
      ); // Just close editing mode
      return;
    }

    setState(() => _isLoading = true);
    try {
      bool success = await _authService.updateStatusMessage(newStatusMessage);
      if (success && mounted) {
        // Update provider state
        Provider.of<AuthProvider>(
          context,
          listen: false,
        ).updateLocalStatusMessage(newStatusMessage);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Status message updated successfully.')),
        );
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to update status message.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error updating status message: ${e.toString()}'),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _isEditingStatusMessage = false; // Close editing mode
        });
      } else {
        _isLoading = false;
        _isEditingStatusMessage = false;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // Get localizations
    final localizations = AppLocalizations.of(context);

    // Use Consumer to rebuild when profile changes
    return Consumer<AuthProvider>(
      builder: (context, authProvider, child) {
        final UserProfile? profile = authProvider.userProfile;
        final String? imageUrl = profile?.profileImageUrl;
        final Uri? imageUri =
            imageUrl != null && imageUrl.isNotEmpty
                ? Uri.parse(AppConfig.resolveUrl(imageUrl))
                : null;
        final String? fullImageUrl = _avatarRevision > 0
            ? imageUri
                ?.replace(
                  queryParameters: {
                    ...imageUri.queryParameters,
                    'v': _avatarRevision.toString(),
                  },
                )
                .toString()
            : imageUri?.toString();

        // Update controllers if profile changes externally (e.g., after fetch)
        // Check if not currently editing to avoid overwriting user input
        if (!_isEditingNickname) {
          _nicknameController.text = profile?.nickname ?? '';
        }
        if (!_isEditingStatusMessage) {
          _statusMessageController.text = profile?.statusMessage ?? '';
        }

        return Scaffold(
          appBar: AppBar(title: Text(localizations?.profileTitle ?? 'My Profile')),
          body:
              _isLoading
                  ? const Center(child: CircularProgressIndicator())
                  : SingleChildScrollView(
                    // Allow scrolling if content overflows
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        // --- Profile Image ---
                        Stack(
                          alignment: Alignment.bottomRight,
                          children: [
                            FlatAvatar(
                              radius: 60,
                              backgroundImage:
                                  fullImageUrl != null
                                      ? NetworkImage(fullImageUrl)
                                      : null,
                              child:
                                  fullImageUrl == null
                                      ? const Icon(Icons.person, size: 60)
                                      : null,
                            ),
                            Material(
                              // Wrap IconButton for InkWell effect
                              color: Colors.blue,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                              ),
                              child: InkWell(
                                onTap: _pickAndUploadImage,
                                customBorder: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                ),
                                child: const Padding(
                                  padding: EdgeInsets.all(8.0),
                                  child: Icon(
                                    Icons.camera_alt,
                                    color: Colors.white,
                                    size: 20,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 24),

                        // --- Nickname ---
                        _buildEditableField(
                          label: localizations?.nickname ?? 'Nickname',
                          controller: _nicknameController,
                          isEditing: _isEditingNickname,
                          fallbackText: profile?.name ??
                              localizations?.unknown ??
                              'Unknown',
                          originalValue: profile?.nickname ?? '',
                          maxLength: 30,
                          onEditToggle:
                              () => setState(
                                () => _isEditingNickname = !_isEditingNickname,
                              ),
                          onSave: _updateNickname,
                        ),
                        const SizedBox(height: 16),

                        // --- Status Message ---
                        _buildEditableField(
                          label: localizations?.statusMessage ?? 'Status Message',
                          controller: _statusMessageController,
                          isEditing: _isEditingStatusMessage,
                          fallbackText:
                              localizations?.noStatusMessage ?? 'No status message',
                          originalValue: profile?.statusMessage ?? '',
                          onEditToggle:
                              () => setState(
                                () =>
                                    _isEditingStatusMessage =
                                        !_isEditingStatusMessage,
                              ),
                          onSave: _updateStatusMessage,
                          maxLines: 3, // Allow multiple lines for status
                        ),
                        const SizedBox(height: 16),

                        // --- User ID ---
                        if (profile?.userId != null && profile!.userId!.isNotEmpty)
                          // Display existing userId
                          ListTile(
                            leading: const Icon(Icons.alternate_email),
                            title: SelectableText('@${profile.userId}'),
                            subtitle: const Text('User ID'),
                          )
                        else
                          // Show userId input form if not set
                          Card(
                            margin: const EdgeInsets.symmetric(vertical: 8),
                            child: Padding(
                              padding: const EdgeInsets.all(16.0),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(Icons.alternate_email, size: 20),
                                      const SizedBox(width: 8),
                                      const Text(
                                        'Set Your User ID',
                                        style: TextStyle(
                                          fontSize: 16,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    'Choose a unique User ID. Once set, it cannot be changed.',
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: Theme.of(
                                        context,
                                      ).colorScheme.onSurfaceVariant,
                                    ),
                                  ),
                                  const SizedBox(height: 16),
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Expanded(
                                        child: TextField(
                                          controller: _userIdController,
                                          decoration: InputDecoration(
                                            labelText: 'User ID',
                                            hintText: 'Enter a unique user ID',
                                            helperText: '3-30 characters, letters, numbers, and ._- only',
                                            prefixText: '@',
                                            border: const OutlineInputBorder(),
                                            suffixIcon: _isUserIdAvailable == true
                                                ? const Icon(Icons.check_circle, color: Colors.green)
                                                : _isUserIdAvailable == false
                                                    ? const Icon(Icons.error, color: Colors.red)
                                                    : null,
                                            errorText: _userIdError,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Padding(
                                        padding: const EdgeInsets.only(top: 8.0),
                                        child: ElevatedButton(
                                          onPressed: _isCheckingUserId
                                              ? null
                                              : _checkUserIdAvailability,
                                          child: _isCheckingUserId
                                              ? const SizedBox(
                                                  width: 16,
                                                  height: 16,
                                                  child: CircularProgressIndicator(strokeWidth: 2),
                                                )
                                              : const Text('Check'),
                                        ),
                                      ),
                                    ],
                                  ),
                                  if (_isUserIdAvailable == true)
                                    Padding(
                                      padding: const EdgeInsets.only(top: 8.0),
                                      child: Row(
                                        children: [
                                          Icon(Icons.check_circle, size: 16, color: Colors.green[700]),
                                          const SizedBox(width: 4),
                                          Text(
                                            'This User ID is available!',
                                            style: TextStyle(
                                              fontSize: 12,
                                              color: Colors.green[700],
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  const SizedBox(height: 12),
                                  SizedBox(
                                    width: double.infinity,
                                    child: ElevatedButton.icon(
                                      onPressed: _isUserIdAvailable == true ? _setUserId : null,
                                      icon: const Icon(Icons.save),
                                      label: const Text('Set User ID'),
                                      style: ElevatedButton.styleFrom(
                                        padding: const EdgeInsets.symmetric(vertical: 12),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),

                        const SizedBox(height: 16),

                        // --- Other Info (Read-only for now) ---
                        ListTile(
                          leading: const Icon(Icons.email),
                          title: SelectableText(profile?.email ?? (localizations?.noEmail ?? 'No email')),
                        ),
                        ListTile(
                          leading: const Icon(Icons.phone),
                          title: SelectableText(profile?.phone ?? (localizations?.noPhoneNumber ?? 'No phone number')),
                        ),
                      ],
                    ),
                  ),
        );
      },
    );
  }

  // Helper widget for editable fields
  Widget _buildEditableField({
    required String label,
    required TextEditingController controller,
    required bool isEditing,
    required String fallbackText,
    required String originalValue,
    required VoidCallback onEditToggle,
    required Future<void> Function() onSave,
    int maxLines = 1,
    int? maxLength,
  }) {
    return Row(
      children: [
        Expanded(
          child:
              isEditing
                  ? TextFormField(
                    controller: controller,
                    decoration: InputDecoration(labelText: label),
                    maxLines: maxLines,
                    maxLength: maxLength,
                    autofocus: true,
                  )
                  : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(label, style: Theme.of(context).textTheme.bodySmall),
                      const SizedBox(height: 4),
                      SelectableText(
                        controller.text.isNotEmpty
                            ? controller.text
                            : fallbackText,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                    ],
                  ),
        ),
        IconButton(
          icon: Icon(isEditing ? Icons.done : Icons.edit),
          onPressed: () {
            if (isEditing) {
              onSave(); // Call save function when done is pressed
            } else {
              onEditToggle(); // Toggle editing mode when edit is pressed
            }
          },
        ),
        if (isEditing) // Show cancel button only when editing
          IconButton(
            icon: const Icon(Icons.cancel),
            onPressed: () {
              controller.text = originalValue;
              onEditToggle();
            },
          ),
      ],
    );
  }
}
