import 'dart:convert';

import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:rv_brewing_sfa/services/api_client.dart';
import 'package:rv_brewing_sfa/services/local_database.dart';
import 'package:rv_brewing_sfa/services/sync_service.dart';

void main() {
  late LocalDatabase db;

  setUp(() {
    db = LocalDatabase.forTesting(NativeDatabase.memory());
  });

  tearDown(() async {
    await db.close();
  });

  test('pushes offline outlet -> remaps ID -> pushes visit/collection -> flags conflict -> pulls bootstrap',
      () async {
    final calls = <String>[];

    final mockHttp = MockClient((request) async {
      calls.add('${request.method} ${request.url.path}');
      expect(request.headers['X-Device-Id'], 'device-test-1');

      if (request.method == 'POST' && request.url.path == '/outlets') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['externalId'], 'local-o-1');
        return http.Response(
          jsonEncode({
            'id': 'srv-o-1',
            'externalId': 'local-o-1',
            'name': body['name'],
            'territoryId': 'terr-1',
            'outletType': 'retail',
            'status': 'active',
            'updatedAt': '2026-12-02T12:00:00.000Z',
          }),
          201,
        );
      }

      if (request.method == 'PATCH' && request.url.path == '/outlets/srv-o-2') {
        return http.Response(
          jsonEncode({
            'id': 'srv-o-2',
            'name': 'Edited Outlet',
            'territoryId': 'terr-1',
            'outletType': 'retail',
            'status': 'active',
            'conflict': true,
            'updatedAt': '2026-12-02T12:05:00.000Z',
          }),
          200,
        );
      }

      if (request.method == 'POST' && request.url.path == '/visits') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['outletId'], 'srv-o-1');
        expect(body['externalId'], 'v-local-1');
        return http.Response(
          jsonEncode({'id': 'srv-v-1', 'outletId': 'srv-o-1'}),
          201,
        );
      }

      if (request.method == 'POST' && request.url.path == '/collections') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['outletId'], 'srv-o-1');
        expect(body['externalId'], 'c-local-1');
        return http.Response(
          jsonEncode({'id': 'srv-c-1', 'amount': 8000}),
          201,
        );
      }

      if (request.method == 'GET' && request.url.path == '/sync/bootstrap') {
        return http.Response(
          jsonEncode({
            'serverTime': '2026-12-02T12:10:00.000Z',
            'user': {
              'id': 'rep-1',
              'name': 'Florence',
              'phone': '0700000010',
              'role': 'rep',
              'region': {'id': 'reg-1', 'name': 'Central'},
              'territory': {'id': 'terr-1', 'name': 'Nyeri'},
            },
            'regions': [
              {
                'id': 'reg-1',
                'name': 'Central',
                'territories': [
                  {'id': 'terr-1', 'name': 'Nyeri', 'regionId': 'reg-1'}
                ],
              }
            ],
            'outlets': [
              {
                'id': 'srv-o-1',
                'name': 'New Offline Bar',
                'territoryId': 'terr-1',
                'outletType': 'retail',
                'status': 'active',
              },
              {
                'id': 'srv-o-2',
                'name': 'Edited Outlet',
                'territoryId': 'terr-1',
                'outletType': 'retail',
                'status': 'active',
              },
            ],
            'skus': [
              {'id': 'sku-1', 'name': 'STAR ICE #1', 'unitPrice': 1200},
            ],
            'latestPeriod': {'year': 2026, 'month': 11, 'quarter': 'Q4'},
            'performance': {
              'mtd': {
                'salesTarget': 5000,
                'salesActual': 4000,
                'achievementPct': 0.8,
                'salesBilled': 100000,
                'collectionsReceived': 90000,
                'collectionRate': 0.9,
                'actionTier': 'maintain',
              },
              'qtd': {
                'salesTarget': 15000,
                'salesActual': 12000,
                'achievementPct': 0.8,
                'salesBilled': 300000,
                'collectionsReceived': 270000,
                'collectionRate': 0.9,
                'actionTier': 'maintain',
              },
              'ytd': {
                'salesTarget': 50000,
                'salesActual': 45000,
                'achievementPct': 0.9,
              },
              'peerRank': 2,
              'totalReps': 16,
            },
          }),
          200,
        );
      }

      return http.Response('Not found', 404);
    });

    final apiClient = ApiClient(
      client: mockHttp,
      baseUrlProvider: () => 'http://localhost:4001',
      accessTokenProvider: () async => 'jwt-token',
      deviceIdProvider: () async => 'device-test-1',
      onRefreshToken: () async => null,
    );

    final sync = SyncService(
      db: db,
      apiClient: apiClient,
      enableBackgroundWatchers: false,
    );
    await sync.initialize();

    // Seed 1 new local outlet, 1 dirty existing outlet, 1 visit, and 1 collection.
    await db.upsertLocalOutlet(
      OutletsCompanion.insert(
        id: 'local-o-1',
        externalId: const Value('local-o-1'),
        name: 'New Offline Bar',
        territoryId: 'terr-1',
        isLocalOnly: const Value(true),
        isDirty: const Value(true),
        syncStatus: const Value('pending'),
      ),
    );
    await db.upsertLocalOutlet(
      OutletsCompanion.insert(
        id: 'srv-o-2',
        name: 'Edited Outlet',
        territoryId: 'terr-1',
        serverUpdatedAt: Value(DateTime.utc(2026, 12, 2, 10, 0)),
        isLocalOnly: const Value(false),
        isDirty: const Value(true),
        syncStatus: const Value('pending'),
      ),
    );
    await db.enqueueVisit(
      LocalVisitsCompanion.insert(
        localId: 'v-local-1',
        outletId: 'local-o-1',
        outletName: 'New Offline Bar',
        visitDatetime: DateTime.utc(2026, 12, 2, 11, 0),
      ),
    );
    await db.enqueueCollection(
      LocalCollectionsCompanion.insert(
        localId: 'c-local-1',
        outletId: const Value('local-o-1'),
        outletName: const Value('New Offline Bar'),
        amount: 8000,
        paymentMethod: 'cash',
        collectionDatetime: DateTime.utc(2026, 12, 2, 11, 5),
      ),
    );

    await sync.syncNow(force: true);

    expect(calls, [
      'POST /outlets',
      'PATCH /outlets/srv-o-2',
      'POST /visits',
      'POST /collections',
      'GET /sync/bootstrap',
    ]);

    expect(sync.counts.totalPending, 0);
    expect(sync.counts.conflicts, 1);
    expect(sync.performance, isNotNull);
    expect(sync.performance!.mtd.salesActual, 4000);
    expect(sync.performance!.peerRank, 2);
    expect(await db.getActiveSkus(), hasLength(1));

    sync.dispose();
  });
}
