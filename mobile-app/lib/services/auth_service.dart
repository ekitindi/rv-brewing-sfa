import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:uuid/uuid.dart';

import '../config/env.dart';
import '../models/models.dart';
import 'api_client.dart';
import 'local_database.dart';

class AuthService extends ChangeNotifier {
  static const _tokenKey = 'sfa_access_token';
  static const _refreshTokenKey = 'sfa_refresh_token';
  static const _baseUrlKey = 'sfa_api_base_url';
  static const _deviceIdKey = 'sfa_device_id';
  static const _cachedUserKey = 'auth_user_profile';

  final LocalDatabase _db;
  final FlutterSecureStorage _storage;
  late final ApiClient apiClient;

  bool _initializing = true;
  UserProfile? _user;
  String _apiBaseUrl = defaultApiBaseUrl;
  String? _cachedAccessToken;
  String? _cachedDeviceId;
  Future<String?>? _refreshInFlight;

  AuthService({
    required LocalDatabase db,
    FlutterSecureStorage? storage,
  })  : _db = db,
        _storage = storage ?? const FlutterSecureStorage() {
    apiClient = ApiClient(
      baseUrlProvider: () => _apiBaseUrl,
      accessTokenProvider: getAccessToken,
      deviceIdProvider: getDeviceId,
      onRefreshToken: refreshSession,
    );
  }

  bool get initializing => _initializing;
  bool get isAuthenticated => _user != null;
  UserProfile? get user => _user;
  String get apiBaseUrl => _apiBaseUrl;
  String get deviceId => _cachedDeviceId ?? 'mobile-device';

  Future<void> initialize() async {
    _initializing = true;
    notifyListeners();
    try {
      final savedUrl = await _storage.read(key: _baseUrlKey);
      if (savedUrl != null && savedUrl.trim().isNotEmpty) {
        _apiBaseUrl = savedUrl.trim();
      }

      _cachedDeviceId = await _storage.read(key: _deviceIdKey);
      if (_cachedDeviceId == null || _cachedDeviceId!.isEmpty) {
        _cachedDeviceId = 'android-${const Uuid().v4().substring(0, 12)}';
        await _storage.write(key: _deviceIdKey, value: _cachedDeviceId);
      }

      _cachedAccessToken = await _storage.read(key: _tokenKey);
      final cachedJson = await _db.getCachedJsonMap(_cachedUserKey);
      if (cachedJson != null && _cachedAccessToken != null) {
        _user = UserProfile.fromJson(cachedJson);
      }
    } catch (_) {
      // Fall back to unauthenticated state if local storage fails.
    } finally {
      _initializing = false;
      notifyListeners();
    }
  }

  Future<String?> getAccessToken() async {
    _cachedAccessToken ??= await _storage.read(key: _tokenKey);
    return _cachedAccessToken;
  }

  Future<String?> getDeviceId() async {
    if (_cachedDeviceId != null) return _cachedDeviceId;
    _cachedDeviceId = await _storage.read(key: _deviceIdKey);
    return _cachedDeviceId ?? 'mobile-device';
  }

  Future<void> setApiBaseUrl(String url) async {
    final trimmed = url.trim().replaceAll(RegExp(r'/+$'), '');
    if (trimmed.isEmpty) return;
    _apiBaseUrl = trimmed;
    await _storage.write(key: _baseUrlKey, value: trimmed);
    notifyListeners();
  }

  Future<UserProfile> login(String phone, String password) async {
    final res = await apiClient.login(phone.trim(), password);
    final token = res['token'] as String;
    final refreshToken = res['refreshToken'] as String?;
    final profile = UserProfile.fromJson(res['user'] as Map<String, dynamic>);

    _cachedAccessToken = token;
    _user = profile;

    await _storage.write(key: _tokenKey, value: token);
    if (refreshToken != null) {
      await _storage.write(key: _refreshTokenKey, value: refreshToken);
    }
    await _db.setCachedJson(_cachedUserKey, profile.toJson());
    notifyListeners();
    return profile;
  }

  Future<String?> refreshSession() async {
    if (_refreshInFlight != null) {
      return _refreshInFlight;
    }

    _refreshInFlight = () async {
      try {
        final refreshToken = await _storage.read(key: _refreshTokenKey);
        if (refreshToken == null || refreshToken.isEmpty) return null;

        final res = await apiClient.refresh(refreshToken);
        final nextToken = res['token'] as String;
        final nextRefresh = res['refreshToken'] as String?;
        final profile =
            UserProfile.fromJson(res['user'] as Map<String, dynamic>);

        _cachedAccessToken = nextToken;
        _user = profile;
        await _storage.write(key: _tokenKey, value: nextToken);
        if (nextRefresh != null) {
          await _storage.write(key: _refreshTokenKey, value: nextRefresh);
        }
        await _db.setCachedJson(_cachedUserKey, profile.toJson());
        notifyListeners();
        return nextToken;
      } catch (_) {
        return null;
      } finally {
        _refreshInFlight = null;
      }
    }();

    return _refreshInFlight;
  }

  Future<void> updateCachedProfile(UserProfile profile) async {
    _user = profile;
    await _db.setCachedJson(_cachedUserKey, profile.toJson());
    notifyListeners();
  }

  Future<void> logout() async {
    try {
      final refreshToken = await _storage.read(key: _refreshTokenKey);
      if (refreshToken != null && refreshToken.isNotEmpty) {
        await apiClient.logout(refreshToken);
      }
    } catch (_) {
      // Allow offline sign-out without blocking on network.
    } finally {
      _cachedAccessToken = null;
      _user = null;
      await _storage.delete(key: _tokenKey);
      await _storage.delete(key: _refreshTokenKey);
      await _db.clearAllLocalData();
      notifyListeners();
    }
  }
}
