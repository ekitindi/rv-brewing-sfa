import 'dart:convert';
import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../models/models.dart';

part 'local_database.g.dart';

class Outlets extends Table {
  TextColumn get id => text()();
  TextColumn get externalId => text().nullable()();
  TextColumn get name => text()();
  TextColumn get ownerContactName => text().nullable()();
  TextColumn get phone => text().nullable()();
  TextColumn get outletType => text().withDefault(const Constant('retail'))();
  RealColumn get latitude => real().nullable()();
  RealColumn get longitude => real().nullable()();
  TextColumn get territoryId => text()();
  TextColumn get assignedRepId => text().nullable()();
  TextColumn get status => text().withDefault(const Constant('active'))();
  TextColumn get photoPath => text().nullable()();
  DateTimeColumn get serverUpdatedAt => dateTime().nullable()();
  BoolColumn get isLocalOnly => boolean().withDefault(const Constant(false))();
  BoolColumn get isDirty => boolean().withDefault(const Constant(false))();
  TextColumn get syncStatus => text().withDefault(const Constant('synced'))();
  TextColumn get syncError => text().nullable()();

  @override
  Set<Column> get primaryKey => {id};
}

@DataClassName('Sku')
class Skus extends Table {
  TextColumn get id => text()();
  TextColumn get name => text()();
  TextColumn get code => text().nullable()();
  TextColumn get category => text().nullable()();
  TextColumn get uom => text().withDefault(const Constant('case'))();
  RealColumn get unitPrice => real()();
  BoolColumn get active => boolean().withDefault(const Constant(true))();

  @override
  Set<Column> get primaryKey => {id};
}

class LocalVisits extends Table {
  TextColumn get localId => text()();
  TextColumn get serverId => text().nullable()();
  TextColumn get outletId => text()();
  TextColumn get outletName => text()();
  DateTimeColumn get visitDatetime => dateTime()();
  RealColumn get gpsLat => real().nullable()();
  RealColumn get gpsLng => real().nullable()();
  TextColumn get generalComments => text().nullable()();
  IntColumn get ourFacings => integer().nullable()();
  IntColumn get totalFacings => integer().nullable()();
  TextColumn get shelfPhotoPath => text().nullable()();
  TextColumn get competitorObsJson => text().withDefault(const Constant('[]'))();
  TextColumn get deliveriesJson => text().withDefault(const Constant('[]'))();
  TextColumn get syncStatus => text().withDefault(const Constant('pending'))();
  TextColumn get syncError => text().nullable()();
  IntColumn get retryCount => integer().withDefault(const Constant(0))();
  DateTimeColumn get nextRetryAt => dateTime().nullable()();

  @override
  Set<Column> get primaryKey => {localId};
}

class LocalCollections extends Table {
  TextColumn get localId => text()();
  TextColumn get serverId => text().nullable()();
  TextColumn get outletId => text().nullable()();
  TextColumn get outletName => text().nullable()();
  RealColumn get amount => real()();
  TextColumn get currency => text().withDefault(const Constant('KES'))();
  TextColumn get paymentMethod => text()();
  DateTimeColumn get collectionDatetime => dateTime()();
  TextColumn get referenceNumber => text().nullable()();
  TextColumn get notes => text().nullable()();
  TextColumn get syncStatus => text().withDefault(const Constant('pending'))();
  TextColumn get syncError => text().nullable()();
  IntColumn get retryCount => integer().withDefault(const Constant(0))();
  DateTimeColumn get nextRetryAt => dateTime().nullable()();

  @override
  Set<Column> get primaryKey => {localId};
}

class SyncConflicts extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get entityType => text()();
  TextColumn get entityId => text()();
  TextColumn get targetName => text()();
  TextColumn get message => text()();
  TextColumn get localSnapshotJson => text()();
  TextColumn get serverSnapshotJson => text()();
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();
  BoolColumn get resolved => boolean().withDefault(const Constant(false))();
}

class CachedAppState extends Table {
  TextColumn get key => text()();
  TextColumn get valueJson => text()();
  DateTimeColumn get updatedAt => dateTime()();

  @override
  Set<Column> get primaryKey => {key};
}

QueryExecutor _openConnection() {
  return LazyDatabase(() async {
    final dbFolder = await getApplicationDocumentsDirectory();
    final file = File(p.join(dbFolder.path, 'rv_brewing_sfa.sqlite'));
    return NativeDatabase.createInBackground(file);
  });
}

@DriftDatabase(
  tables: [
    Outlets,
    Skus,
    LocalVisits,
    LocalCollections,
    SyncConflicts,
    CachedAppState,
  ],
)
class LocalDatabase extends _$LocalDatabase {
  LocalDatabase() : super(_openConnection());

  LocalDatabase.forTesting(super.e);

  @override
  int get schemaVersion => 1;

  // --- Key-Value App Cache ---

  Future<void> setCachedJson(String key, Object value) async {
    await into(cachedAppState).insertOnConflictUpdate(
      CachedAppStateCompanion.insert(
        key: key,
        valueJson: jsonEncode(value),
        updatedAt: DateTime.now().toUtc(),
      ),
    );
  }

  Future<Map<String, dynamic>?> getCachedJsonMap(String key) async {
    final row = await (select(cachedAppState)
          ..where((t) => t.key.equals(key)))
        .getSingleOrNull();
    if (row == null) return null;
    final decoded = jsonDecode(row.valueJson);
    return decoded is Map<String, dynamic> ? decoded : null;
  }

  Future<List<dynamic>?> getCachedJsonList(String key) async {
    final row = await (select(cachedAppState)
          ..where((t) => t.key.equals(key)))
        .getSingleOrNull();
    if (row == null) return null;
    final decoded = jsonDecode(row.valueJson);
    return decoded is List<dynamic> ? decoded : null;
  }

  Future<void> clearAllLocalData() async {
    await transaction(() async {
      await delete(localVisits).go();
      await delete(localCollections).go();
      await delete(syncConflicts).go();
      await delete(outlets).go();
      await delete(skus).go();
      await delete(cachedAppState).go();
    });
  }

  // --- Outlets ---

  Future<List<Outlet>> getOutlets({
    String? search,
    String? status,
    String? outletType,
  }) {
    final query = select(outlets);
    if (status != null && status.isNotEmpty) {
      query.where((t) => t.status.equals(status));
    }
    if (outletType != null && outletType.isNotEmpty) {
      query.where((t) => t.outletType.equals(outletType));
    }
    if (search != null && search.trim().isNotEmpty) {
      final needle = '%${search.trim()}%';
      query.where((t) => t.name.like(needle) | t.ownerContactName.like(needle));
    }
    query.orderBy([(t) => OrderingTerm.asc(t.name)]);
    return query.get();
  }

  Future<Outlet?> getOutletById(String id) {
    return (select(outlets)..where((t) => t.id.equals(id))).getSingleOrNull();
  }

  Future<void> upsertLocalOutlet(OutletsCompanion entry) async {
    await into(outlets).insertOnConflictUpdate(entry);
  }

  Future<List<Outlet>> getUnsyncedOutlets() {
    return (select(outlets)
          ..where((t) => t.isLocalOnly.equals(true) | t.isDirty.equals(true)))
        .get();
  }

  Future<void> remapOutletId({
    required String localOutletId,
    required String serverOutletId,
    required Map<String, dynamic> serverJson,
  }) async {
    await transaction(() async {
      await (update(localVisits)
            ..where((t) => t.outletId.equals(localOutletId)))
          .write(LocalVisitsCompanion(outletId: Value(serverOutletId)));

      await (update(localCollections)
            ..where((t) => t.outletId.equals(localOutletId)))
          .write(LocalCollectionsCompanion(outletId: Value(serverOutletId)));

      await (delete(outlets)..where((t) => t.id.equals(localOutletId))).go();

      await into(outlets).insertOnConflictUpdate(
        outletCompanionFromServerJson(serverJson),
      );
    });
  }

  Future<void> replaceCleanOutletsFromServer(
    List<Map<String, dynamic>> serverOutlets,
  ) async {
    await transaction(() async {
      final dirtyRows = await (select(outlets)
            ..where((t) => t.isLocalOnly.equals(true) | t.isDirty.equals(true)))
          .get();
      final dirtyIds = dirtyRows.map((o) => o.id).toSet();

      await (delete(outlets)
            ..where(
              (t) => t.isLocalOnly.equals(false) & t.isDirty.equals(false),
            ))
          .go();

      for (final json in serverOutlets) {
        final serverId = json['id'] as String;
        if (dirtyIds.contains(serverId)) {
          continue;
        }
        await into(outlets).insertOnConflictUpdate(
          outletCompanionFromServerJson(json),
        );
      }
    });
  }

  static OutletsCompanion outletCompanionFromServerJson(
    Map<String, dynamic> json,
  ) {
    return OutletsCompanion.insert(
      id: json['id'] as String,
      externalId: Value(json['externalId'] as String?),
      name: (json['name'] as String?) ?? '',
      ownerContactName: Value(json['ownerContactName'] as String?),
      phone: Value(json['phone'] as String?),
      outletType: Value((json['outletType'] as String?) ?? 'retail'),
      latitude: Value((json['latitude'] as num?)?.toDouble()),
      longitude: Value((json['longitude'] as num?)?.toDouble()),
      territoryId: (json['territoryId'] as String?) ?? '',
      assignedRepId: Value(json['assignedRepId'] as String?),
      status: Value((json['status'] as String?) ?? 'active'),
      serverUpdatedAt: Value(
        DateTime.tryParse((json['updatedAt'] as String?) ?? ''),
      ),
      isLocalOnly: const Value(false),
      isDirty: const Value(false),
      syncStatus: const Value('synced'),
      syncError: const Value(null),
    );
  }

  // --- SKUs ---

  Future<List<Sku>> getActiveSkus() {
    return (select(skus)
          ..where((t) => t.active.equals(true))
          ..orderBy([(t) => OrderingTerm.asc(t.name)]))
        .get();
  }

  Future<void> replaceSkusFromServer(List<Map<String, dynamic>> serverSkus) async {
    await transaction(() async {
      await delete(skus).go();
      for (final s in serverSkus) {
        await into(skus).insertOnConflictUpdate(
          SkusCompanion.insert(
            id: s['id'] as String,
            name: (s['name'] as String?) ?? '',
            code: Value(s['code'] as String?),
            category: Value(s['category'] as String?),
            uom: Value((s['uom'] as String?) ?? 'case'),
            unitPrice: (s['unitPrice'] as num?)?.toDouble() ?? 0,
            active: Value(s['active'] as bool? ?? true),
          ),
        );
      }
    });
  }

  // --- Visits ---

  Future<void> enqueueVisit(LocalVisitsCompanion entry) async {
    await into(localVisits).insertOnConflictUpdate(entry);
  }

  Future<List<LocalVisit>> getPendingVisits({bool includeDueOnly = true}) async {
    final rows = await (select(localVisits)
          ..where(
            (t) =>
                t.syncStatus.equals('pending') | t.syncStatus.equals('failed'),
          )
          ..orderBy([(t) => OrderingTerm.asc(t.visitDatetime)]))
        .get();
    if (!includeDueOnly) return rows;
    final now = DateTime.now().toUtc();
    return rows
        .where((r) => r.nextRetryAt == null || !r.nextRetryAt!.isAfter(now))
        .toList();
  }

  Future<List<LocalVisit>> getRecentVisits({int limit = 50}) {
    return (select(localVisits)
          ..orderBy([(t) => OrderingTerm.desc(t.visitDatetime)])
          ..limit(limit))
        .get();
  }

  Future<void> markVisitSynced(String localId, String serverId) async {
    await (update(localVisits)..where((t) => t.localId.equals(localId))).write(
      LocalVisitsCompanion(
        serverId: Value(serverId),
        syncStatus: const Value('synced'),
        syncError: const Value(null),
      ),
    );
  }

  Future<void> markVisitFailed(
    String localId,
    String error,
    int nextRetryCount,
    DateTime nextRetryAt,
  ) async {
    await (update(localVisits)..where((t) => t.localId.equals(localId))).write(
      LocalVisitsCompanion(
        syncStatus: const Value('failed'),
        syncError: Value(error),
        retryCount: Value(nextRetryCount),
        nextRetryAt: Value(nextRetryAt),
      ),
    );
  }

  // --- Collections ---

  Future<void> enqueueCollection(LocalCollectionsCompanion entry) async {
    await into(localCollections).insertOnConflictUpdate(entry);
  }

  Future<List<LocalCollection>> getPendingCollections({
    bool includeDueOnly = true,
  }) async {
    final rows = await (select(localCollections)
          ..where(
            (t) =>
                t.syncStatus.equals('pending') | t.syncStatus.equals('failed'),
          )
          ..orderBy([(t) => OrderingTerm.asc(t.collectionDatetime)]))
        .get();
    if (!includeDueOnly) return rows;
    final now = DateTime.now().toUtc();
    return rows
        .where((r) => r.nextRetryAt == null || !r.nextRetryAt!.isAfter(now))
        .toList();
  }

  Future<List<LocalCollection>> getRecentCollections({int limit = 50}) {
    return (select(localCollections)
          ..orderBy([(t) => OrderingTerm.desc(t.collectionDatetime)])
          ..limit(limit))
        .get();
  }

  Future<void> markCollectionSynced(String localId, String serverId) async {
    await (update(localCollections)..where((t) => t.localId.equals(localId)))
        .write(
      LocalCollectionsCompanion(
        serverId: Value(serverId),
        syncStatus: const Value('synced'),
        syncError: const Value(null),
      ),
    );
  }

  Future<void> markCollectionFailed(
    String localId,
    String error,
    int nextRetryCount,
    DateTime nextRetryAt,
  ) async {
    await (update(localCollections)..where((t) => t.localId.equals(localId)))
        .write(
      LocalCollectionsCompanion(
        syncStatus: const Value('failed'),
        syncError: Value(error),
        retryCount: Value(nextRetryCount),
        nextRetryAt: Value(nextRetryAt),
      ),
    );
  }

  Future<void> resetRetryTimers() async {
    await transaction(() async {
      await (update(localVisits)
            ..where((t) => t.syncStatus.equals('failed')))
          .write(
        const LocalVisitsCompanion(
          syncStatus: Value('pending'),
          nextRetryAt: Value(null),
        ),
      );
      await (update(localCollections)
            ..where((t) => t.syncStatus.equals('failed')))
          .write(
        const LocalCollectionsCompanion(
          syncStatus: Value('pending'),
          nextRetryAt: Value(null),
        ),
      );
    });
  }

  // --- Conflicts ---

  Future<void> recordConflict({
    required String entityType,
    required String entityId,
    required String entityName,
    required String message,
    required Map<String, dynamic> localSnapshot,
    required Map<String, dynamic> serverSnapshot,
  }) async {
    await into(syncConflicts).insert(
      SyncConflictsCompanion.insert(
        entityType: entityType,
        entityId: entityId,
        targetName: entityName,
        message: message,
        localSnapshotJson: jsonEncode(localSnapshot),
        serverSnapshotJson: jsonEncode(serverSnapshot),
      ),
    );
  }

  Future<List<SyncConflict>> getUnresolvedConflicts() {
    return (select(syncConflicts)
          ..where((t) => t.resolved.equals(false))
          ..orderBy([(t) => OrderingTerm.desc(t.createdAt)]))
        .get();
  }

  Future<void> resolveConflict(int id) async {
    await (update(syncConflicts)..where((t) => t.id.equals(id))).write(
      const SyncConflictsCompanion(resolved: Value(true)),
    );
  }

  // --- Queue Counts ---

  Future<PendingCounts> getPendingCounts() async {
    final outletRows = await getUnsyncedOutlets();
    final visitRows = await getPendingVisits(includeDueOnly: false);
    final colRows = await getPendingCollections(includeDueOnly: false);
    final conflictRows = await getUnresolvedConflicts();

    final failed = outletRows.where((o) => o.syncStatus == 'failed').length +
        visitRows.where((v) => v.syncStatus == 'failed').length +
        colRows.where((c) => c.syncStatus == 'failed').length;

    return PendingCounts(
      outlets: outletRows.length,
      visits: visitRows.length,
      collections: colRows.length,
      failed: failed,
      conflicts: conflictRows.length,
    );
  }
}
