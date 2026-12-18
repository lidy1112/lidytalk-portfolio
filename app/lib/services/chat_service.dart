import 'dart:convert';
import 'package:lidytalk/config/app_config.dart';
import 'package:flutter/foundation.dart';
// Removed unused imports for fetchAndDownloadAudioMessage
// import 'dart:io';
// import 'package:path_provider/path_provider.dart';
import 'package:dio/dio.dart'; // Import Dio
import 'package:lidytalk/models/chat_message.dart';
import 'package:lidytalk/models/chat_message_response.dart';
import 'package:lidytalk/models/chatroom.dart'; // Import Chatroom model
import 'package:lidytalk/services/auth_service.dart'; // To get Dio instance
import 'package:lidytalk/services/hive_service.dart';

typedef ReactionSummary = ({Map<String, int> counts, String? mine});

enum FileSendResult { sent, blocked, failed }

class ChatService {
  // Singleton pattern
  static final ChatService _instance = ChatService._internal();
  factory ChatService() => _instance;
  ChatService._internal();

  // Get the Dio instance from AuthService (singleton or passed instance)
  final Dio _dio = AuthService().dio;

  final HiveService _hiveService = HiveService();

  // 진행 중인 채팅방 동기화 Future 캐싱
  Future<List<Chatroom>>? _chatroomsSyncFuture;
  final Map<String, bool> _mutedRooms = {};
  final Map<String, String?> _botLanguages = {};
  bool isRoomMuted(String roomId) => _mutedRooms[roomId] ?? false;
  String? botLanguageForRoom(String roomId) => _botLanguages[roomId];

  Future<void> refreshRoomSettings(String roomId) async {
    try {
      final r = await _dio.get('/chatroom-settings/$roomId');
      _mutedRooms[roomId] = r.data['isMuted'] == true;
      final lang = r.data['botLanguage']?.toString().trim();
      _botLanguages[roomId] = (lang == null || lang.isEmpty) ? null : lang;
    } catch (_) {
      /* Keep cached settings when offline. */
    }
  }

  Future<void> updateRoomSettings(
    String roomId,
    Map<String, dynamic> settings,
  ) async {
    final r = await _dio.patch('/chatroom-settings/$roomId', data: settings);
    final prefs = Map<String, dynamic>.from(r.data);
    await _chatroomsSyncFuture;
    _mutedRooms[roomId] = prefs['isMuted'] == true;
    final lang = prefs['botLanguage']?.toString().trim();
    _botLanguages[roomId] = (lang == null || lang.isEmpty) ? null : lang;
    final rooms = await _hiveService.getChatrooms();
    await _hiveService.replaceChatrooms(
      rooms.map((r) => r.id == roomId ? r.withSettings(prefs) : r).toList(),
    );
    chatroomMembershipRevision.value++;
  }

  Future<Uint8List> exportConversation(String roomId, {String format = 'txt'}) async {
    final r = await _dio.get<List<int>>(
      '/chatroom-settings/$roomId/export',
      queryParameters: {'format': format},
      options: Options(
        responseType: ResponseType.bytes,
        receiveTimeout: const Duration(minutes: 2),
      ),
    );
    if (format == 'html' &&
        r.headers.value('content-type')?.split(';').first != 'text/html') {
      throw const FormatException('HTML export unavailable');
    }
    return Uint8List.fromList(r.data!);
  }

  final chatroomMembershipRevision = ValueNotifier<int>(0);

  // Get list of chatrooms for the current user
  Future<List<Chatroom>> getChatrooms() async {
    if (_chatroomsSyncFuture != null) {
      debugPrint('** ChatService: 채팅방 목록 동기화가 이미 진행 중입니다. 기존 Future를 반환합니다.');
      return _chatroomsSyncFuture!;
    }

    _chatroomsSyncFuture = _getChatroomsInternal();
    try {
      return await _chatroomsSyncFuture!;
    } finally {
      _chatroomsSyncFuture = null;
    }
  }

  Future<List<Chatroom>> _getChatroomsInternal() async {
    try {
      // A membership removal does not appear in the server's room update feed.
      final response = await _dio.get('/chatrooms');
      if (response.statusCode == 200) {
        final data = response.data;
        final items = data is Map ? data['updated'] : data;
        if (items is! List) {
          throw const FormatException('Invalid chat room list');
        }
        final rooms = items
            .map((item) => Chatroom.fromJson(item as Map<String, dynamic>))
            .toList();
        for (final item in items) {
          if (item is Map<String, dynamic>) {
            final id = item['id']?.toString();
            if (id != null && item.containsKey('botLanguage')) {
              final lang = item['botLanguage']?.toString().trim();
              _botLanguages[id] = (lang == null || lang.isEmpty) ? null : lang;
            }
          }
        }
        await _hiveService.replaceChatrooms(rooms);
      }
    } catch (error) {
      debugPrint('Could not refresh chat rooms: $error');
    }
    final cached = await _hiveService.getChatrooms();
    _mutedRooms.clear();
    for (final room in cached) {
      _mutedRooms[room.id] = room.isMuted;
    }
    cached.sort((a, b) {
      if (a.isPinned != b.isPinned) return a.isPinned ? -1 : 1;
      final first = a.isPinned
          ? a.pinnedAt
          : (a.lastMessageTimestamp ?? a.updatedAt);
      final second = b.isPinned
          ? b.pinnedAt
          : (b.lastMessageTimestamp ?? b.updatedAt);
      return (second ?? DateTime(1970)).compareTo(first ?? DateTime(1970));
    });
    return cached;
  }

  // Example: Get messages for a chatroom
  // MODIFIED: Added optional 'since' parameter
  Future<Map<String, ReactionSummary>> roomReactions(String room) async {
    final response = await _dio.get<Map<String, dynamic>>('/chatrooms/$room/reactions');
    return (response.data ?? {}).map((id, value) => MapEntry(id, (
      counts: Map<String, int>.from(value['counts'] as Map),
      mine: value['mine'] as String?,
    )));
  }

  Future<void> setReaction(String room, String id, String? emoji) async {
    await _dio.put('/chatrooms/$room/messages/$id/reaction', data: {'emoji': emoji});
  }

  /// Opens or creates the built-in @lidybot 24/7 AI translation practice room.
  Future<Chatroom> openPracticeBotRoom() async {
    final response = await _dio.post('/chatrooms/practice-bot');
    final room = Chatroom.fromJson(
      Map<String, dynamic>.from(response.data as Map),
    );
    chatroomMembershipRevision.value++;
    return room;
  }

  Future<String> previewVoice(String room, String path, String language) async {
    final data = FormData.fromMap({
      'file': await MultipartFile.fromFile(path, filename: 'preview.m4a'),
      if (language.isNotEmpty) 'language': language,
    });
    final result = await _dio.post('/chatrooms/$room/voice-preview', data: data,
        options: Options(receiveTimeout: const Duration(seconds: 75)));
    final text = result.data['text'] as String;
    final code = result.data['language'] as String?;
    return code == null || code.isEmpty || text.isEmpty ? text : '${code.toUpperCase()} · $text';
  }

  Future<void> deleteLastMessage(String roomId, String id) async {
    await _dio.delete('/chatrooms/$roomId/messages/$id');
    await _hiveService.removeChatMessages(roomId, [id]);
  }

  Future<List<ChatMessage>> getMessages(
    String chatroomId, {
    DateTime? since,
  }) async {
    final stopwatch = Stopwatch()..start();

    // 1. 로컬 DB에서 해당 채팅방의 메시지 로드
    List<ChatMessage> cachedMessages = await _hiveService.getChatMessages(
      chatroomId,
    );
    debugPrint(
      "** ChatService: 로컬 DB에서 ${cachedMessages.length}개의 메시지를 로드했습니다. ($chatroomId)",
    );

    // 2. 'since' 파라미터가 없으면 로컬의 마지막 메시지 시간 사용
    DateTime? syncSince = since;
    if (syncSince == null && cachedMessages.isNotEmpty) {
      syncSince = cachedMessages.last.timestamp;
    }

    String url = '/chatrooms/$chatroomId/messages';
    Map<String, dynamic> queryParameters = {};
    if (cachedMessages.isNotEmpty) {
      queryParameters['deletedSince'] = cachedMessages.first.timestamp.toUtc().toIso8601String();
    }
    if (syncSince != null) {
      final syncSinceStr = syncSince.toUtc().toIso8601String();
      queryParameters['since'] = syncSinceStr;
      debugPrint("** ChatService: 메시지 증분 동기화 시도 (since: $syncSinceStr)");
    }

    try {
      final response = await _dio.get(
        url,
        queryParameters: queryParameters.isNotEmpty ? queryParameters : null,
      );

      if (response.statusCode == 200) {
        final newMessages = parseChatMessageResponse(response.data);

        debugPrint(
          "** ChatService: 서버로부터 ${newMessages.length}개의 새로운 메시지를 수신했습니다. (${stopwatch.elapsedMilliseconds}ms)",
        );

        final removed = response.data is Map ? response.data['deletedIds'] : null;
        if (removed is List) {
          await _hiveService.removeChatMessages(chatroomId, removed.whereType<String>());
        }
        if (newMessages.isNotEmpty || (removed is List && removed.isNotEmpty)) {
          // 3. 새 메시지들을 로컬 DB에 추가
          for (var msg in newMessages) {
            await _hiveService.addChatMessage(chatroomId, msg);
          }
          // 전체 목록 다시 로드
          cachedMessages = await _hiveService.getChatMessages(chatroomId);
          debugPrint(
            "** ChatService: 로컬 DB 업데이트 완료. ($chatroomId, 총 ${cachedMessages.length}개)",
          );
        }
        return cachedMessages;
      } else {
        return cachedMessages;
      }
    } catch (e) {
      debugPrint('** ChatService: 메시지 조회 중 오류: $e');
      // An unsuccessful first fetch must not look like an empty conversation.
      if (cachedMessages.isEmpty) rethrow;
      return cachedMessages;
    } finally {
      debugPrint(
        '** ChatService: getMessages 소요 시간: ${stopwatch.elapsedMilliseconds}ms ($chatroomId)',
      );
    }
  }

  Future<bool> sendFeedback(String senderId, String text) async {
    if (senderId.isEmpty || text.trim().isEmpty) return false;
    final auth = AuthService();
    final matches = await auth.searchUsersByUserId('LIDY');
    final recipients = matches.where((user) => user.userId?.toLowerCase() == 'lidy');
    if (recipients.length != 1) return false;
    final recipientId = recipients.single.id;
    if (recipientId.isEmpty || recipientId == senderId) return false;
    final room = await auth.createOrGetChatroom([senderId, recipientId], null);
    if (room == null || room.participants.length != 2) return false;
    final members = room.participants.map((p) => p.userId).toSet();
    if (!members.containsAll([senderId, recipientId])) return false;
    return await sendMessage(room.id, '[Feedback]\n${text.trim()}') != null;
  }

  // Example: Send a message to a chatroom
  // MODIFIED: Returns ChatMessage? instead of bool
  Future<ChatMessage?> sendMessage(
    String chatroomId,
    String content, {
    String? replyToId,
    List<String>? mentions,
  }) async {
    // No need to manually get token, interceptor handles it
    final url = '/chatrooms/$chatroomId/messages'; // Use relative path
    debugPrint("--- Send Message Request ---");
    debugPrint("URL: $url");
    debugPrint("Body: ${jsonEncode({'content': content})}");

    try {
      final response = await _dio.post(
        // Use dio.post
        url,
        data: {
          'content': content,
          if (replyToId != null) 'replyToId': replyToId,
          if (mentions != null && mentions.isNotEmpty) 'mentions': mentions,
        }, // Send data directly
      );

      debugPrint("--- Send Message Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      debugPrint("Response Body: ${response.data}");

      // MODIFIED: Return ChatMessage on success (201), null otherwise
      if (response.statusCode == 201 && response.data != null) {
        // Parse the response body into a ChatMessage object
        final message = ChatMessage.fromJson(response.data);
        // 저장 로직 추가
        await _hiveService.addChatMessage(chatroomId, message);
        return message;
      } else {
        return null; // Indicate failure or unexpected response
      }
    } on DioException catch (e) {
      // Catch DioException
      debugPrint('Error sending message: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      return null; // Indicate failure
    } catch (e) {
      debugPrint('Unexpected error sending message: $e');
      return null; // Indicate failure
    }
  }

  // Send a file message
  Future<bool> sendFile(
    String chatroomId,
    FormData formData, {
    Duration? receiveTimeout,
  }) async =>
      await sendFileWithResult(
        chatroomId,
        formData,
        receiveTimeout: receiveTimeout,
      ) ==
      FileSendResult.sent;

  Future<FileSendResult> sendFileWithResult(
    String chatroomId,
    FormData formData, {
    Duration? receiveTimeout,
  }) async =>
      (await sendFileDetailed(
        chatroomId,
        formData,
        receiveTimeout: receiveTimeout,
      ))
          .result;

  Future<({FileSendResult result, ChatMessage? message})> sendFileDetailed(
    String chatroomId,
    FormData formData, {
    Duration? receiveTimeout,
  }) async {
    final url = '/chatrooms/$chatroomId/files'; // File upload endpoint
    debugPrint("--- Send File Request ---");
    debugPrint("URL: $url");

    try {
      final response = await _dio.post(
        url,
        data: formData,
        options: Options(
          sendTimeout: const Duration(minutes: 2),
          receiveTimeout: receiveTimeout,
          headers: {},
        ),
      );

      debugPrint("--- Send File Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      debugPrint("Response Body: ${response.data}");

      if (response.statusCode == 201) {
        ChatMessage? message;
        if (response.data is Map) {
          message = ChatMessage.fromJson(
            Map<String, dynamic>.from(response.data as Map),
          );
          await _hiveService.addChatMessage(chatroomId, message);
        }
        return (result: FileSendResult.sent, message: message);
      }
      return (result: FileSendResult.failed, message: null);
    } on DioException catch (e) {
      debugPrint('Error sending file: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      final data = e.response?.data;
      if (e.response?.statusCode == 403 &&
          data is Map &&
          data['message'] == 'This conversation is blocked') {
        return (result: FileSendResult.blocked, message: null);
      }
      return (result: FileSendResult.failed, message: null);
    } catch (e) {
      debugPrint('Unexpected error sending file: $e');
      return (result: FileSendResult.failed, message: null);
    }
  }

  // Leave a chatroom
  Future<bool> leaveChatroom(String chatroomId) async {
    try {
      final response = await _dio.delete(
        '/chatrooms/$chatroomId/participants/me',
      );
      if (response.statusCode != 200 && response.statusCode != 204) {
        return false;
      }
    } catch (error) {
      debugPrint('Could not leave chat room: $error');
      return false;
    }

    try {
      // Let any pre-leave snapshot finish before removing its cached copy.
      await _chatroomsSyncFuture;
    } catch (error) {
      debugPrint('Could not finish chat room refresh: $error');
    }
    try {
      await _hiveService.removeChatroom(chatroomId);
    } catch (error) {
      debugPrint('Could not remove the departed room from cache: $error');
    }
    chatroomMembershipRevision.value++;
    return true;
  }

  // Get a single message by ID
  Future<ChatMessage?> getMessageById(String roomId, String messageId) async {
    // 1. Try local cache first
    try {
      final cachedMessages = await _hiveService.getChatMessages(roomId);
      final cachedMsg = cachedMessages
          .where((m) => m.id == messageId)
          .firstOrNull;
      if (cachedMsg != null) {
        return cachedMsg;
      }
    } catch (e) {
      debugPrint('Error checking local cache for message: $e');
    }

    // 2. Fetch from server if not in cache
    final url = '/chatrooms/$roomId/messages/$messageId';
    try {
      final response = await _dio.get(url);
      if (response.statusCode == 200 && response.data != null) {
        final message = ChatMessage.fromJson(response.data);
        // Optionally save to local cache
        await _hiveService.addChatMessage(roomId, message);
        return message;
      }
    } on DioException catch (e) {
      debugPrint('Error fetching message from server: $e');
    } catch (e) {
      debugPrint('Unexpected error fetching message: $e');
    }
    return null;
  }

  Future<Map<String, String>> attachmentHeaders(String url) async {
    final uri = Uri.parse(url);
    if (uri.origin != Uri.parse(AppConfig.baseUrl).origin ||
        uri.userInfo.isNotEmpty ||
        !RegExp(r'^/uploads/chat-files/[a-fA-F0-9-]{36}/[^/]+$').hasMatch(uri.path)) {
      throw const FormatException('Invalid attachment URL');
    }
    final token = await AuthService().getToken();
    if (token == null || token.isEmpty) throw StateError('Sign-in required');
    return {'Authorization': 'Bearer $token'};
  }

  // Method to download a file using the authenticated Dio instance
  Future<void> downloadFile(String url, String savePath) async {
    debugPrint("--- Download File Request ---");
    debugPrint("URL: $url");
    debugPrint("Save Path: $savePath");
    try {
      await _dio.download(
        url,
        savePath,
        options: Options(
          headers: await attachmentHeaders(url),
          receiveTimeout: const Duration(minutes: 2),
          followRedirects: false,
        ),
        // Optional: Add progress tracking if needed
        // onReceiveProgress: (received, total) {
        //   if (total != -1) {
        //     debugPrint('Download progress: ${(received / total * 100).toStringAsFixed(0)}%');
        //   }
        // },
      );
      debugPrint("File downloaded successfully to $savePath");
    } on DioException catch (e) {
      debugPrint('Error downloading file via ChatService: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
      }
      // Re-throw the exception so the caller can handle UI feedback
      rethrow;
    } catch (e) {
      debugPrint('Unexpected error downloading file via ChatService: $e');
      // Re-throw the exception so the caller can handle UI feedback
      rethrow;
    }
  }

  // Invite users to a chatroom
  Future<bool> inviteUsersToChatroom(
    String chatroomId,
    List<String> userIds,
  ) async {
    final url = '/chatrooms/$chatroomId/invite';
    debugPrint("--- Invite Users Request ---");
    debugPrint("URL: $url");
    debugPrint("Body: ${jsonEncode({'userIds': userIds})}");

    try {
      final response = await _dio.post(url, data: {'userIds': userIds});

      debugPrint("--- Invite Users Response ---");
      debugPrint("Status Code: ${response.statusCode}");
      // debugPrint("Response Body: ${response.data}"); // Usually 204 No Content

      // Expecting 204 No Content on success
      return response.statusCode == 204;
    } on DioException catch (e) {
      debugPrint('Error inviting users: $e');
      if (e.response != null) {
        debugPrint('Error Response Data: ${e.response?.data}');
        // Optionally, parse the error response for specific messages
      }
      return false;
    } catch (e) {
      debugPrint('Unexpected error inviting users: $e');
      return false;
    }
  }

  // Get a specific chatroom's details including participants
  Future<Chatroom?> getChatroomDetails(
    String chatroomId, {
    int maxRetries = 3,
  }) async {
    debugPrint("--- Get Chatroom Details Request ---");

    int attempts = 0;
    while (attempts < maxRetries) {
      attempts++;
      debugPrint("Attempt $attempts of $maxRetries to get chatroom details");

      try {
        final chatroomsResponse = await _dio.get('/chatrooms');
        if (chatroomsResponse.statusCode == 200 &&
            chatroomsResponse.data != null) {
          final data = chatroomsResponse.data;
          final List<dynamic> jsonList;
          if (data is Map) {
            jsonList = data['updated'] ?? [];
          } else if (data is List) {
            jsonList = data;
          } else {
            jsonList = [];
          }
          final chatrooms = jsonList
              .map((json) => Chatroom.fromJson(json))
              .toList();
          for (var chatroom in chatrooms) {
            if (chatroom.id == chatroomId) {
              debugPrint("Found chatroom in chatrooms list");
              return chatroom;
            }
          }
          return null;
        }

        debugPrint(
          'Failed to get chatroom details for ID: $chatroomId (Status: ${chatroomsResponse.statusCode})',
        );
        if (chatroomsResponse.statusCode != null &&
            chatroomsResponse.statusCode! >= 500) {
          if (attempts < maxRetries) {
            await Future.delayed(Duration(milliseconds: 500 * attempts));
            continue;
          }
        }
        return null;
      } on DioException catch (e) {
        debugPrint('Error getting chatroom details for ID $chatroomId: $e');
        if (e.response != null) {
          debugPrint('Error Response Data: ${e.response?.data}');

          // Don't retry on 4xx client errors (except 401 which is handled by interceptor)
          if (e.response!.statusCode != null &&
              e.response!.statusCode! >= 400 &&
              e.response!.statusCode! < 500 &&
              e.response!.statusCode! != 401) {
            return null;
          }
        }

        // Retry on network errors, timeouts, or server errors
        if (e.type == DioExceptionType.connectionTimeout ||
            e.type == DioExceptionType.receiveTimeout ||
            e.type == DioExceptionType.connectionError ||
            (e.response?.statusCode != null &&
                e.response!.statusCode! >= 500)) {
          if (attempts < maxRetries) {
            // Exponential backoff
            await Future.delayed(Duration(milliseconds: 500 * attempts));
            continue;
          }
        }

        return null;
      } catch (e) {
        debugPrint(
          'Unexpected error getting chatroom details for ID $chatroomId: $e',
        );

        // Retry on unexpected errors
        if (attempts < maxRetries) {
          await Future.delayed(Duration(milliseconds: 500 * attempts));
          continue;
        }

        return null;
      }
    }

    debugPrint('Failed to get chatroom details after $maxRetries attempts');
    return null;
  }

  static final Map<String, LinkPreviewData?> _linkPreviewCache = {};

  Future<void> markRoomRead(String roomId, {DateTime? upTo}) async {
    try {
      await _dio.post<void>(
        '/chatrooms/$roomId/read',
        data: {if (upTo != null) 'upTo': upTo.toUtc().toIso8601String()},
      );
    } catch (_) {}
  }

  Future<Map<String, DateTime>> getReadStates(String roomId) async {
    try {
      final response = await _dio.get<List<dynamic>>('/chatrooms/$roomId/read-states');
      final result = <String, DateTime>{};
      for (final row in response.data ?? const []) {
        if (row is Map && row['userId'] is String && row['lastReadAt'] is String) {
          final parsed = DateTime.tryParse(row['lastReadAt'] as String);
          if (parsed != null) result[row['userId'] as String] = parsed;
        }
      }
      return result;
    } catch (_) {
      return {};
    }
  }

  Future<ChatMessage?> forwardMessage(
    String targetRoomId,
    String sourceRoomId,
    String messageId,
  ) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/chatrooms/$targetRoomId/forward',
      data: {'sourceRoomId': sourceRoomId, 'messageId': messageId},
    );
    if (response.data == null) return null;
    final msg = ChatMessage.fromJson(response.data!);
    await _hiveService.addChatMessage(targetRoomId, msg);
    return msg;
  }

  Future<String?> renameRoom(String roomId, String name) async {
    final response = await _dio.patch<Map<String, dynamic>>(
      '/chatrooms/$roomId/name',
      data: {'name': name},
    );
    final updated = response.data?['name']?.toString();
    if (updated != null && updated.isNotEmpty) {
      final rooms = await _hiveService.getChatrooms();
      final replaced = rooms.map((r) {
        if (r.id != roomId) return r;
        return Chatroom(
          id: r.id,
          name: updated,
          participants: r.participants,
          lastMessage: r.lastMessage,
          updatedAt: DateTime.now(),
          isMuted: r.isMuted,
          isPinned: r.isPinned,
          pinnedAt: r.pinnedAt,
          pinnedMessageId: r.pinnedMessageId,
        );
      }).toList();
      await _hiveService.replaceChatrooms(replaced);
      chatroomMembershipRevision.value++;
    }
    return updated;
  }

  Future<Map<String, dynamic>?> getPinnedMessage(String roomId) async {
    try {
      final response = await _dio.get<Map<String, dynamic>>('/chatrooms/$roomId/pin');
      final raw = response.data?['pinnedMessage'];
      return raw is Map ? Map<String, dynamic>.from(raw) : null;
    } catch (_) {
      return null;
    }
  }

  Future<Map<String, dynamic>?> pinMessage(String roomId, String messageId) async {
    final response = await _dio.put<Map<String, dynamic>>(
      '/chatrooms/$roomId/pin',
      data: {'messageId': messageId},
    );
    final raw = response.data?['pinnedMessage'];
    return raw is Map ? Map<String, dynamic>.from(raw) : null;
  }

  Future<void> unpinMessage(String roomId) async {
    await _dio.delete<void>('/chatrooms/$roomId/pin');
  }

  Future<({Set<String> roomIds, List<ChatMessage> messages})> searchAll(String query) async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/safety/search',
      queryParameters: {'q': query.trim()},
    );
    final data = response.data ?? const {};
    final roomIds = ((data['rooms'] as List?) ?? const [])
        .map((e) => e.toString())
        .toSet();
    final messages = ((data['messages'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => ChatMessage.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    return (roomIds: roomIds, messages: messages);
  }

  Future<LinkPreviewData?> fetchLinkPreview(String url) async {
    if (_linkPreviewCache.containsKey(url)) return _linkPreviewCache[url];
    try {
      final response = await _dio.get<Map<String, dynamic>>(
        '/safety/link-preview',
        queryParameters: {'url': url},
      );
      final data = response.data;
      if (data == null ||
          (data['title'] == null && data['description'] == null && data['image'] == null)) {
        _linkPreviewCache[url] = null;
        return null;
      }
      final preview = LinkPreviewData(
        url: data['url']?.toString() ?? url,
        title: data['title']?.toString(),
        description: data['description']?.toString(),
        image: data['image']?.toString(),
        siteName: data['siteName']?.toString(),
      );
      _linkPreviewCache[url] = preview;
      return preview;
    } catch (_) {
      _linkPreviewCache[url] = null;
      return null;
    }
  }
}

class LinkPreviewData {
  final String url;
  final String? title;
  final String? description;
  final String? image;
  final String? siteName;

  const LinkPreviewData({
    required this.url,
    this.title,
    this.description,
    this.image,
    this.siteName,
  });
}
