import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class AuthException implements Exception {
  const AuthException(this.message);
  final String message;

  @override
  String toString() => message;
}

class AuthService {
  AuthService({
    http.Client? client,
    FlutterSecureStorage? storage,
    String? baseUrl,
  })  : _client = client ?? http.Client(),
        _storage = storage ?? const FlutterSecureStorage(),
        _baseUrl = (baseUrl ?? const String.fromEnvironment('API_BASE_URL')).replaceAll(RegExp(r'/+$'), '');

  final http.Client _client;
  final FlutterSecureStorage _storage;
  final String _baseUrl;
  static const _tokenKey = 'session_token';

  bool get isConfigured => _baseUrl.startsWith('https://') || _baseUrl.startsWith('http://');

  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    String? username,
    String? displayName,
  }) async {
    _ensureConfigured();
    final payload = <String, dynamic>{
      'email': email.trim(),
      'password': password,
      if (username != null && username.trim().isNotEmpty) 'username': username.trim(),
      if (displayName != null && displayName.trim().isNotEmpty) 'displayName': displayName.trim(),
    };
    final response = await _client
        .post(_uri('/v1/auth/register'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(payload))
        .timeout(const Duration(seconds: 15));
    if (response.statusCode != 201) {
      throw AuthException(_message(response, 'Registration failed. Please try again.'));
    }
    return login(email: email, password: password);
  }

  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
  }) async {
    _ensureConfigured();
    final response = await _client
        .post(_uri('/v1/auth/login'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'email': email.trim(), 'password': password}))
        .timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Email or password is incorrect.'));
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    final token = data['token'];
    if (token is! String || token.isEmpty) {
      throw const AuthException('The server returned an invalid session.');
    }
    await _storage.write(key: _tokenKey, value: token);
    return Map<String, dynamic>.from(data['user'] as Map);
  }

  Future<Map<String, dynamic>?> restoreSession() async {
    if (!isConfigured) return null;
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) return null;
    try {
      final response = await _client
          .get(_uri('/v1/auth/me'), headers: {'Authorization': 'Bearer $token'})
          .timeout(const Duration(seconds: 15));
      if (response.statusCode != 200) {
        await _storage.delete(key: _tokenKey);
        return null;
      }
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      return Map<String, dynamic>.from(data['user'] as Map);
    } catch (_) {
      // Keep the token during temporary network failures so the user can retry.
      rethrow;
    }
  }

  Future<Map<String, dynamic>> updateProfile({
    String? username,
    String? displayName,
  }) async {
    _ensureConfigured();
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) {
      throw const AuthException('Your session has expired. Please log in again.');
    }
    final payload = <String, dynamic>{
      if (username != null) 'username': username.trim(),
      if (displayName != null) 'displayName': displayName.trim(),
    };
    final response = await _client
        .patch(_uri('/v1/auth/me'),
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $token',
            },
            body: jsonEncode(payload))
        .timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Profile update failed. Please try again.'));
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return Map<String, dynamic>.from(data['user'] as Map);
  }

  Future<void> logout() async {
    final token = await _storage.read(key: _tokenKey);
    if (token != null && isConfigured) {
      try {
        await _client
            .post(_uri('/v1/auth/logout'), headers: {'Authorization': 'Bearer $token'})
            .timeout(const Duration(seconds: 10));
      } finally {
        await _storage.delete(key: _tokenKey);
      }
    } else {
      await _storage.delete(key: _tokenKey);
    }
  }

  Future<Map<String, dynamic>> getCreatorProfile(String username) async {
    _ensureConfigured();
    final token = await _storage.read(key: _tokenKey);
    final response = await _client
        .get(
          _uri('/v1/users/${Uri.encodeComponent(username.trim())}'),
          headers: {
            if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
          },
        )
        .timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Creator profile could not be found.'));
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return Map<String, dynamic>.from(data['user'] as Map);
  }

  Future<bool> getFollowStatus(String username) async {
    _ensureConfigured();
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) {
      throw const AuthException('Your session has expired. Please log in again.');
    }
    final response = await _client
        .get(_uri('/v1/users/${Uri.encodeComponent(username.trim())}/follow'), headers: {'Authorization': 'Bearer $token'})
        .timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Follow status could not be loaded.'));
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return data['following'] == true;
  }
  Future<Map<String, dynamic>> setFollowing({
    required String username,
    required bool follow,
  }) async {
    _ensureConfigured();
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) {
      throw const AuthException('Your session has expired. Please log in again.');
    }
    final uri = _uri('/v1/users/${Uri.encodeComponent(username.trim())}/follow');
    final response = follow
        ? await _client.post(uri, headers: {'Authorization': 'Bearer $token'}).timeout(const Duration(seconds: 15))
        : await _client.delete(uri, headers: {'Authorization': 'Bearer $token'}).timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Follow action failed. Please try again.'));
    }
    return Map<String, dynamic>.from(jsonDecode(response.body) as Map);
  }
  Future<Map<String, dynamic>> getFeed({int limit = 20, String? cursor}) async {
    final query = <String, String>{'limit': '$limit', if (cursor != null) 'cursor': cursor};
    final response = await _authorized('GET', '/v1/feed?${Uri(queryParameters: query).query}');
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Feed could not be loaded.'));
    }
    return Map<String, dynamic>.from(jsonDecode(response.body) as Map);
  }

  Future<String> getPlaybackUrl(String mediaAssetId) async {
    final response = await _authorized('GET', '/v1/media/${Uri.encodeComponent(mediaAssetId)}/playback');
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Video playback is unavailable.'));
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return data['playbackUrl'] as String;
  }

  Future<Map<String, dynamic>> setPostLiked({
    required String postId,
    required bool liked,
  }) async {
    final path = '/v1/posts/${Uri.encodeComponent(postId)}/like';
    final response = await _authorized(liked ? 'POST' : 'DELETE', path);
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Like action failed.'));
    }
    return Map<String, dynamic>.from(jsonDecode(response.body) as Map);
  }

  Future<void> reportPost({
    required String postId,
    required String category,
    required String details,
  }) async {
    final response = await _authorized(
      'POST',
      '/v1/reports/posts/${Uri.encodeComponent(postId)}',
      body: {'category': category, 'details': details},
    );
    if (response.statusCode != 201) {
      throw AuthException(_message(response, 'Post report could not be submitted.'));
    }
  }

  Future<String> getProfileVisibility() async {
    final response = await _authorized('GET', '/v1/me/privacy');
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Privacy settings could not be loaded.'));
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return data['profileVisibility'] as String? ?? 'public';
  }

  Future<String> setProfileVisibility(String visibility) async {
    if (!['public', 'private'].contains(visibility)) {
      throw const AuthException('Choose public or private profile visibility.');
    }
    final response = await _authorized('PATCH', '/v1/me/privacy', body: {'profileVisibility': visibility});
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'Privacy settings could not be updated.'));
    }
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return data['profileVisibility'] as String? ?? visibility;
  }

  Future<void> setRelationship({
    required String username,
    required String kind,
    required bool enabled,
  }) async {
    if (!['blocks', 'mutes'].contains(kind)) {
      throw const AuthException('Unsupported relationship action.');
    }
    final response = await _authorized(
      enabled ? 'POST' : 'DELETE',
      '/v1/$kind/${Uri.encodeComponent(username.trim())}',
    );
    if (response.statusCode != 200) {
      throw AuthException(_message(response, 'The action could not be completed.'));
    }
  }

  Future<http.Response> _authorized(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    _ensureConfigured();
    final token = await _storage.read(key: _tokenKey);
    if (token == null || token.isEmpty) {
      throw const AuthException('Your session has expired. Please log in again.');
    }
    final headers = <String, String>{
      'Authorization': 'Bearer $token',
      if (body != null) 'Content-Type': 'application/json',
    };
    final uri = _uri(path);
    switch (method) {
      case 'GET':
        return _client.get(uri, headers: headers).timeout(const Duration(seconds: 15));
      case 'PATCH':
        return _client.patch(uri, headers: headers, body: jsonEncode(body)).timeout(const Duration(seconds: 15));
      case 'POST':
        return _client.post(uri, headers: headers, body: body == null ? null : jsonEncode(body)).timeout(const Duration(seconds: 15));
      case 'DELETE':
        return _client.delete(uri, headers: headers).timeout(const Duration(seconds: 15));
      default:
        throw const AuthException('Unsupported request method.');
    }
  }

  Uri _uri(String path) => Uri.parse('$_baseUrl$path');

  void _ensureConfigured() {
    if (!isConfigured) {
      throw const AuthException(
        'The app API is not configured. Set API_BASE_URL to your HTTPS API address.',
      );
    }
  }

  String _message(http.Response response, String fallback) {
    try {
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      final error = data['error'];
      if (error is Map && error['message'] is String) {
        return error['message'] as String;
      }
    } catch (_) {
      // Use the generic fallback for unexpected response bodies.
    }
    return fallback;
  }
}
