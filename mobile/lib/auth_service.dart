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
    final response = await _client
        .get(_uri('/v1/users/${Uri.encodeComponent(username.trim())}'))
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
