import 'dart:async';
import 'dart:convert';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:drift/drift.dart';
import 'package:flutter/foundation.dart';

import '../models/models.dart';
import 'api_client.dart';
import 'local_database.dart';

class SyncService extends ChangeNotifier {
  static const _perfCacheKey = 'rep_performance_snapshot';
  static const _territoriesCacheKey = 'territories_cache';
  static const _lastSyncCacheKey = 'last_synced_at';

  final LocalDatabase _db;
  final ApiClient _apiClient;
  final Future<void> Function(UserProfile profile)? _onUserProfileUpdated;
  final bool _enableBackgroundWatchers;

  StreamSubscription<List<ConnectivityResult>>? _connSub;
  Timer? _periodicTimer;
  Future<void>? _inFlightSync;

  bool _isOnline = true;
  bool _isSyncing = false;
  PendingCounts _counts = const PendingCounts();
  RepPerformanceSnapshot? _performance;
  List<TerritoryOption> _territories = const [];
  DateTime? _lastSyncedAt;
  String? _lastError;

  SyncService({
    required LocalDatabase db,
    required ApiClient apiClient,
    Future<void> Function(UserProfile profile)? onUserProfileUpdated,
    bool enableBackgroundWatchers = true,
  })  : _db = db,
        _apiClient = apiClient,
        _onUserProfileUpdated = onUserProfileUpdated,
        _enableBackgroundWatchers = enableBackgroundWatchers;

  bool get isOnline => _isOnline;
  bool get isSyncing => _isSyncing;
  PendingCounts get counts => _counts;
  RepPerformanceSnapshot? get performance => _performance;
  List<TerritoryOption> get territories => _territories;
  DateTime? get lastSyncedAt => _lastSyncedAt;
  String? get lastError => _lastError;

  Future<void> initialize() async {
    await refreshLocalState();

    if (!_enableBackgroundWatchers) return;

    try {
      final results = await Connectivity().checkConnectivity();
      _isOnline = results.any((r) => r != ConnectivityResult.none);
      notifyListeners();

      _connSub = Connectivity().onConnectivityChanged.listen((results) {
        final nextOnline = results.any((r) => r != ConnectivityResult.none);
        final becameOnline = !_isOnline && nextOnline;
        _isOnline = nextOnline;
        notifyListeners();
        if (becameOnline) {
          unawaited(syncNow());
        }
      });
    } catch (_) {
      // Safe fallback when platform connectivity plugin isn't mocked in tests.
    }

    _periodicTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      if (_isOnline && _counts.totalPending > 0 && !_isSyncing) {
        unawaited(syncNow());
      }
    });
  }

  Future<void> refreshLocalState() async {
    _counts = await _db.getPendingCounts();

    final perfMap = await _db.getCachedJsonMap(_perfCacheKey);
    if (perfMap != null) {
      _performance = RepPerformanceSnapshot.fromJson(perfMap);
    } else {
      _performance = null;
    }

    final tList = await _db.getCachedJsonList(_territoriesCacheKey);
    if (tList != null) {
      _territories = tList
          .whereType<Map<String, dynamic>>()
          .map(TerritoryOption.fromJson)
          .toList();
    } else {
      _territories = const [];
    }

    final syncMeta = await _db.getCachedJsonMap(_lastSyncCacheKey);
    if (syncMeta != null && syncMeta['syncedAt'] is String) {
      _lastSyncedAt = DateTime.tryParse(syncMeta['syncedAt'] as String);
    } else {
      _lastSyncedAt = null;
    }

    notifyListeners();
  }

  Duration computeBackoff(int retryCount) {
    final shift = retryCount.clamp(0, 5);
    final secs = 30 * (1 << shift);
    return Duration(seconds: secs > 900 ? 900 : secs);
  }

  Future<void> syncNow({bool force = false}) {
    if (_inFlightSync != null) {
      return _inFlightSync!;
    }

    _inFlightSync = _runSync(force: force).whenComplete(() {
      _inFlightSync = null;
    });
    return _inFlightSync!;
  }

  Future<void> _runSync({required bool force}) async {
    if (force) {
      await _db.resetRetryTimers();
    }

    _isSyncing = true;
    _lastError = null;
    notifyListeners();

    try {
      // 1. Push local / edited outlets first so visits/collections can remap temporary IDs.
      final unsyncedOutlets = await _db.getUnsyncedOutlets();
      for (final o in unsyncedOutlets) {
        await _pushOutlet(o);
      }

      // 2. Push pending visits (atomic payload with competitor obs, share-of-shelf, deliveries).
      final pendingVisits = await _db.getPendingVisits(includeDueOnly: !force);
      for (final v in pendingVisits) {
        await _pushVisit(v);
      }

      // 3. Push pending collections.
      final pendingCols = await _db.getPendingCollections(includeDueOnly: !force);
      for (final c in pendingCols) {
        await _pushCollection(c);
      }

      // 4. Pull fresh server bootstrap snapshot (refreshes clean outlets, SKUs, and KPIs).
      final bootstrap = await _apiClient.getBootstrap();
      await _db.replaceCleanOutletsFromServer(bootstrap.outlets);
      await _db.replaceSkusFromServer(bootstrap.skus);
      await _db.setCachedJson(_perfCacheKey, bootstrap.performance.toJson());
      await _db.setCachedJson(
        _territoriesCacheKey,
        bootstrap.territories.map((t) => t.toJson()).toList(),
      );
      await _db.setCachedJson(
        _lastSyncCacheKey,
        {'syncedAt': bootstrap.serverTime},
      );

      if (_onUserProfileUpdated != null) {
        await _onUserProfileUpdated(bootstrap.user);
      }

      _isOnline = true;
    } catch (e) {
      _lastError = e.toString();
      if (_lastError!.contains('SocketException') ||
          _lastError!.contains('ClientException')) {
        _isOnline = false;
      }
    } finally {
      _isSyncing = false;
      await refreshLocalState();
    }
  }

  Future<void> _pushOutlet(Outlet o) async {
    try {
      if (o.isLocalOnly) {
        final created = await _apiClient.createOutlet({
          'name': o.name,
          if (o.ownerContactName != null) 'ownerContactName': o.ownerContactName,
          if (o.phone != null) 'phone': o.phone,
          'outletType': o.outletType,
          if (o.latitude != null) 'latitude': o.latitude,
          if (o.longitude != null) 'longitude': o.longitude,
          'territoryId': o.territoryId,
          'externalId': o.externalId ?? o.id,
        });
        final serverId = created['id'] as String;
        await _db.remapOutletId(
          localOutletId: o.id,
          serverOutletId: serverId,
          serverJson: created,
        );
      } else if (o.isDirty) {
        final res = await _apiClient.updateOutlet(o.id, {
          'name': o.name,
          'ownerContactName': o.ownerContactName,
          'phone': o.phone,
          'outletType': o.outletType,
          'latitude': o.latitude,
          'longitude': o.longitude,
          'territoryId': o.territoryId,
          'status': o.status,
          if (o.serverUpdatedAt != null)
            'expectedUpdatedAt': o.serverUpdatedAt!.toUtc().toIso8601String(),
        });

        if (res.conflict) {
          await _db.recordConflict(
            entityType: 'Outlet',
            entityId: o.id,
            entityName: o.name,
            message:
                'Outlet was modified on the server while edited offline (last-write-wins applied).',
            localSnapshot: {
              'name': o.name,
              'phone': o.phone,
              'status': o.status,
              'expectedUpdatedAt': o.serverUpdatedAt?.toIso8601String(),
            },
            serverSnapshot: res.outlet,
          );
        }

        await _db.upsertLocalOutlet(
          LocalDatabase.outletCompanionFromServerJson(res.outlet),
        );
      }
    } catch (e) {
      await _db.upsertLocalOutlet(
        OutletsCompanion(
          id: Value(o.id),
          syncStatus: const Value('failed'),
          syncError: Value(e.toString()),
        ),
      );
    }
  }

  Future<void> _pushVisit(LocalVisit v) async {
    try {
      final compRaw = jsonDecode(v.competitorObsJson) as List<dynamic>;
      final delRaw = jsonDecode(v.deliveriesJson) as List<dynamic>;
      final deliveriesApi = delRaw
          .whereType<Map<String, dynamic>>()
          .map(DeliveryDraft.fromJson)
          .map((d) => d.toApiJson())
          .toList();

      final body = <String, dynamic>{
        'outletId': v.outletId,
        'visitDatetime': v.visitDatetime.toUtc().toIso8601String(),
        'externalId': v.localId,
        if (v.gpsLat != null) 'gpsLat': v.gpsLat,
        if (v.gpsLng != null) 'gpsLng': v.gpsLng,
        if (v.generalComments != null && v.generalComments!.isNotEmpty)
          'generalComments': v.generalComments,
        if (v.ourFacings != null && v.totalFacings != null)
          'shareOfShelf': {
            'ourFacings': v.ourFacings,
            'totalFacings': v.totalFacings,
          },
        'competitorObservations': compRaw,
        'deliveries': deliveriesApi,
      };

      final created = await _apiClient.createVisit(body);
      await _db.markVisitSynced(v.localId, created['id'] as String);
    } catch (e) {
      final nextRetry = v.retryCount + 1;
      await _db.markVisitFailed(
        v.localId,
        e.toString(),
        nextRetry,
        DateTime.now().toUtc().add(computeBackoff(v.retryCount)),
      );
    }
  }

  Future<void> _pushCollection(LocalCollection c) async {
    try {
      final body = <String, dynamic>{
        if (c.outletId != null && c.outletId!.isNotEmpty) 'outletId': c.outletId,
        'amount': c.amount,
        'currency': c.currency,
        'paymentMethod': c.paymentMethod,
        'collectionDatetime': c.collectionDatetime.toUtc().toIso8601String(),
        'externalId': c.localId,
        if (c.referenceNumber != null && c.referenceNumber!.isNotEmpty)
          'referenceNumber': c.referenceNumber,
        if (c.notes != null && c.notes!.isNotEmpty) 'notes': c.notes,
      };

      final created = await _apiClient.createCollection(body);
      await _db.markCollectionSynced(c.localId, created['id'] as String);
    } catch (e) {
      final nextRetry = c.retryCount + 1;
      await _db.markCollectionFailed(
        c.localId,
        e.toString(),
        nextRetry,
        DateTime.now().toUtc().add(computeBackoff(c.retryCount)),
      );
    }
  }

  @override
  void dispose() {
    _connSub?.cancel();
    _periodicTimer?.cancel();
    super.dispose();
  }
}
