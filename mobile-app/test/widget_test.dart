import 'package:drift/native.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';

import 'package:rv_brewing_sfa/models/models.dart';
import 'package:rv_brewing_sfa/screens/login_screen.dart';
import 'package:rv_brewing_sfa/screens/performance_screen.dart';
import 'package:rv_brewing_sfa/services/api_client.dart';
import 'package:rv_brewing_sfa/services/auth_service.dart';
import 'package:rv_brewing_sfa/services/local_database.dart';
import 'package:rv_brewing_sfa/services/sync_service.dart';

void main() {
  late LocalDatabase db;
  late AuthService auth;
  late SyncService sync;

  setUp(() async {
    db = LocalDatabase.forTesting(NativeDatabase.memory());
    auth = AuthService(db: db);
    final mockClient = MockClient((_) async => http.Response('{}', 200));
    final apiClient = ApiClient(
      client: mockClient,
      baseUrlProvider: () => 'http://localhost:4001',
      accessTokenProvider: () async => null,
      deviceIdProvider: () async => 'test-device',
      onRefreshToken: () async => null,
    );
    sync = SyncService(
      db: db,
      apiClient: apiClient,
      enableBackgroundWatchers: false,
    );
    await sync.initialize();
  });

  tearDown(() async {
    sync.dispose();
    await db.close();
  });

  testWidgets('LoginScreen renders phone, password, and Sign In button',
      (tester) async {
    await tester.pumpWidget(
      MultiProvider(
        providers: [
          Provider<LocalDatabase>.value(value: db),
          ChangeNotifierProvider<AuthService>.value(value: auth),
          ChangeNotifierProvider<SyncService>.value(value: sync),
        ],
        child: const MaterialApp(home: LoginScreen()),
      ),
    );

    expect(find.text('Sales Force Field App'), findsOneWidget);
    expect(find.text('Phone Number'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Sign In & Sync'), findsOneWidget);
  });

  testWidgets('PerformanceScreen renders cached KPIs offline', (tester) async {
    final snapshot = RepPerformanceSnapshot(
      year: 2026,
      month: 11,
      quarter: 'Q4',
      mtd: const PeriodSalesKpi(
        salesTarget: 5000,
        salesActual: 3500,
        achievementPct: 0.7,
        salesBilled: 200000,
        collectionsReceived: 180000,
        collectionRate: 0.9,
        actionTier: 'maintain',
      ),
      qtd: const PeriodSalesKpi(
        salesTarget: 15000,
        salesActual: 12000,
        achievementPct: 0.8,
        salesBilled: 600000,
        collectionsReceived: 510000,
        collectionRate: 0.85,
        actionTier: 'maintain',
      ),
      ytd: const PeriodSalesKpi(
        salesTarget: 50000,
        salesActual: 45000,
        achievementPct: 0.9,
      ),
      peerRank: 3,
      totalReps: 16,
      syncedAt: DateTime.utc(2026, 12, 2, 12, 0),
    );

    await db.setCachedJson('rep_performance_snapshot', snapshot.toJson());
    await sync.refreshLocalState();

    await tester.pumpWidget(
      MultiProvider(
        providers: [
          Provider<LocalDatabase>.value(value: db),
          ChangeNotifierProvider<AuthService>.value(value: auth),
          ChangeNotifierProvider<SyncService>.value(value: sync),
        ],
        child: const MaterialApp(
          home: Scaffold(body: PerformanceScreen()),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('MTD Sales Volume'), findsOneWidget);
    expect(find.text('3,500 cases'), findsOneWidget);
    expect(find.text('Rank #3/16'), findsOneWidget);
  });
}
