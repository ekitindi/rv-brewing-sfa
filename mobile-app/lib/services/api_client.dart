import 'dart:convert';
import 'package:http/http.dart' as http;

import '../models/models.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;

  const ApiException(this.statusCode, this.message);

  @override
  String toString() => 'ApiException($statusCode): $message';
}

class ApiClient {
  final http.Client _client;
  final String Function() baseUrlProvider;
  final Future<String?> Function() accessTokenProvider;
  final Future<String?> Function() deviceIdProvider;
  final Future<String?> Function() onRefreshToken;

  ApiClient({
    http.Client? client,
    required this.baseUrlProvider,
    required this.accessTokenProvider,
    required this.deviceIdProvider,
    required this.onRefreshToken,
  }) : _client = client ?? http.Client();

  Uri _buildUri(String path, [Map<String, String>? query]) {
    final base = baseUrlProvider().trim().replaceAll(RegExp(r'/+$'), '');
    final uri = Uri.parse('$base$path');
    if (query == null || query.isEmpty) return uri;
    return uri.replace(queryParameters: query);
  }

  Future<Map<String, String>> _headers({
    bool includeAuth = true,
    String? overrideToken,
  }) async {
    final deviceId = await deviceIdProvider();
    final token = overrideToken ?? (includeAuth ? await accessTokenProvider() : null);
    return {
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId ?? 'mobile-unknown',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Future<dynamic> _send(
    String method,
    String path, {
    Object? body,
    Map<String, String>? query,
    bool includeAuth = true,
    bool allowRefreshRetry = true,
  }) async {
    final uri = _buildUri(path, query);
    final headers = await _headers(includeAuth: includeAuth);
    final encoded = body != null ? jsonEncode(body) : null;

    http.Response response = await _execute(method, uri, headers, encoded);

    if (response.statusCode == 401 && includeAuth && allowRefreshRetry) {
      final refreshed = await onRefreshToken();
      if (refreshed != null && refreshed.isNotEmpty) {
        final retryHeaders =
            await _headers(includeAuth: true, overrideToken: refreshed);
        response = await _execute(method, uri, retryHeaders, encoded);
      }
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      String msg = 'Request failed (${response.statusCode})';
      if (response.body.isNotEmpty) {
        try {
          final parsed = jsonDecode(response.body);
          if (parsed is Map<String, dynamic> && parsed['error'] != null) {
            msg = parsed['error'].toString();
          }
        } catch (_) {
          // Keep status message
        }
      }
      throw ApiException(response.statusCode, msg);
    }

    if (response.statusCode == 204 || response.body.isEmpty) {
      return null;
    }

    return jsonDecode(response.body);
  }

  Future<http.Response> _execute(
    String method,
    Uri uri,
    Map<String, String> headers,
    String? encodedBody,
  ) {
    switch (method) {
      case 'GET':
        return _client.get(uri, headers: headers).timeout(const Duration(seconds: 25));
      case 'POST':
        return _client
            .post(uri, headers: headers, body: encodedBody)
            .timeout(const Duration(seconds: 25));
      case 'PATCH':
        return _client
            .patch(uri, headers: headers, body: encodedBody)
            .timeout(const Duration(seconds: 25));
      default:
        throw ArgumentError('Unsupported HTTP method: $method');
    }
  }

  Future<Map<String, dynamic>> login(String phone, String password) async {
    final data = await _send(
      'POST',
      '/auth/login',
      body: {'phone': phone, 'password': password},
      includeAuth: false,
      allowRefreshRetry: false,
    );
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> refresh(String refreshToken) async {
    final data = await _send(
      'POST',
      '/auth/refresh',
      body: {'refreshToken': refreshToken},
      includeAuth: false,
      allowRefreshRetry: false,
    );
    return data as Map<String, dynamic>;
  }

  Future<void> logout(String refreshToken) async {
    await _send(
      'POST',
      '/auth/logout',
      body: {'refreshToken': refreshToken},
      includeAuth: false,
      allowRefreshRetry: false,
    );
  }

  Future<SyncBootstrapPayload> getBootstrap() async {
    final data = await _send('GET', '/sync/bootstrap');
    return SyncBootstrapPayload.fromJson(data as Map<String, dynamic>);
  }

  Future<Map<String, dynamic>> createOutlet(Map<String, dynamic> body) async {
    final data = await _send('POST', '/outlets', body: body);
    return data as Map<String, dynamic>;
  }

  Future<OutletSyncResponse> updateOutlet(
    String outletId,
    Map<String, dynamic> body,
  ) async {
    final data = await _send('PATCH', '/outlets/$outletId', body: body);
    return OutletSyncResponse.fromJson(data as Map<String, dynamic>);
  }

  Future<Map<String, dynamic>> createVisit(Map<String, dynamic> body) async {
    final data = await _send('POST', '/visits', body: body);
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> createCollection(Map<String, dynamic> body) async {
    final data = await _send('POST', '/collections', body: body);
    return data as Map<String, dynamic>;
  }
}
