import 'dart:convert';

import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:rv_brewing_sfa/services/local_database.dart';

void main() {
  late LocalDatabase db;

  setUp(() {
    db = LocalDatabase.forTesting(NativeDatabase.memory());
  });

  tearDown(() async {
    await db.close();
  });

  test('persists offline outlets, visits, collections and remaps local outlet IDs',
      () async {
    await db.upsertLocalOutlet(
      OutletsCompanion.insert(
        id: 'local-outlet-1',
        externalId: const Value('local-outlet-1'),
        name: 'Offline Bar',
        territoryId: 'terr-1',
        isLocalOnly: const Value(true),
        isDirty: const Value(true),
        syncStatus: const Value('pending'),
      ),
    );

    final visitTime = DateTime.utc(2026, 12, 2, 10, 0);
    await db.enqueueVisit(
      LocalVisitsCompanion.insert(
        localId: 'visit-uuid-1',
        outletId: 'local-outlet-1',
        outletName: 'Offline Bar',
        visitDatetime: visitTime,
        ourFacings: const Value(6),
        totalFacings: const Value(12),
        competitorObsJson: Value(jsonEncode([
          {'competitorBrand': 'Rival Brew', 'shelfFacings': 4}
        ])),
      ),
    );

    await db.enqueueCollection(
      LocalCollectionsCompanion.insert(
        localId: 'col-uuid-1',
        outletId: const Value('local-outlet-1'),
        outletName: const Value('Offline Bar'),
        amount: 25000,
        paymentMethod: 'mpesa',
        collectionDatetime: visitTime,
      ),
    );

    var counts = await db.getPendingCounts();
    expect(counts.outlets, 1);
    expect(counts.visits, 1);
    expect(counts.collections, 1);
    expect(counts.totalPending, 3);

    await db.remapOutletId(
      localOutletId: 'local-outlet-1',
      serverOutletId: 'server-outlet-uuid',
      serverJson: {
        'id': 'server-outlet-uuid',
        'name': 'Offline Bar',
        'territoryId': 'terr-1',
        'status': 'active',
        'outletType': 'retail',
      },
    );

    final pendingVisits = await db.getPendingVisits();
    expect(pendingVisits, hasLength(1));
    expect(pendingVisits.first.outletId, 'server-outlet-uuid');

    final pendingCols = await db.getPendingCollections();
    expect(pendingCols, hasLength(1));
    expect(pendingCols.first.outletId, 'server-outlet-uuid');

    counts = await db.getPendingCounts();
    expect(counts.outlets, 0);
    expect(counts.totalPending, 2);
  });

  test('records and resolves sync conflicts cleanly', () async {
    await db.recordConflict(
      entityType: 'Outlet',
      entityId: 'outlet-1',
      entityName: 'Karatina Depot',
      message: 'Modified concurrently',
      localSnapshot: {'name': 'Karatina Depot'},
      serverSnapshot: {'name': 'Karatina Main Depot'},
    );

    var conflicts = await db.getUnresolvedConflicts();
    expect(conflicts, hasLength(1));
    expect((await db.getPendingCounts()).conflicts, 1);

    await db.resolveConflict(conflicts.first.id);
    conflicts = await db.getUnresolvedConflicts();
    expect(conflicts, isEmpty);
  });
}
