// Local SQLite schema (via drift) mirroring the subset of server entities a rep
// needs offline: their assigned outlets, SKUs, and a pending-sync queue of visits.
//
// This is a skeleton — run `flutter pub run build_runner build` after filling in
// the table definitions below to generate the drift database code.
//
// Pattern: every capture screen writes to these local tables FIRST (so it works
// with zero signal), and a background SyncService (see sync_service.dart, to be
// built in Phase 3 item 6) pushes unsynced rows to the API whenever connectivity
// is available, then marks them synced.

import 'package:drift/drift.dart';

class Outlets extends Table {
  TextColumn get id => text()();
  TextColumn get name => text()();
  TextColumn get ownerContactName => text().nullable()();
  TextColumn get phone => text().nullable()();
  RealColumn get latitude => real().nullable()();
  RealColumn get longitude => real().nullable()();
  TextColumn get territoryId => text()();

  @override
  Set<Column> get primaryKey => {id};
}

class Skus extends Table {
  TextColumn get id => text()();
  TextColumn get name => text()();
  RealColumn get unitPrice => real()();

  @override
  Set<Column> get primaryKey => {id};
}

class PendingVisits extends Table {
  TextColumn get localId => text()(); // client-generated UUID, becomes the server id too
  TextColumn get outletId => text()();
  DateTimeColumn get visitDatetime => dateTime()();
  RealColumn get gpsLat => real().nullable()();
  RealColumn get gpsLng => real().nullable()();
  TextColumn get generalComments => text().nullable()();
  TextColumn get payloadJson => text()(); // full nested payload (competitor obs, SOS, deliveries)
  BoolColumn get synced => boolean().withDefault(const Constant(false))();

  @override
  Set<Column> get primaryKey => {localId};
}

// @DriftDatabase(tables: [Outlets, Skus, PendingVisits])
// class LocalDatabase extends _$LocalDatabase { ... }
// (generated class wiring omitted from this skeleton — see docs/SETUP.md §7)
