// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'local_database.dart';

// ignore_for_file: type=lint
class $OutletsTable extends Outlets with TableInfo<$OutletsTable, Outlet> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $OutletsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
      'id', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _externalIdMeta =
      const VerificationMeta('externalId');
  @override
  late final GeneratedColumn<String> externalId = GeneratedColumn<String>(
      'external_id', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _nameMeta = const VerificationMeta('name');
  @override
  late final GeneratedColumn<String> name = GeneratedColumn<String>(
      'name', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _ownerContactNameMeta =
      const VerificationMeta('ownerContactName');
  @override
  late final GeneratedColumn<String> ownerContactName = GeneratedColumn<String>(
      'owner_contact_name', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _phoneMeta = const VerificationMeta('phone');
  @override
  late final GeneratedColumn<String> phone = GeneratedColumn<String>(
      'phone', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _outletTypeMeta =
      const VerificationMeta('outletType');
  @override
  late final GeneratedColumn<String> outletType = GeneratedColumn<String>(
      'outlet_type', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('retail'));
  static const VerificationMeta _latitudeMeta =
      const VerificationMeta('latitude');
  @override
  late final GeneratedColumn<double> latitude = GeneratedColumn<double>(
      'latitude', aliasedName, true,
      type: DriftSqlType.double, requiredDuringInsert: false);
  static const VerificationMeta _longitudeMeta =
      const VerificationMeta('longitude');
  @override
  late final GeneratedColumn<double> longitude = GeneratedColumn<double>(
      'longitude', aliasedName, true,
      type: DriftSqlType.double, requiredDuringInsert: false);
  static const VerificationMeta _territoryIdMeta =
      const VerificationMeta('territoryId');
  @override
  late final GeneratedColumn<String> territoryId = GeneratedColumn<String>(
      'territory_id', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _assignedRepIdMeta =
      const VerificationMeta('assignedRepId');
  @override
  late final GeneratedColumn<String> assignedRepId = GeneratedColumn<String>(
      'assigned_rep_id', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _statusMeta = const VerificationMeta('status');
  @override
  late final GeneratedColumn<String> status = GeneratedColumn<String>(
      'status', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('active'));
  static const VerificationMeta _photoPathMeta =
      const VerificationMeta('photoPath');
  @override
  late final GeneratedColumn<String> photoPath = GeneratedColumn<String>(
      'photo_path', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _serverUpdatedAtMeta =
      const VerificationMeta('serverUpdatedAt');
  @override
  late final GeneratedColumn<DateTime> serverUpdatedAt =
      GeneratedColumn<DateTime>('server_updated_at', aliasedName, true,
          type: DriftSqlType.dateTime, requiredDuringInsert: false);
  static const VerificationMeta _isLocalOnlyMeta =
      const VerificationMeta('isLocalOnly');
  @override
  late final GeneratedColumn<bool> isLocalOnly = GeneratedColumn<bool>(
      'is_local_only', aliasedName, false,
      type: DriftSqlType.bool,
      requiredDuringInsert: false,
      defaultConstraints: GeneratedColumn.constraintIsAlways(
          'CHECK ("is_local_only" IN (0, 1))'),
      defaultValue: const Constant(false));
  static const VerificationMeta _isDirtyMeta =
      const VerificationMeta('isDirty');
  @override
  late final GeneratedColumn<bool> isDirty = GeneratedColumn<bool>(
      'is_dirty', aliasedName, false,
      type: DriftSqlType.bool,
      requiredDuringInsert: false,
      defaultConstraints:
          GeneratedColumn.constraintIsAlways('CHECK ("is_dirty" IN (0, 1))'),
      defaultValue: const Constant(false));
  static const VerificationMeta _syncStatusMeta =
      const VerificationMeta('syncStatus');
  @override
  late final GeneratedColumn<String> syncStatus = GeneratedColumn<String>(
      'sync_status', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('synced'));
  static const VerificationMeta _syncErrorMeta =
      const VerificationMeta('syncError');
  @override
  late final GeneratedColumn<String> syncError = GeneratedColumn<String>(
      'sync_error', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  @override
  List<GeneratedColumn> get $columns => [
        id,
        externalId,
        name,
        ownerContactName,
        phone,
        outletType,
        latitude,
        longitude,
        territoryId,
        assignedRepId,
        status,
        photoPath,
        serverUpdatedAt,
        isLocalOnly,
        isDirty,
        syncStatus,
        syncError
      ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'outlets';
  @override
  VerificationContext validateIntegrity(Insertable<Outlet> instance,
      {bool isInserting = false}) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('external_id')) {
      context.handle(
          _externalIdMeta,
          externalId.isAcceptableOrUnknown(
              data['external_id']!, _externalIdMeta));
    }
    if (data.containsKey('name')) {
      context.handle(
          _nameMeta, name.isAcceptableOrUnknown(data['name']!, _nameMeta));
    } else if (isInserting) {
      context.missing(_nameMeta);
    }
    if (data.containsKey('owner_contact_name')) {
      context.handle(
          _ownerContactNameMeta,
          ownerContactName.isAcceptableOrUnknown(
              data['owner_contact_name']!, _ownerContactNameMeta));
    }
    if (data.containsKey('phone')) {
      context.handle(
          _phoneMeta, phone.isAcceptableOrUnknown(data['phone']!, _phoneMeta));
    }
    if (data.containsKey('outlet_type')) {
      context.handle(
          _outletTypeMeta,
          outletType.isAcceptableOrUnknown(
              data['outlet_type']!, _outletTypeMeta));
    }
    if (data.containsKey('latitude')) {
      context.handle(_latitudeMeta,
          latitude.isAcceptableOrUnknown(data['latitude']!, _latitudeMeta));
    }
    if (data.containsKey('longitude')) {
      context.handle(_longitudeMeta,
          longitude.isAcceptableOrUnknown(data['longitude']!, _longitudeMeta));
    }
    if (data.containsKey('territory_id')) {
      context.handle(
          _territoryIdMeta,
          territoryId.isAcceptableOrUnknown(
              data['territory_id']!, _territoryIdMeta));
    } else if (isInserting) {
      context.missing(_territoryIdMeta);
    }
    if (data.containsKey('assigned_rep_id')) {
      context.handle(
          _assignedRepIdMeta,
          assignedRepId.isAcceptableOrUnknown(
              data['assigned_rep_id']!, _assignedRepIdMeta));
    }
    if (data.containsKey('status')) {
      context.handle(_statusMeta,
          status.isAcceptableOrUnknown(data['status']!, _statusMeta));
    }
    if (data.containsKey('photo_path')) {
      context.handle(_photoPathMeta,
          photoPath.isAcceptableOrUnknown(data['photo_path']!, _photoPathMeta));
    }
    if (data.containsKey('server_updated_at')) {
      context.handle(
          _serverUpdatedAtMeta,
          serverUpdatedAt.isAcceptableOrUnknown(
              data['server_updated_at']!, _serverUpdatedAtMeta));
    }
    if (data.containsKey('is_local_only')) {
      context.handle(
          _isLocalOnlyMeta,
          isLocalOnly.isAcceptableOrUnknown(
              data['is_local_only']!, _isLocalOnlyMeta));
    }
    if (data.containsKey('is_dirty')) {
      context.handle(_isDirtyMeta,
          isDirty.isAcceptableOrUnknown(data['is_dirty']!, _isDirtyMeta));
    }
    if (data.containsKey('sync_status')) {
      context.handle(
          _syncStatusMeta,
          syncStatus.isAcceptableOrUnknown(
              data['sync_status']!, _syncStatusMeta));
    }
    if (data.containsKey('sync_error')) {
      context.handle(_syncErrorMeta,
          syncError.isAcceptableOrUnknown(data['sync_error']!, _syncErrorMeta));
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  Outlet map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return Outlet(
      id: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}id'])!,
      externalId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}external_id']),
      name: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}name'])!,
      ownerContactName: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}owner_contact_name']),
      phone: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}phone']),
      outletType: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}outlet_type'])!,
      latitude: attachedDatabase.typeMapping
          .read(DriftSqlType.double, data['${effectivePrefix}latitude']),
      longitude: attachedDatabase.typeMapping
          .read(DriftSqlType.double, data['${effectivePrefix}longitude']),
      territoryId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}territory_id'])!,
      assignedRepId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}assigned_rep_id']),
      status: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}status'])!,
      photoPath: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}photo_path']),
      serverUpdatedAt: attachedDatabase.typeMapping.read(
          DriftSqlType.dateTime, data['${effectivePrefix}server_updated_at']),
      isLocalOnly: attachedDatabase.typeMapping
          .read(DriftSqlType.bool, data['${effectivePrefix}is_local_only'])!,
      isDirty: attachedDatabase.typeMapping
          .read(DriftSqlType.bool, data['${effectivePrefix}is_dirty'])!,
      syncStatus: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}sync_status'])!,
      syncError: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}sync_error']),
    );
  }

  @override
  $OutletsTable createAlias(String alias) {
    return $OutletsTable(attachedDatabase, alias);
  }
}

class Outlet extends DataClass implements Insertable<Outlet> {
  final String id;
  final String? externalId;
  final String name;
  final String? ownerContactName;
  final String? phone;
  final String outletType;
  final double? latitude;
  final double? longitude;
  final String territoryId;
  final String? assignedRepId;
  final String status;
  final String? photoPath;
  final DateTime? serverUpdatedAt;
  final bool isLocalOnly;
  final bool isDirty;
  final String syncStatus;
  final String? syncError;
  const Outlet(
      {required this.id,
      this.externalId,
      required this.name,
      this.ownerContactName,
      this.phone,
      required this.outletType,
      this.latitude,
      this.longitude,
      required this.territoryId,
      this.assignedRepId,
      required this.status,
      this.photoPath,
      this.serverUpdatedAt,
      required this.isLocalOnly,
      required this.isDirty,
      required this.syncStatus,
      this.syncError});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    if (!nullToAbsent || externalId != null) {
      map['external_id'] = Variable<String>(externalId);
    }
    map['name'] = Variable<String>(name);
    if (!nullToAbsent || ownerContactName != null) {
      map['owner_contact_name'] = Variable<String>(ownerContactName);
    }
    if (!nullToAbsent || phone != null) {
      map['phone'] = Variable<String>(phone);
    }
    map['outlet_type'] = Variable<String>(outletType);
    if (!nullToAbsent || latitude != null) {
      map['latitude'] = Variable<double>(latitude);
    }
    if (!nullToAbsent || longitude != null) {
      map['longitude'] = Variable<double>(longitude);
    }
    map['territory_id'] = Variable<String>(territoryId);
    if (!nullToAbsent || assignedRepId != null) {
      map['assigned_rep_id'] = Variable<String>(assignedRepId);
    }
    map['status'] = Variable<String>(status);
    if (!nullToAbsent || photoPath != null) {
      map['photo_path'] = Variable<String>(photoPath);
    }
    if (!nullToAbsent || serverUpdatedAt != null) {
      map['server_updated_at'] = Variable<DateTime>(serverUpdatedAt);
    }
    map['is_local_only'] = Variable<bool>(isLocalOnly);
    map['is_dirty'] = Variable<bool>(isDirty);
    map['sync_status'] = Variable<String>(syncStatus);
    if (!nullToAbsent || syncError != null) {
      map['sync_error'] = Variable<String>(syncError);
    }
    return map;
  }

  OutletsCompanion toCompanion(bool nullToAbsent) {
    return OutletsCompanion(
      id: Value(id),
      externalId: externalId == null && nullToAbsent
          ? const Value.absent()
          : Value(externalId),
      name: Value(name),
      ownerContactName: ownerContactName == null && nullToAbsent
          ? const Value.absent()
          : Value(ownerContactName),
      phone:
          phone == null && nullToAbsent ? const Value.absent() : Value(phone),
      outletType: Value(outletType),
      latitude: latitude == null && nullToAbsent
          ? const Value.absent()
          : Value(latitude),
      longitude: longitude == null && nullToAbsent
          ? const Value.absent()
          : Value(longitude),
      territoryId: Value(territoryId),
      assignedRepId: assignedRepId == null && nullToAbsent
          ? const Value.absent()
          : Value(assignedRepId),
      status: Value(status),
      photoPath: photoPath == null && nullToAbsent
          ? const Value.absent()
          : Value(photoPath),
      serverUpdatedAt: serverUpdatedAt == null && nullToAbsent
          ? const Value.absent()
          : Value(serverUpdatedAt),
      isLocalOnly: Value(isLocalOnly),
      isDirty: Value(isDirty),
      syncStatus: Value(syncStatus),
      syncError: syncError == null && nullToAbsent
          ? const Value.absent()
          : Value(syncError),
    );
  }

  factory Outlet.fromJson(Map<String, dynamic> json,
      {ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return Outlet(
      id: serializer.fromJson<String>(json['id']),
      externalId: serializer.fromJson<String?>(json['externalId']),
      name: serializer.fromJson<String>(json['name']),
      ownerContactName: serializer.fromJson<String?>(json['ownerContactName']),
      phone: serializer.fromJson<String?>(json['phone']),
      outletType: serializer.fromJson<String>(json['outletType']),
      latitude: serializer.fromJson<double?>(json['latitude']),
      longitude: serializer.fromJson<double?>(json['longitude']),
      territoryId: serializer.fromJson<String>(json['territoryId']),
      assignedRepId: serializer.fromJson<String?>(json['assignedRepId']),
      status: serializer.fromJson<String>(json['status']),
      photoPath: serializer.fromJson<String?>(json['photoPath']),
      serverUpdatedAt: serializer.fromJson<DateTime?>(json['serverUpdatedAt']),
      isLocalOnly: serializer.fromJson<bool>(json['isLocalOnly']),
      isDirty: serializer.fromJson<bool>(json['isDirty']),
      syncStatus: serializer.fromJson<String>(json['syncStatus']),
      syncError: serializer.fromJson<String?>(json['syncError']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'externalId': serializer.toJson<String?>(externalId),
      'name': serializer.toJson<String>(name),
      'ownerContactName': serializer.toJson<String?>(ownerContactName),
      'phone': serializer.toJson<String?>(phone),
      'outletType': serializer.toJson<String>(outletType),
      'latitude': serializer.toJson<double?>(latitude),
      'longitude': serializer.toJson<double?>(longitude),
      'territoryId': serializer.toJson<String>(territoryId),
      'assignedRepId': serializer.toJson<String?>(assignedRepId),
      'status': serializer.toJson<String>(status),
      'photoPath': serializer.toJson<String?>(photoPath),
      'serverUpdatedAt': serializer.toJson<DateTime?>(serverUpdatedAt),
      'isLocalOnly': serializer.toJson<bool>(isLocalOnly),
      'isDirty': serializer.toJson<bool>(isDirty),
      'syncStatus': serializer.toJson<String>(syncStatus),
      'syncError': serializer.toJson<String?>(syncError),
    };
  }

  Outlet copyWith(
          {String? id,
          Value<String?> externalId = const Value.absent(),
          String? name,
          Value<String?> ownerContactName = const Value.absent(),
          Value<String?> phone = const Value.absent(),
          String? outletType,
          Value<double?> latitude = const Value.absent(),
          Value<double?> longitude = const Value.absent(),
          String? territoryId,
          Value<String?> assignedRepId = const Value.absent(),
          String? status,
          Value<String?> photoPath = const Value.absent(),
          Value<DateTime?> serverUpdatedAt = const Value.absent(),
          bool? isLocalOnly,
          bool? isDirty,
          String? syncStatus,
          Value<String?> syncError = const Value.absent()}) =>
      Outlet(
        id: id ?? this.id,
        externalId: externalId.present ? externalId.value : this.externalId,
        name: name ?? this.name,
        ownerContactName: ownerContactName.present
            ? ownerContactName.value
            : this.ownerContactName,
        phone: phone.present ? phone.value : this.phone,
        outletType: outletType ?? this.outletType,
        latitude: latitude.present ? latitude.value : this.latitude,
        longitude: longitude.present ? longitude.value : this.longitude,
        territoryId: territoryId ?? this.territoryId,
        assignedRepId:
            assignedRepId.present ? assignedRepId.value : this.assignedRepId,
        status: status ?? this.status,
        photoPath: photoPath.present ? photoPath.value : this.photoPath,
        serverUpdatedAt: serverUpdatedAt.present
            ? serverUpdatedAt.value
            : this.serverUpdatedAt,
        isLocalOnly: isLocalOnly ?? this.isLocalOnly,
        isDirty: isDirty ?? this.isDirty,
        syncStatus: syncStatus ?? this.syncStatus,
        syncError: syncError.present ? syncError.value : this.syncError,
      );
  Outlet copyWithCompanion(OutletsCompanion data) {
    return Outlet(
      id: data.id.present ? data.id.value : this.id,
      externalId:
          data.externalId.present ? data.externalId.value : this.externalId,
      name: data.name.present ? data.name.value : this.name,
      ownerContactName: data.ownerContactName.present
          ? data.ownerContactName.value
          : this.ownerContactName,
      phone: data.phone.present ? data.phone.value : this.phone,
      outletType:
          data.outletType.present ? data.outletType.value : this.outletType,
      latitude: data.latitude.present ? data.latitude.value : this.latitude,
      longitude: data.longitude.present ? data.longitude.value : this.longitude,
      territoryId:
          data.territoryId.present ? data.territoryId.value : this.territoryId,
      assignedRepId: data.assignedRepId.present
          ? data.assignedRepId.value
          : this.assignedRepId,
      status: data.status.present ? data.status.value : this.status,
      photoPath: data.photoPath.present ? data.photoPath.value : this.photoPath,
      serverUpdatedAt: data.serverUpdatedAt.present
          ? data.serverUpdatedAt.value
          : this.serverUpdatedAt,
      isLocalOnly:
          data.isLocalOnly.present ? data.isLocalOnly.value : this.isLocalOnly,
      isDirty: data.isDirty.present ? data.isDirty.value : this.isDirty,
      syncStatus:
          data.syncStatus.present ? data.syncStatus.value : this.syncStatus,
      syncError: data.syncError.present ? data.syncError.value : this.syncError,
    );
  }

  @override
  String toString() {
    return (StringBuffer('Outlet(')
          ..write('id: $id, ')
          ..write('externalId: $externalId, ')
          ..write('name: $name, ')
          ..write('ownerContactName: $ownerContactName, ')
          ..write('phone: $phone, ')
          ..write('outletType: $outletType, ')
          ..write('latitude: $latitude, ')
          ..write('longitude: $longitude, ')
          ..write('territoryId: $territoryId, ')
          ..write('assignedRepId: $assignedRepId, ')
          ..write('status: $status, ')
          ..write('photoPath: $photoPath, ')
          ..write('serverUpdatedAt: $serverUpdatedAt, ')
          ..write('isLocalOnly: $isLocalOnly, ')
          ..write('isDirty: $isDirty, ')
          ..write('syncStatus: $syncStatus, ')
          ..write('syncError: $syncError')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
      id,
      externalId,
      name,
      ownerContactName,
      phone,
      outletType,
      latitude,
      longitude,
      territoryId,
      assignedRepId,
      status,
      photoPath,
      serverUpdatedAt,
      isLocalOnly,
      isDirty,
      syncStatus,
      syncError);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is Outlet &&
          other.id == this.id &&
          other.externalId == this.externalId &&
          other.name == this.name &&
          other.ownerContactName == this.ownerContactName &&
          other.phone == this.phone &&
          other.outletType == this.outletType &&
          other.latitude == this.latitude &&
          other.longitude == this.longitude &&
          other.territoryId == this.territoryId &&
          other.assignedRepId == this.assignedRepId &&
          other.status == this.status &&
          other.photoPath == this.photoPath &&
          other.serverUpdatedAt == this.serverUpdatedAt &&
          other.isLocalOnly == this.isLocalOnly &&
          other.isDirty == this.isDirty &&
          other.syncStatus == this.syncStatus &&
          other.syncError == this.syncError);
}

class OutletsCompanion extends UpdateCompanion<Outlet> {
  final Value<String> id;
  final Value<String?> externalId;
  final Value<String> name;
  final Value<String?> ownerContactName;
  final Value<String?> phone;
  final Value<String> outletType;
  final Value<double?> latitude;
  final Value<double?> longitude;
  final Value<String> territoryId;
  final Value<String?> assignedRepId;
  final Value<String> status;
  final Value<String?> photoPath;
  final Value<DateTime?> serverUpdatedAt;
  final Value<bool> isLocalOnly;
  final Value<bool> isDirty;
  final Value<String> syncStatus;
  final Value<String?> syncError;
  final Value<int> rowid;
  const OutletsCompanion({
    this.id = const Value.absent(),
    this.externalId = const Value.absent(),
    this.name = const Value.absent(),
    this.ownerContactName = const Value.absent(),
    this.phone = const Value.absent(),
    this.outletType = const Value.absent(),
    this.latitude = const Value.absent(),
    this.longitude = const Value.absent(),
    this.territoryId = const Value.absent(),
    this.assignedRepId = const Value.absent(),
    this.status = const Value.absent(),
    this.photoPath = const Value.absent(),
    this.serverUpdatedAt = const Value.absent(),
    this.isLocalOnly = const Value.absent(),
    this.isDirty = const Value.absent(),
    this.syncStatus = const Value.absent(),
    this.syncError = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  OutletsCompanion.insert({
    required String id,
    this.externalId = const Value.absent(),
    required String name,
    this.ownerContactName = const Value.absent(),
    this.phone = const Value.absent(),
    this.outletType = const Value.absent(),
    this.latitude = const Value.absent(),
    this.longitude = const Value.absent(),
    required String territoryId,
    this.assignedRepId = const Value.absent(),
    this.status = const Value.absent(),
    this.photoPath = const Value.absent(),
    this.serverUpdatedAt = const Value.absent(),
    this.isLocalOnly = const Value.absent(),
    this.isDirty = const Value.absent(),
    this.syncStatus = const Value.absent(),
    this.syncError = const Value.absent(),
    this.rowid = const Value.absent(),
  })  : id = Value(id),
        name = Value(name),
        territoryId = Value(territoryId);
  static Insertable<Outlet> custom({
    Expression<String>? id,
    Expression<String>? externalId,
    Expression<String>? name,
    Expression<String>? ownerContactName,
    Expression<String>? phone,
    Expression<String>? outletType,
    Expression<double>? latitude,
    Expression<double>? longitude,
    Expression<String>? territoryId,
    Expression<String>? assignedRepId,
    Expression<String>? status,
    Expression<String>? photoPath,
    Expression<DateTime>? serverUpdatedAt,
    Expression<bool>? isLocalOnly,
    Expression<bool>? isDirty,
    Expression<String>? syncStatus,
    Expression<String>? syncError,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (externalId != null) 'external_id': externalId,
      if (name != null) 'name': name,
      if (ownerContactName != null) 'owner_contact_name': ownerContactName,
      if (phone != null) 'phone': phone,
      if (outletType != null) 'outlet_type': outletType,
      if (latitude != null) 'latitude': latitude,
      if (longitude != null) 'longitude': longitude,
      if (territoryId != null) 'territory_id': territoryId,
      if (assignedRepId != null) 'assigned_rep_id': assignedRepId,
      if (status != null) 'status': status,
      if (photoPath != null) 'photo_path': photoPath,
      if (serverUpdatedAt != null) 'server_updated_at': serverUpdatedAt,
      if (isLocalOnly != null) 'is_local_only': isLocalOnly,
      if (isDirty != null) 'is_dirty': isDirty,
      if (syncStatus != null) 'sync_status': syncStatus,
      if (syncError != null) 'sync_error': syncError,
      if (rowid != null) 'rowid': rowid,
    });
  }

  OutletsCompanion copyWith(
      {Value<String>? id,
      Value<String?>? externalId,
      Value<String>? name,
      Value<String?>? ownerContactName,
      Value<String?>? phone,
      Value<String>? outletType,
      Value<double?>? latitude,
      Value<double?>? longitude,
      Value<String>? territoryId,
      Value<String?>? assignedRepId,
      Value<String>? status,
      Value<String?>? photoPath,
      Value<DateTime?>? serverUpdatedAt,
      Value<bool>? isLocalOnly,
      Value<bool>? isDirty,
      Value<String>? syncStatus,
      Value<String?>? syncError,
      Value<int>? rowid}) {
    return OutletsCompanion(
      id: id ?? this.id,
      externalId: externalId ?? this.externalId,
      name: name ?? this.name,
      ownerContactName: ownerContactName ?? this.ownerContactName,
      phone: phone ?? this.phone,
      outletType: outletType ?? this.outletType,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      territoryId: territoryId ?? this.territoryId,
      assignedRepId: assignedRepId ?? this.assignedRepId,
      status: status ?? this.status,
      photoPath: photoPath ?? this.photoPath,
      serverUpdatedAt: serverUpdatedAt ?? this.serverUpdatedAt,
      isLocalOnly: isLocalOnly ?? this.isLocalOnly,
      isDirty: isDirty ?? this.isDirty,
      syncStatus: syncStatus ?? this.syncStatus,
      syncError: syncError ?? this.syncError,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (externalId.present) {
      map['external_id'] = Variable<String>(externalId.value);
    }
    if (name.present) {
      map['name'] = Variable<String>(name.value);
    }
    if (ownerContactName.present) {
      map['owner_contact_name'] = Variable<String>(ownerContactName.value);
    }
    if (phone.present) {
      map['phone'] = Variable<String>(phone.value);
    }
    if (outletType.present) {
      map['outlet_type'] = Variable<String>(outletType.value);
    }
    if (latitude.present) {
      map['latitude'] = Variable<double>(latitude.value);
    }
    if (longitude.present) {
      map['longitude'] = Variable<double>(longitude.value);
    }
    if (territoryId.present) {
      map['territory_id'] = Variable<String>(territoryId.value);
    }
    if (assignedRepId.present) {
      map['assigned_rep_id'] = Variable<String>(assignedRepId.value);
    }
    if (status.present) {
      map['status'] = Variable<String>(status.value);
    }
    if (photoPath.present) {
      map['photo_path'] = Variable<String>(photoPath.value);
    }
    if (serverUpdatedAt.present) {
      map['server_updated_at'] = Variable<DateTime>(serverUpdatedAt.value);
    }
    if (isLocalOnly.present) {
      map['is_local_only'] = Variable<bool>(isLocalOnly.value);
    }
    if (isDirty.present) {
      map['is_dirty'] = Variable<bool>(isDirty.value);
    }
    if (syncStatus.present) {
      map['sync_status'] = Variable<String>(syncStatus.value);
    }
    if (syncError.present) {
      map['sync_error'] = Variable<String>(syncError.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('OutletsCompanion(')
          ..write('id: $id, ')
          ..write('externalId: $externalId, ')
          ..write('name: $name, ')
          ..write('ownerContactName: $ownerContactName, ')
          ..write('phone: $phone, ')
          ..write('outletType: $outletType, ')
          ..write('latitude: $latitude, ')
          ..write('longitude: $longitude, ')
          ..write('territoryId: $territoryId, ')
          ..write('assignedRepId: $assignedRepId, ')
          ..write('status: $status, ')
          ..write('photoPath: $photoPath, ')
          ..write('serverUpdatedAt: $serverUpdatedAt, ')
          ..write('isLocalOnly: $isLocalOnly, ')
          ..write('isDirty: $isDirty, ')
          ..write('syncStatus: $syncStatus, ')
          ..write('syncError: $syncError, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $SkusTable extends Skus with TableInfo<$SkusTable, Sku> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $SkusTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<String> id = GeneratedColumn<String>(
      'id', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _nameMeta = const VerificationMeta('name');
  @override
  late final GeneratedColumn<String> name = GeneratedColumn<String>(
      'name', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _codeMeta = const VerificationMeta('code');
  @override
  late final GeneratedColumn<String> code = GeneratedColumn<String>(
      'code', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _categoryMeta =
      const VerificationMeta('category');
  @override
  late final GeneratedColumn<String> category = GeneratedColumn<String>(
      'category', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _uomMeta = const VerificationMeta('uom');
  @override
  late final GeneratedColumn<String> uom = GeneratedColumn<String>(
      'uom', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('case'));
  static const VerificationMeta _unitPriceMeta =
      const VerificationMeta('unitPrice');
  @override
  late final GeneratedColumn<double> unitPrice = GeneratedColumn<double>(
      'unit_price', aliasedName, false,
      type: DriftSqlType.double, requiredDuringInsert: true);
  static const VerificationMeta _activeMeta = const VerificationMeta('active');
  @override
  late final GeneratedColumn<bool> active = GeneratedColumn<bool>(
      'active', aliasedName, false,
      type: DriftSqlType.bool,
      requiredDuringInsert: false,
      defaultConstraints:
          GeneratedColumn.constraintIsAlways('CHECK ("active" IN (0, 1))'),
      defaultValue: const Constant(true));
  @override
  List<GeneratedColumn> get $columns =>
      [id, name, code, category, uom, unitPrice, active];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'skus';
  @override
  VerificationContext validateIntegrity(Insertable<Sku> instance,
      {bool isInserting = false}) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    } else if (isInserting) {
      context.missing(_idMeta);
    }
    if (data.containsKey('name')) {
      context.handle(
          _nameMeta, name.isAcceptableOrUnknown(data['name']!, _nameMeta));
    } else if (isInserting) {
      context.missing(_nameMeta);
    }
    if (data.containsKey('code')) {
      context.handle(
          _codeMeta, code.isAcceptableOrUnknown(data['code']!, _codeMeta));
    }
    if (data.containsKey('category')) {
      context.handle(_categoryMeta,
          category.isAcceptableOrUnknown(data['category']!, _categoryMeta));
    }
    if (data.containsKey('uom')) {
      context.handle(
          _uomMeta, uom.isAcceptableOrUnknown(data['uom']!, _uomMeta));
    }
    if (data.containsKey('unit_price')) {
      context.handle(_unitPriceMeta,
          unitPrice.isAcceptableOrUnknown(data['unit_price']!, _unitPriceMeta));
    } else if (isInserting) {
      context.missing(_unitPriceMeta);
    }
    if (data.containsKey('active')) {
      context.handle(_activeMeta,
          active.isAcceptableOrUnknown(data['active']!, _activeMeta));
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  Sku map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return Sku(
      id: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}id'])!,
      name: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}name'])!,
      code: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}code']),
      category: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}category']),
      uom: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}uom'])!,
      unitPrice: attachedDatabase.typeMapping
          .read(DriftSqlType.double, data['${effectivePrefix}unit_price'])!,
      active: attachedDatabase.typeMapping
          .read(DriftSqlType.bool, data['${effectivePrefix}active'])!,
    );
  }

  @override
  $SkusTable createAlias(String alias) {
    return $SkusTable(attachedDatabase, alias);
  }
}

class Sku extends DataClass implements Insertable<Sku> {
  final String id;
  final String name;
  final String? code;
  final String? category;
  final String uom;
  final double unitPrice;
  final bool active;
  const Sku(
      {required this.id,
      required this.name,
      this.code,
      this.category,
      required this.uom,
      required this.unitPrice,
      required this.active});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<String>(id);
    map['name'] = Variable<String>(name);
    if (!nullToAbsent || code != null) {
      map['code'] = Variable<String>(code);
    }
    if (!nullToAbsent || category != null) {
      map['category'] = Variable<String>(category);
    }
    map['uom'] = Variable<String>(uom);
    map['unit_price'] = Variable<double>(unitPrice);
    map['active'] = Variable<bool>(active);
    return map;
  }

  SkusCompanion toCompanion(bool nullToAbsent) {
    return SkusCompanion(
      id: Value(id),
      name: Value(name),
      code: code == null && nullToAbsent ? const Value.absent() : Value(code),
      category: category == null && nullToAbsent
          ? const Value.absent()
          : Value(category),
      uom: Value(uom),
      unitPrice: Value(unitPrice),
      active: Value(active),
    );
  }

  factory Sku.fromJson(Map<String, dynamic> json,
      {ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return Sku(
      id: serializer.fromJson<String>(json['id']),
      name: serializer.fromJson<String>(json['name']),
      code: serializer.fromJson<String?>(json['code']),
      category: serializer.fromJson<String?>(json['category']),
      uom: serializer.fromJson<String>(json['uom']),
      unitPrice: serializer.fromJson<double>(json['unitPrice']),
      active: serializer.fromJson<bool>(json['active']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<String>(id),
      'name': serializer.toJson<String>(name),
      'code': serializer.toJson<String?>(code),
      'category': serializer.toJson<String?>(category),
      'uom': serializer.toJson<String>(uom),
      'unitPrice': serializer.toJson<double>(unitPrice),
      'active': serializer.toJson<bool>(active),
    };
  }

  Sku copyWith(
          {String? id,
          String? name,
          Value<String?> code = const Value.absent(),
          Value<String?> category = const Value.absent(),
          String? uom,
          double? unitPrice,
          bool? active}) =>
      Sku(
        id: id ?? this.id,
        name: name ?? this.name,
        code: code.present ? code.value : this.code,
        category: category.present ? category.value : this.category,
        uom: uom ?? this.uom,
        unitPrice: unitPrice ?? this.unitPrice,
        active: active ?? this.active,
      );
  Sku copyWithCompanion(SkusCompanion data) {
    return Sku(
      id: data.id.present ? data.id.value : this.id,
      name: data.name.present ? data.name.value : this.name,
      code: data.code.present ? data.code.value : this.code,
      category: data.category.present ? data.category.value : this.category,
      uom: data.uom.present ? data.uom.value : this.uom,
      unitPrice: data.unitPrice.present ? data.unitPrice.value : this.unitPrice,
      active: data.active.present ? data.active.value : this.active,
    );
  }

  @override
  String toString() {
    return (StringBuffer('Sku(')
          ..write('id: $id, ')
          ..write('name: $name, ')
          ..write('code: $code, ')
          ..write('category: $category, ')
          ..write('uom: $uom, ')
          ..write('unitPrice: $unitPrice, ')
          ..write('active: $active')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode =>
      Object.hash(id, name, code, category, uom, unitPrice, active);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is Sku &&
          other.id == this.id &&
          other.name == this.name &&
          other.code == this.code &&
          other.category == this.category &&
          other.uom == this.uom &&
          other.unitPrice == this.unitPrice &&
          other.active == this.active);
}

class SkusCompanion extends UpdateCompanion<Sku> {
  final Value<String> id;
  final Value<String> name;
  final Value<String?> code;
  final Value<String?> category;
  final Value<String> uom;
  final Value<double> unitPrice;
  final Value<bool> active;
  final Value<int> rowid;
  const SkusCompanion({
    this.id = const Value.absent(),
    this.name = const Value.absent(),
    this.code = const Value.absent(),
    this.category = const Value.absent(),
    this.uom = const Value.absent(),
    this.unitPrice = const Value.absent(),
    this.active = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  SkusCompanion.insert({
    required String id,
    required String name,
    this.code = const Value.absent(),
    this.category = const Value.absent(),
    this.uom = const Value.absent(),
    required double unitPrice,
    this.active = const Value.absent(),
    this.rowid = const Value.absent(),
  })  : id = Value(id),
        name = Value(name),
        unitPrice = Value(unitPrice);
  static Insertable<Sku> custom({
    Expression<String>? id,
    Expression<String>? name,
    Expression<String>? code,
    Expression<String>? category,
    Expression<String>? uom,
    Expression<double>? unitPrice,
    Expression<bool>? active,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (name != null) 'name': name,
      if (code != null) 'code': code,
      if (category != null) 'category': category,
      if (uom != null) 'uom': uom,
      if (unitPrice != null) 'unit_price': unitPrice,
      if (active != null) 'active': active,
      if (rowid != null) 'rowid': rowid,
    });
  }

  SkusCompanion copyWith(
      {Value<String>? id,
      Value<String>? name,
      Value<String?>? code,
      Value<String?>? category,
      Value<String>? uom,
      Value<double>? unitPrice,
      Value<bool>? active,
      Value<int>? rowid}) {
    return SkusCompanion(
      id: id ?? this.id,
      name: name ?? this.name,
      code: code ?? this.code,
      category: category ?? this.category,
      uom: uom ?? this.uom,
      unitPrice: unitPrice ?? this.unitPrice,
      active: active ?? this.active,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<String>(id.value);
    }
    if (name.present) {
      map['name'] = Variable<String>(name.value);
    }
    if (code.present) {
      map['code'] = Variable<String>(code.value);
    }
    if (category.present) {
      map['category'] = Variable<String>(category.value);
    }
    if (uom.present) {
      map['uom'] = Variable<String>(uom.value);
    }
    if (unitPrice.present) {
      map['unit_price'] = Variable<double>(unitPrice.value);
    }
    if (active.present) {
      map['active'] = Variable<bool>(active.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('SkusCompanion(')
          ..write('id: $id, ')
          ..write('name: $name, ')
          ..write('code: $code, ')
          ..write('category: $category, ')
          ..write('uom: $uom, ')
          ..write('unitPrice: $unitPrice, ')
          ..write('active: $active, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $LocalVisitsTable extends LocalVisits
    with TableInfo<$LocalVisitsTable, LocalVisit> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $LocalVisitsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _localIdMeta =
      const VerificationMeta('localId');
  @override
  late final GeneratedColumn<String> localId = GeneratedColumn<String>(
      'local_id', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _serverIdMeta =
      const VerificationMeta('serverId');
  @override
  late final GeneratedColumn<String> serverId = GeneratedColumn<String>(
      'server_id', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _outletIdMeta =
      const VerificationMeta('outletId');
  @override
  late final GeneratedColumn<String> outletId = GeneratedColumn<String>(
      'outlet_id', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _outletNameMeta =
      const VerificationMeta('outletName');
  @override
  late final GeneratedColumn<String> outletName = GeneratedColumn<String>(
      'outlet_name', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _visitDatetimeMeta =
      const VerificationMeta('visitDatetime');
  @override
  late final GeneratedColumn<DateTime> visitDatetime =
      GeneratedColumn<DateTime>('visit_datetime', aliasedName, false,
          type: DriftSqlType.dateTime, requiredDuringInsert: true);
  static const VerificationMeta _gpsLatMeta = const VerificationMeta('gpsLat');
  @override
  late final GeneratedColumn<double> gpsLat = GeneratedColumn<double>(
      'gps_lat', aliasedName, true,
      type: DriftSqlType.double, requiredDuringInsert: false);
  static const VerificationMeta _gpsLngMeta = const VerificationMeta('gpsLng');
  @override
  late final GeneratedColumn<double> gpsLng = GeneratedColumn<double>(
      'gps_lng', aliasedName, true,
      type: DriftSqlType.double, requiredDuringInsert: false);
  static const VerificationMeta _generalCommentsMeta =
      const VerificationMeta('generalComments');
  @override
  late final GeneratedColumn<String> generalComments = GeneratedColumn<String>(
      'general_comments', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _ourFacingsMeta =
      const VerificationMeta('ourFacings');
  @override
  late final GeneratedColumn<int> ourFacings = GeneratedColumn<int>(
      'our_facings', aliasedName, true,
      type: DriftSqlType.int, requiredDuringInsert: false);
  static const VerificationMeta _totalFacingsMeta =
      const VerificationMeta('totalFacings');
  @override
  late final GeneratedColumn<int> totalFacings = GeneratedColumn<int>(
      'total_facings', aliasedName, true,
      type: DriftSqlType.int, requiredDuringInsert: false);
  static const VerificationMeta _shelfPhotoPathMeta =
      const VerificationMeta('shelfPhotoPath');
  @override
  late final GeneratedColumn<String> shelfPhotoPath = GeneratedColumn<String>(
      'shelf_photo_path', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _competitorObsJsonMeta =
      const VerificationMeta('competitorObsJson');
  @override
  late final GeneratedColumn<String> competitorObsJson =
      GeneratedColumn<String>('competitor_obs_json', aliasedName, false,
          type: DriftSqlType.string,
          requiredDuringInsert: false,
          defaultValue: const Constant('[]'));
  static const VerificationMeta _deliveriesJsonMeta =
      const VerificationMeta('deliveriesJson');
  @override
  late final GeneratedColumn<String> deliveriesJson = GeneratedColumn<String>(
      'deliveries_json', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('[]'));
  static const VerificationMeta _syncStatusMeta =
      const VerificationMeta('syncStatus');
  @override
  late final GeneratedColumn<String> syncStatus = GeneratedColumn<String>(
      'sync_status', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('pending'));
  static const VerificationMeta _syncErrorMeta =
      const VerificationMeta('syncError');
  @override
  late final GeneratedColumn<String> syncError = GeneratedColumn<String>(
      'sync_error', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _retryCountMeta =
      const VerificationMeta('retryCount');
  @override
  late final GeneratedColumn<int> retryCount = GeneratedColumn<int>(
      'retry_count', aliasedName, false,
      type: DriftSqlType.int,
      requiredDuringInsert: false,
      defaultValue: const Constant(0));
  static const VerificationMeta _nextRetryAtMeta =
      const VerificationMeta('nextRetryAt');
  @override
  late final GeneratedColumn<DateTime> nextRetryAt = GeneratedColumn<DateTime>(
      'next_retry_at', aliasedName, true,
      type: DriftSqlType.dateTime, requiredDuringInsert: false);
  @override
  List<GeneratedColumn> get $columns => [
        localId,
        serverId,
        outletId,
        outletName,
        visitDatetime,
        gpsLat,
        gpsLng,
        generalComments,
        ourFacings,
        totalFacings,
        shelfPhotoPath,
        competitorObsJson,
        deliveriesJson,
        syncStatus,
        syncError,
        retryCount,
        nextRetryAt
      ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'local_visits';
  @override
  VerificationContext validateIntegrity(Insertable<LocalVisit> instance,
      {bool isInserting = false}) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('local_id')) {
      context.handle(_localIdMeta,
          localId.isAcceptableOrUnknown(data['local_id']!, _localIdMeta));
    } else if (isInserting) {
      context.missing(_localIdMeta);
    }
    if (data.containsKey('server_id')) {
      context.handle(_serverIdMeta,
          serverId.isAcceptableOrUnknown(data['server_id']!, _serverIdMeta));
    }
    if (data.containsKey('outlet_id')) {
      context.handle(_outletIdMeta,
          outletId.isAcceptableOrUnknown(data['outlet_id']!, _outletIdMeta));
    } else if (isInserting) {
      context.missing(_outletIdMeta);
    }
    if (data.containsKey('outlet_name')) {
      context.handle(
          _outletNameMeta,
          outletName.isAcceptableOrUnknown(
              data['outlet_name']!, _outletNameMeta));
    } else if (isInserting) {
      context.missing(_outletNameMeta);
    }
    if (data.containsKey('visit_datetime')) {
      context.handle(
          _visitDatetimeMeta,
          visitDatetime.isAcceptableOrUnknown(
              data['visit_datetime']!, _visitDatetimeMeta));
    } else if (isInserting) {
      context.missing(_visitDatetimeMeta);
    }
    if (data.containsKey('gps_lat')) {
      context.handle(_gpsLatMeta,
          gpsLat.isAcceptableOrUnknown(data['gps_lat']!, _gpsLatMeta));
    }
    if (data.containsKey('gps_lng')) {
      context.handle(_gpsLngMeta,
          gpsLng.isAcceptableOrUnknown(data['gps_lng']!, _gpsLngMeta));
    }
    if (data.containsKey('general_comments')) {
      context.handle(
          _generalCommentsMeta,
          generalComments.isAcceptableOrUnknown(
              data['general_comments']!, _generalCommentsMeta));
    }
    if (data.containsKey('our_facings')) {
      context.handle(
          _ourFacingsMeta,
          ourFacings.isAcceptableOrUnknown(
              data['our_facings']!, _ourFacingsMeta));
    }
    if (data.containsKey('total_facings')) {
      context.handle(
          _totalFacingsMeta,
          totalFacings.isAcceptableOrUnknown(
              data['total_facings']!, _totalFacingsMeta));
    }
    if (data.containsKey('shelf_photo_path')) {
      context.handle(
          _shelfPhotoPathMeta,
          shelfPhotoPath.isAcceptableOrUnknown(
              data['shelf_photo_path']!, _shelfPhotoPathMeta));
    }
    if (data.containsKey('competitor_obs_json')) {
      context.handle(
          _competitorObsJsonMeta,
          competitorObsJson.isAcceptableOrUnknown(
              data['competitor_obs_json']!, _competitorObsJsonMeta));
    }
    if (data.containsKey('deliveries_json')) {
      context.handle(
          _deliveriesJsonMeta,
          deliveriesJson.isAcceptableOrUnknown(
              data['deliveries_json']!, _deliveriesJsonMeta));
    }
    if (data.containsKey('sync_status')) {
      context.handle(
          _syncStatusMeta,
          syncStatus.isAcceptableOrUnknown(
              data['sync_status']!, _syncStatusMeta));
    }
    if (data.containsKey('sync_error')) {
      context.handle(_syncErrorMeta,
          syncError.isAcceptableOrUnknown(data['sync_error']!, _syncErrorMeta));
    }
    if (data.containsKey('retry_count')) {
      context.handle(
          _retryCountMeta,
          retryCount.isAcceptableOrUnknown(
              data['retry_count']!, _retryCountMeta));
    }
    if (data.containsKey('next_retry_at')) {
      context.handle(
          _nextRetryAtMeta,
          nextRetryAt.isAcceptableOrUnknown(
              data['next_retry_at']!, _nextRetryAtMeta));
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {localId};
  @override
  LocalVisit map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return LocalVisit(
      localId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}local_id'])!,
      serverId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}server_id']),
      outletId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}outlet_id'])!,
      outletName: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}outlet_name'])!,
      visitDatetime: attachedDatabase.typeMapping.read(
          DriftSqlType.dateTime, data['${effectivePrefix}visit_datetime'])!,
      gpsLat: attachedDatabase.typeMapping
          .read(DriftSqlType.double, data['${effectivePrefix}gps_lat']),
      gpsLng: attachedDatabase.typeMapping
          .read(DriftSqlType.double, data['${effectivePrefix}gps_lng']),
      generalComments: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}general_comments']),
      ourFacings: attachedDatabase.typeMapping
          .read(DriftSqlType.int, data['${effectivePrefix}our_facings']),
      totalFacings: attachedDatabase.typeMapping
          .read(DriftSqlType.int, data['${effectivePrefix}total_facings']),
      shelfPhotoPath: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}shelf_photo_path']),
      competitorObsJson: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}competitor_obs_json'])!,
      deliveriesJson: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}deliveries_json'])!,
      syncStatus: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}sync_status'])!,
      syncError: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}sync_error']),
      retryCount: attachedDatabase.typeMapping
          .read(DriftSqlType.int, data['${effectivePrefix}retry_count'])!,
      nextRetryAt: attachedDatabase.typeMapping
          .read(DriftSqlType.dateTime, data['${effectivePrefix}next_retry_at']),
    );
  }

  @override
  $LocalVisitsTable createAlias(String alias) {
    return $LocalVisitsTable(attachedDatabase, alias);
  }
}

class LocalVisit extends DataClass implements Insertable<LocalVisit> {
  final String localId;
  final String? serverId;
  final String outletId;
  final String outletName;
  final DateTime visitDatetime;
  final double? gpsLat;
  final double? gpsLng;
  final String? generalComments;
  final int? ourFacings;
  final int? totalFacings;
  final String? shelfPhotoPath;
  final String competitorObsJson;
  final String deliveriesJson;
  final String syncStatus;
  final String? syncError;
  final int retryCount;
  final DateTime? nextRetryAt;
  const LocalVisit(
      {required this.localId,
      this.serverId,
      required this.outletId,
      required this.outletName,
      required this.visitDatetime,
      this.gpsLat,
      this.gpsLng,
      this.generalComments,
      this.ourFacings,
      this.totalFacings,
      this.shelfPhotoPath,
      required this.competitorObsJson,
      required this.deliveriesJson,
      required this.syncStatus,
      this.syncError,
      required this.retryCount,
      this.nextRetryAt});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['local_id'] = Variable<String>(localId);
    if (!nullToAbsent || serverId != null) {
      map['server_id'] = Variable<String>(serverId);
    }
    map['outlet_id'] = Variable<String>(outletId);
    map['outlet_name'] = Variable<String>(outletName);
    map['visit_datetime'] = Variable<DateTime>(visitDatetime);
    if (!nullToAbsent || gpsLat != null) {
      map['gps_lat'] = Variable<double>(gpsLat);
    }
    if (!nullToAbsent || gpsLng != null) {
      map['gps_lng'] = Variable<double>(gpsLng);
    }
    if (!nullToAbsent || generalComments != null) {
      map['general_comments'] = Variable<String>(generalComments);
    }
    if (!nullToAbsent || ourFacings != null) {
      map['our_facings'] = Variable<int>(ourFacings);
    }
    if (!nullToAbsent || totalFacings != null) {
      map['total_facings'] = Variable<int>(totalFacings);
    }
    if (!nullToAbsent || shelfPhotoPath != null) {
      map['shelf_photo_path'] = Variable<String>(shelfPhotoPath);
    }
    map['competitor_obs_json'] = Variable<String>(competitorObsJson);
    map['deliveries_json'] = Variable<String>(deliveriesJson);
    map['sync_status'] = Variable<String>(syncStatus);
    if (!nullToAbsent || syncError != null) {
      map['sync_error'] = Variable<String>(syncError);
    }
    map['retry_count'] = Variable<int>(retryCount);
    if (!nullToAbsent || nextRetryAt != null) {
      map['next_retry_at'] = Variable<DateTime>(nextRetryAt);
    }
    return map;
  }

  LocalVisitsCompanion toCompanion(bool nullToAbsent) {
    return LocalVisitsCompanion(
      localId: Value(localId),
      serverId: serverId == null && nullToAbsent
          ? const Value.absent()
          : Value(serverId),
      outletId: Value(outletId),
      outletName: Value(outletName),
      visitDatetime: Value(visitDatetime),
      gpsLat:
          gpsLat == null && nullToAbsent ? const Value.absent() : Value(gpsLat),
      gpsLng:
          gpsLng == null && nullToAbsent ? const Value.absent() : Value(gpsLng),
      generalComments: generalComments == null && nullToAbsent
          ? const Value.absent()
          : Value(generalComments),
      ourFacings: ourFacings == null && nullToAbsent
          ? const Value.absent()
          : Value(ourFacings),
      totalFacings: totalFacings == null && nullToAbsent
          ? const Value.absent()
          : Value(totalFacings),
      shelfPhotoPath: shelfPhotoPath == null && nullToAbsent
          ? const Value.absent()
          : Value(shelfPhotoPath),
      competitorObsJson: Value(competitorObsJson),
      deliveriesJson: Value(deliveriesJson),
      syncStatus: Value(syncStatus),
      syncError: syncError == null && nullToAbsent
          ? const Value.absent()
          : Value(syncError),
      retryCount: Value(retryCount),
      nextRetryAt: nextRetryAt == null && nullToAbsent
          ? const Value.absent()
          : Value(nextRetryAt),
    );
  }

  factory LocalVisit.fromJson(Map<String, dynamic> json,
      {ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return LocalVisit(
      localId: serializer.fromJson<String>(json['localId']),
      serverId: serializer.fromJson<String?>(json['serverId']),
      outletId: serializer.fromJson<String>(json['outletId']),
      outletName: serializer.fromJson<String>(json['outletName']),
      visitDatetime: serializer.fromJson<DateTime>(json['visitDatetime']),
      gpsLat: serializer.fromJson<double?>(json['gpsLat']),
      gpsLng: serializer.fromJson<double?>(json['gpsLng']),
      generalComments: serializer.fromJson<String?>(json['generalComments']),
      ourFacings: serializer.fromJson<int?>(json['ourFacings']),
      totalFacings: serializer.fromJson<int?>(json['totalFacings']),
      shelfPhotoPath: serializer.fromJson<String?>(json['shelfPhotoPath']),
      competitorObsJson: serializer.fromJson<String>(json['competitorObsJson']),
      deliveriesJson: serializer.fromJson<String>(json['deliveriesJson']),
      syncStatus: serializer.fromJson<String>(json['syncStatus']),
      syncError: serializer.fromJson<String?>(json['syncError']),
      retryCount: serializer.fromJson<int>(json['retryCount']),
      nextRetryAt: serializer.fromJson<DateTime?>(json['nextRetryAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'localId': serializer.toJson<String>(localId),
      'serverId': serializer.toJson<String?>(serverId),
      'outletId': serializer.toJson<String>(outletId),
      'outletName': serializer.toJson<String>(outletName),
      'visitDatetime': serializer.toJson<DateTime>(visitDatetime),
      'gpsLat': serializer.toJson<double?>(gpsLat),
      'gpsLng': serializer.toJson<double?>(gpsLng),
      'generalComments': serializer.toJson<String?>(generalComments),
      'ourFacings': serializer.toJson<int?>(ourFacings),
      'totalFacings': serializer.toJson<int?>(totalFacings),
      'shelfPhotoPath': serializer.toJson<String?>(shelfPhotoPath),
      'competitorObsJson': serializer.toJson<String>(competitorObsJson),
      'deliveriesJson': serializer.toJson<String>(deliveriesJson),
      'syncStatus': serializer.toJson<String>(syncStatus),
      'syncError': serializer.toJson<String?>(syncError),
      'retryCount': serializer.toJson<int>(retryCount),
      'nextRetryAt': serializer.toJson<DateTime?>(nextRetryAt),
    };
  }

  LocalVisit copyWith(
          {String? localId,
          Value<String?> serverId = const Value.absent(),
          String? outletId,
          String? outletName,
          DateTime? visitDatetime,
          Value<double?> gpsLat = const Value.absent(),
          Value<double?> gpsLng = const Value.absent(),
          Value<String?> generalComments = const Value.absent(),
          Value<int?> ourFacings = const Value.absent(),
          Value<int?> totalFacings = const Value.absent(),
          Value<String?> shelfPhotoPath = const Value.absent(),
          String? competitorObsJson,
          String? deliveriesJson,
          String? syncStatus,
          Value<String?> syncError = const Value.absent(),
          int? retryCount,
          Value<DateTime?> nextRetryAt = const Value.absent()}) =>
      LocalVisit(
        localId: localId ?? this.localId,
        serverId: serverId.present ? serverId.value : this.serverId,
        outletId: outletId ?? this.outletId,
        outletName: outletName ?? this.outletName,
        visitDatetime: visitDatetime ?? this.visitDatetime,
        gpsLat: gpsLat.present ? gpsLat.value : this.gpsLat,
        gpsLng: gpsLng.present ? gpsLng.value : this.gpsLng,
        generalComments: generalComments.present
            ? generalComments.value
            : this.generalComments,
        ourFacings: ourFacings.present ? ourFacings.value : this.ourFacings,
        totalFacings:
            totalFacings.present ? totalFacings.value : this.totalFacings,
        shelfPhotoPath:
            shelfPhotoPath.present ? shelfPhotoPath.value : this.shelfPhotoPath,
        competitorObsJson: competitorObsJson ?? this.competitorObsJson,
        deliveriesJson: deliveriesJson ?? this.deliveriesJson,
        syncStatus: syncStatus ?? this.syncStatus,
        syncError: syncError.present ? syncError.value : this.syncError,
        retryCount: retryCount ?? this.retryCount,
        nextRetryAt: nextRetryAt.present ? nextRetryAt.value : this.nextRetryAt,
      );
  LocalVisit copyWithCompanion(LocalVisitsCompanion data) {
    return LocalVisit(
      localId: data.localId.present ? data.localId.value : this.localId,
      serverId: data.serverId.present ? data.serverId.value : this.serverId,
      outletId: data.outletId.present ? data.outletId.value : this.outletId,
      outletName:
          data.outletName.present ? data.outletName.value : this.outletName,
      visitDatetime: data.visitDatetime.present
          ? data.visitDatetime.value
          : this.visitDatetime,
      gpsLat: data.gpsLat.present ? data.gpsLat.value : this.gpsLat,
      gpsLng: data.gpsLng.present ? data.gpsLng.value : this.gpsLng,
      generalComments: data.generalComments.present
          ? data.generalComments.value
          : this.generalComments,
      ourFacings:
          data.ourFacings.present ? data.ourFacings.value : this.ourFacings,
      totalFacings: data.totalFacings.present
          ? data.totalFacings.value
          : this.totalFacings,
      shelfPhotoPath: data.shelfPhotoPath.present
          ? data.shelfPhotoPath.value
          : this.shelfPhotoPath,
      competitorObsJson: data.competitorObsJson.present
          ? data.competitorObsJson.value
          : this.competitorObsJson,
      deliveriesJson: data.deliveriesJson.present
          ? data.deliveriesJson.value
          : this.deliveriesJson,
      syncStatus:
          data.syncStatus.present ? data.syncStatus.value : this.syncStatus,
      syncError: data.syncError.present ? data.syncError.value : this.syncError,
      retryCount:
          data.retryCount.present ? data.retryCount.value : this.retryCount,
      nextRetryAt:
          data.nextRetryAt.present ? data.nextRetryAt.value : this.nextRetryAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('LocalVisit(')
          ..write('localId: $localId, ')
          ..write('serverId: $serverId, ')
          ..write('outletId: $outletId, ')
          ..write('outletName: $outletName, ')
          ..write('visitDatetime: $visitDatetime, ')
          ..write('gpsLat: $gpsLat, ')
          ..write('gpsLng: $gpsLng, ')
          ..write('generalComments: $generalComments, ')
          ..write('ourFacings: $ourFacings, ')
          ..write('totalFacings: $totalFacings, ')
          ..write('shelfPhotoPath: $shelfPhotoPath, ')
          ..write('competitorObsJson: $competitorObsJson, ')
          ..write('deliveriesJson: $deliveriesJson, ')
          ..write('syncStatus: $syncStatus, ')
          ..write('syncError: $syncError, ')
          ..write('retryCount: $retryCount, ')
          ..write('nextRetryAt: $nextRetryAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
      localId,
      serverId,
      outletId,
      outletName,
      visitDatetime,
      gpsLat,
      gpsLng,
      generalComments,
      ourFacings,
      totalFacings,
      shelfPhotoPath,
      competitorObsJson,
      deliveriesJson,
      syncStatus,
      syncError,
      retryCount,
      nextRetryAt);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is LocalVisit &&
          other.localId == this.localId &&
          other.serverId == this.serverId &&
          other.outletId == this.outletId &&
          other.outletName == this.outletName &&
          other.visitDatetime == this.visitDatetime &&
          other.gpsLat == this.gpsLat &&
          other.gpsLng == this.gpsLng &&
          other.generalComments == this.generalComments &&
          other.ourFacings == this.ourFacings &&
          other.totalFacings == this.totalFacings &&
          other.shelfPhotoPath == this.shelfPhotoPath &&
          other.competitorObsJson == this.competitorObsJson &&
          other.deliveriesJson == this.deliveriesJson &&
          other.syncStatus == this.syncStatus &&
          other.syncError == this.syncError &&
          other.retryCount == this.retryCount &&
          other.nextRetryAt == this.nextRetryAt);
}

class LocalVisitsCompanion extends UpdateCompanion<LocalVisit> {
  final Value<String> localId;
  final Value<String?> serverId;
  final Value<String> outletId;
  final Value<String> outletName;
  final Value<DateTime> visitDatetime;
  final Value<double?> gpsLat;
  final Value<double?> gpsLng;
  final Value<String?> generalComments;
  final Value<int?> ourFacings;
  final Value<int?> totalFacings;
  final Value<String?> shelfPhotoPath;
  final Value<String> competitorObsJson;
  final Value<String> deliveriesJson;
  final Value<String> syncStatus;
  final Value<String?> syncError;
  final Value<int> retryCount;
  final Value<DateTime?> nextRetryAt;
  final Value<int> rowid;
  const LocalVisitsCompanion({
    this.localId = const Value.absent(),
    this.serverId = const Value.absent(),
    this.outletId = const Value.absent(),
    this.outletName = const Value.absent(),
    this.visitDatetime = const Value.absent(),
    this.gpsLat = const Value.absent(),
    this.gpsLng = const Value.absent(),
    this.generalComments = const Value.absent(),
    this.ourFacings = const Value.absent(),
    this.totalFacings = const Value.absent(),
    this.shelfPhotoPath = const Value.absent(),
    this.competitorObsJson = const Value.absent(),
    this.deliveriesJson = const Value.absent(),
    this.syncStatus = const Value.absent(),
    this.syncError = const Value.absent(),
    this.retryCount = const Value.absent(),
    this.nextRetryAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  LocalVisitsCompanion.insert({
    required String localId,
    this.serverId = const Value.absent(),
    required String outletId,
    required String outletName,
    required DateTime visitDatetime,
    this.gpsLat = const Value.absent(),
    this.gpsLng = const Value.absent(),
    this.generalComments = const Value.absent(),
    this.ourFacings = const Value.absent(),
    this.totalFacings = const Value.absent(),
    this.shelfPhotoPath = const Value.absent(),
    this.competitorObsJson = const Value.absent(),
    this.deliveriesJson = const Value.absent(),
    this.syncStatus = const Value.absent(),
    this.syncError = const Value.absent(),
    this.retryCount = const Value.absent(),
    this.nextRetryAt = const Value.absent(),
    this.rowid = const Value.absent(),
  })  : localId = Value(localId),
        outletId = Value(outletId),
        outletName = Value(outletName),
        visitDatetime = Value(visitDatetime);
  static Insertable<LocalVisit> custom({
    Expression<String>? localId,
    Expression<String>? serverId,
    Expression<String>? outletId,
    Expression<String>? outletName,
    Expression<DateTime>? visitDatetime,
    Expression<double>? gpsLat,
    Expression<double>? gpsLng,
    Expression<String>? generalComments,
    Expression<int>? ourFacings,
    Expression<int>? totalFacings,
    Expression<String>? shelfPhotoPath,
    Expression<String>? competitorObsJson,
    Expression<String>? deliveriesJson,
    Expression<String>? syncStatus,
    Expression<String>? syncError,
    Expression<int>? retryCount,
    Expression<DateTime>? nextRetryAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (localId != null) 'local_id': localId,
      if (serverId != null) 'server_id': serverId,
      if (outletId != null) 'outlet_id': outletId,
      if (outletName != null) 'outlet_name': outletName,
      if (visitDatetime != null) 'visit_datetime': visitDatetime,
      if (gpsLat != null) 'gps_lat': gpsLat,
      if (gpsLng != null) 'gps_lng': gpsLng,
      if (generalComments != null) 'general_comments': generalComments,
      if (ourFacings != null) 'our_facings': ourFacings,
      if (totalFacings != null) 'total_facings': totalFacings,
      if (shelfPhotoPath != null) 'shelf_photo_path': shelfPhotoPath,
      if (competitorObsJson != null) 'competitor_obs_json': competitorObsJson,
      if (deliveriesJson != null) 'deliveries_json': deliveriesJson,
      if (syncStatus != null) 'sync_status': syncStatus,
      if (syncError != null) 'sync_error': syncError,
      if (retryCount != null) 'retry_count': retryCount,
      if (nextRetryAt != null) 'next_retry_at': nextRetryAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  LocalVisitsCompanion copyWith(
      {Value<String>? localId,
      Value<String?>? serverId,
      Value<String>? outletId,
      Value<String>? outletName,
      Value<DateTime>? visitDatetime,
      Value<double?>? gpsLat,
      Value<double?>? gpsLng,
      Value<String?>? generalComments,
      Value<int?>? ourFacings,
      Value<int?>? totalFacings,
      Value<String?>? shelfPhotoPath,
      Value<String>? competitorObsJson,
      Value<String>? deliveriesJson,
      Value<String>? syncStatus,
      Value<String?>? syncError,
      Value<int>? retryCount,
      Value<DateTime?>? nextRetryAt,
      Value<int>? rowid}) {
    return LocalVisitsCompanion(
      localId: localId ?? this.localId,
      serverId: serverId ?? this.serverId,
      outletId: outletId ?? this.outletId,
      outletName: outletName ?? this.outletName,
      visitDatetime: visitDatetime ?? this.visitDatetime,
      gpsLat: gpsLat ?? this.gpsLat,
      gpsLng: gpsLng ?? this.gpsLng,
      generalComments: generalComments ?? this.generalComments,
      ourFacings: ourFacings ?? this.ourFacings,
      totalFacings: totalFacings ?? this.totalFacings,
      shelfPhotoPath: shelfPhotoPath ?? this.shelfPhotoPath,
      competitorObsJson: competitorObsJson ?? this.competitorObsJson,
      deliveriesJson: deliveriesJson ?? this.deliveriesJson,
      syncStatus: syncStatus ?? this.syncStatus,
      syncError: syncError ?? this.syncError,
      retryCount: retryCount ?? this.retryCount,
      nextRetryAt: nextRetryAt ?? this.nextRetryAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (localId.present) {
      map['local_id'] = Variable<String>(localId.value);
    }
    if (serverId.present) {
      map['server_id'] = Variable<String>(serverId.value);
    }
    if (outletId.present) {
      map['outlet_id'] = Variable<String>(outletId.value);
    }
    if (outletName.present) {
      map['outlet_name'] = Variable<String>(outletName.value);
    }
    if (visitDatetime.present) {
      map['visit_datetime'] = Variable<DateTime>(visitDatetime.value);
    }
    if (gpsLat.present) {
      map['gps_lat'] = Variable<double>(gpsLat.value);
    }
    if (gpsLng.present) {
      map['gps_lng'] = Variable<double>(gpsLng.value);
    }
    if (generalComments.present) {
      map['general_comments'] = Variable<String>(generalComments.value);
    }
    if (ourFacings.present) {
      map['our_facings'] = Variable<int>(ourFacings.value);
    }
    if (totalFacings.present) {
      map['total_facings'] = Variable<int>(totalFacings.value);
    }
    if (shelfPhotoPath.present) {
      map['shelf_photo_path'] = Variable<String>(shelfPhotoPath.value);
    }
    if (competitorObsJson.present) {
      map['competitor_obs_json'] = Variable<String>(competitorObsJson.value);
    }
    if (deliveriesJson.present) {
      map['deliveries_json'] = Variable<String>(deliveriesJson.value);
    }
    if (syncStatus.present) {
      map['sync_status'] = Variable<String>(syncStatus.value);
    }
    if (syncError.present) {
      map['sync_error'] = Variable<String>(syncError.value);
    }
    if (retryCount.present) {
      map['retry_count'] = Variable<int>(retryCount.value);
    }
    if (nextRetryAt.present) {
      map['next_retry_at'] = Variable<DateTime>(nextRetryAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('LocalVisitsCompanion(')
          ..write('localId: $localId, ')
          ..write('serverId: $serverId, ')
          ..write('outletId: $outletId, ')
          ..write('outletName: $outletName, ')
          ..write('visitDatetime: $visitDatetime, ')
          ..write('gpsLat: $gpsLat, ')
          ..write('gpsLng: $gpsLng, ')
          ..write('generalComments: $generalComments, ')
          ..write('ourFacings: $ourFacings, ')
          ..write('totalFacings: $totalFacings, ')
          ..write('shelfPhotoPath: $shelfPhotoPath, ')
          ..write('competitorObsJson: $competitorObsJson, ')
          ..write('deliveriesJson: $deliveriesJson, ')
          ..write('syncStatus: $syncStatus, ')
          ..write('syncError: $syncError, ')
          ..write('retryCount: $retryCount, ')
          ..write('nextRetryAt: $nextRetryAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $LocalCollectionsTable extends LocalCollections
    with TableInfo<$LocalCollectionsTable, LocalCollection> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $LocalCollectionsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _localIdMeta =
      const VerificationMeta('localId');
  @override
  late final GeneratedColumn<String> localId = GeneratedColumn<String>(
      'local_id', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _serverIdMeta =
      const VerificationMeta('serverId');
  @override
  late final GeneratedColumn<String> serverId = GeneratedColumn<String>(
      'server_id', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _outletIdMeta =
      const VerificationMeta('outletId');
  @override
  late final GeneratedColumn<String> outletId = GeneratedColumn<String>(
      'outlet_id', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _outletNameMeta =
      const VerificationMeta('outletName');
  @override
  late final GeneratedColumn<String> outletName = GeneratedColumn<String>(
      'outlet_name', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _amountMeta = const VerificationMeta('amount');
  @override
  late final GeneratedColumn<double> amount = GeneratedColumn<double>(
      'amount', aliasedName, false,
      type: DriftSqlType.double, requiredDuringInsert: true);
  static const VerificationMeta _currencyMeta =
      const VerificationMeta('currency');
  @override
  late final GeneratedColumn<String> currency = GeneratedColumn<String>(
      'currency', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('KES'));
  static const VerificationMeta _paymentMethodMeta =
      const VerificationMeta('paymentMethod');
  @override
  late final GeneratedColumn<String> paymentMethod = GeneratedColumn<String>(
      'payment_method', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _collectionDatetimeMeta =
      const VerificationMeta('collectionDatetime');
  @override
  late final GeneratedColumn<DateTime> collectionDatetime =
      GeneratedColumn<DateTime>('collection_datetime', aliasedName, false,
          type: DriftSqlType.dateTime, requiredDuringInsert: true);
  static const VerificationMeta _referenceNumberMeta =
      const VerificationMeta('referenceNumber');
  @override
  late final GeneratedColumn<String> referenceNumber = GeneratedColumn<String>(
      'reference_number', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _notesMeta = const VerificationMeta('notes');
  @override
  late final GeneratedColumn<String> notes = GeneratedColumn<String>(
      'notes', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _syncStatusMeta =
      const VerificationMeta('syncStatus');
  @override
  late final GeneratedColumn<String> syncStatus = GeneratedColumn<String>(
      'sync_status', aliasedName, false,
      type: DriftSqlType.string,
      requiredDuringInsert: false,
      defaultValue: const Constant('pending'));
  static const VerificationMeta _syncErrorMeta =
      const VerificationMeta('syncError');
  @override
  late final GeneratedColumn<String> syncError = GeneratedColumn<String>(
      'sync_error', aliasedName, true,
      type: DriftSqlType.string, requiredDuringInsert: false);
  static const VerificationMeta _retryCountMeta =
      const VerificationMeta('retryCount');
  @override
  late final GeneratedColumn<int> retryCount = GeneratedColumn<int>(
      'retry_count', aliasedName, false,
      type: DriftSqlType.int,
      requiredDuringInsert: false,
      defaultValue: const Constant(0));
  static const VerificationMeta _nextRetryAtMeta =
      const VerificationMeta('nextRetryAt');
  @override
  late final GeneratedColumn<DateTime> nextRetryAt = GeneratedColumn<DateTime>(
      'next_retry_at', aliasedName, true,
      type: DriftSqlType.dateTime, requiredDuringInsert: false);
  @override
  List<GeneratedColumn> get $columns => [
        localId,
        serverId,
        outletId,
        outletName,
        amount,
        currency,
        paymentMethod,
        collectionDatetime,
        referenceNumber,
        notes,
        syncStatus,
        syncError,
        retryCount,
        nextRetryAt
      ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'local_collections';
  @override
  VerificationContext validateIntegrity(Insertable<LocalCollection> instance,
      {bool isInserting = false}) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('local_id')) {
      context.handle(_localIdMeta,
          localId.isAcceptableOrUnknown(data['local_id']!, _localIdMeta));
    } else if (isInserting) {
      context.missing(_localIdMeta);
    }
    if (data.containsKey('server_id')) {
      context.handle(_serverIdMeta,
          serverId.isAcceptableOrUnknown(data['server_id']!, _serverIdMeta));
    }
    if (data.containsKey('outlet_id')) {
      context.handle(_outletIdMeta,
          outletId.isAcceptableOrUnknown(data['outlet_id']!, _outletIdMeta));
    }
    if (data.containsKey('outlet_name')) {
      context.handle(
          _outletNameMeta,
          outletName.isAcceptableOrUnknown(
              data['outlet_name']!, _outletNameMeta));
    }
    if (data.containsKey('amount')) {
      context.handle(_amountMeta,
          amount.isAcceptableOrUnknown(data['amount']!, _amountMeta));
    } else if (isInserting) {
      context.missing(_amountMeta);
    }
    if (data.containsKey('currency')) {
      context.handle(_currencyMeta,
          currency.isAcceptableOrUnknown(data['currency']!, _currencyMeta));
    }
    if (data.containsKey('payment_method')) {
      context.handle(
          _paymentMethodMeta,
          paymentMethod.isAcceptableOrUnknown(
              data['payment_method']!, _paymentMethodMeta));
    } else if (isInserting) {
      context.missing(_paymentMethodMeta);
    }
    if (data.containsKey('collection_datetime')) {
      context.handle(
          _collectionDatetimeMeta,
          collectionDatetime.isAcceptableOrUnknown(
              data['collection_datetime']!, _collectionDatetimeMeta));
    } else if (isInserting) {
      context.missing(_collectionDatetimeMeta);
    }
    if (data.containsKey('reference_number')) {
      context.handle(
          _referenceNumberMeta,
          referenceNumber.isAcceptableOrUnknown(
              data['reference_number']!, _referenceNumberMeta));
    }
    if (data.containsKey('notes')) {
      context.handle(
          _notesMeta, notes.isAcceptableOrUnknown(data['notes']!, _notesMeta));
    }
    if (data.containsKey('sync_status')) {
      context.handle(
          _syncStatusMeta,
          syncStatus.isAcceptableOrUnknown(
              data['sync_status']!, _syncStatusMeta));
    }
    if (data.containsKey('sync_error')) {
      context.handle(_syncErrorMeta,
          syncError.isAcceptableOrUnknown(data['sync_error']!, _syncErrorMeta));
    }
    if (data.containsKey('retry_count')) {
      context.handle(
          _retryCountMeta,
          retryCount.isAcceptableOrUnknown(
              data['retry_count']!, _retryCountMeta));
    }
    if (data.containsKey('next_retry_at')) {
      context.handle(
          _nextRetryAtMeta,
          nextRetryAt.isAcceptableOrUnknown(
              data['next_retry_at']!, _nextRetryAtMeta));
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {localId};
  @override
  LocalCollection map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return LocalCollection(
      localId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}local_id'])!,
      serverId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}server_id']),
      outletId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}outlet_id']),
      outletName: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}outlet_name']),
      amount: attachedDatabase.typeMapping
          .read(DriftSqlType.double, data['${effectivePrefix}amount'])!,
      currency: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}currency'])!,
      paymentMethod: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}payment_method'])!,
      collectionDatetime: attachedDatabase.typeMapping.read(
          DriftSqlType.dateTime,
          data['${effectivePrefix}collection_datetime'])!,
      referenceNumber: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}reference_number']),
      notes: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}notes']),
      syncStatus: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}sync_status'])!,
      syncError: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}sync_error']),
      retryCount: attachedDatabase.typeMapping
          .read(DriftSqlType.int, data['${effectivePrefix}retry_count'])!,
      nextRetryAt: attachedDatabase.typeMapping
          .read(DriftSqlType.dateTime, data['${effectivePrefix}next_retry_at']),
    );
  }

  @override
  $LocalCollectionsTable createAlias(String alias) {
    return $LocalCollectionsTable(attachedDatabase, alias);
  }
}

class LocalCollection extends DataClass implements Insertable<LocalCollection> {
  final String localId;
  final String? serverId;
  final String? outletId;
  final String? outletName;
  final double amount;
  final String currency;
  final String paymentMethod;
  final DateTime collectionDatetime;
  final String? referenceNumber;
  final String? notes;
  final String syncStatus;
  final String? syncError;
  final int retryCount;
  final DateTime? nextRetryAt;
  const LocalCollection(
      {required this.localId,
      this.serverId,
      this.outletId,
      this.outletName,
      required this.amount,
      required this.currency,
      required this.paymentMethod,
      required this.collectionDatetime,
      this.referenceNumber,
      this.notes,
      required this.syncStatus,
      this.syncError,
      required this.retryCount,
      this.nextRetryAt});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['local_id'] = Variable<String>(localId);
    if (!nullToAbsent || serverId != null) {
      map['server_id'] = Variable<String>(serverId);
    }
    if (!nullToAbsent || outletId != null) {
      map['outlet_id'] = Variable<String>(outletId);
    }
    if (!nullToAbsent || outletName != null) {
      map['outlet_name'] = Variable<String>(outletName);
    }
    map['amount'] = Variable<double>(amount);
    map['currency'] = Variable<String>(currency);
    map['payment_method'] = Variable<String>(paymentMethod);
    map['collection_datetime'] = Variable<DateTime>(collectionDatetime);
    if (!nullToAbsent || referenceNumber != null) {
      map['reference_number'] = Variable<String>(referenceNumber);
    }
    if (!nullToAbsent || notes != null) {
      map['notes'] = Variable<String>(notes);
    }
    map['sync_status'] = Variable<String>(syncStatus);
    if (!nullToAbsent || syncError != null) {
      map['sync_error'] = Variable<String>(syncError);
    }
    map['retry_count'] = Variable<int>(retryCount);
    if (!nullToAbsent || nextRetryAt != null) {
      map['next_retry_at'] = Variable<DateTime>(nextRetryAt);
    }
    return map;
  }

  LocalCollectionsCompanion toCompanion(bool nullToAbsent) {
    return LocalCollectionsCompanion(
      localId: Value(localId),
      serverId: serverId == null && nullToAbsent
          ? const Value.absent()
          : Value(serverId),
      outletId: outletId == null && nullToAbsent
          ? const Value.absent()
          : Value(outletId),
      outletName: outletName == null && nullToAbsent
          ? const Value.absent()
          : Value(outletName),
      amount: Value(amount),
      currency: Value(currency),
      paymentMethod: Value(paymentMethod),
      collectionDatetime: Value(collectionDatetime),
      referenceNumber: referenceNumber == null && nullToAbsent
          ? const Value.absent()
          : Value(referenceNumber),
      notes:
          notes == null && nullToAbsent ? const Value.absent() : Value(notes),
      syncStatus: Value(syncStatus),
      syncError: syncError == null && nullToAbsent
          ? const Value.absent()
          : Value(syncError),
      retryCount: Value(retryCount),
      nextRetryAt: nextRetryAt == null && nullToAbsent
          ? const Value.absent()
          : Value(nextRetryAt),
    );
  }

  factory LocalCollection.fromJson(Map<String, dynamic> json,
      {ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return LocalCollection(
      localId: serializer.fromJson<String>(json['localId']),
      serverId: serializer.fromJson<String?>(json['serverId']),
      outletId: serializer.fromJson<String?>(json['outletId']),
      outletName: serializer.fromJson<String?>(json['outletName']),
      amount: serializer.fromJson<double>(json['amount']),
      currency: serializer.fromJson<String>(json['currency']),
      paymentMethod: serializer.fromJson<String>(json['paymentMethod']),
      collectionDatetime:
          serializer.fromJson<DateTime>(json['collectionDatetime']),
      referenceNumber: serializer.fromJson<String?>(json['referenceNumber']),
      notes: serializer.fromJson<String?>(json['notes']),
      syncStatus: serializer.fromJson<String>(json['syncStatus']),
      syncError: serializer.fromJson<String?>(json['syncError']),
      retryCount: serializer.fromJson<int>(json['retryCount']),
      nextRetryAt: serializer.fromJson<DateTime?>(json['nextRetryAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'localId': serializer.toJson<String>(localId),
      'serverId': serializer.toJson<String?>(serverId),
      'outletId': serializer.toJson<String?>(outletId),
      'outletName': serializer.toJson<String?>(outletName),
      'amount': serializer.toJson<double>(amount),
      'currency': serializer.toJson<String>(currency),
      'paymentMethod': serializer.toJson<String>(paymentMethod),
      'collectionDatetime': serializer.toJson<DateTime>(collectionDatetime),
      'referenceNumber': serializer.toJson<String?>(referenceNumber),
      'notes': serializer.toJson<String?>(notes),
      'syncStatus': serializer.toJson<String>(syncStatus),
      'syncError': serializer.toJson<String?>(syncError),
      'retryCount': serializer.toJson<int>(retryCount),
      'nextRetryAt': serializer.toJson<DateTime?>(nextRetryAt),
    };
  }

  LocalCollection copyWith(
          {String? localId,
          Value<String?> serverId = const Value.absent(),
          Value<String?> outletId = const Value.absent(),
          Value<String?> outletName = const Value.absent(),
          double? amount,
          String? currency,
          String? paymentMethod,
          DateTime? collectionDatetime,
          Value<String?> referenceNumber = const Value.absent(),
          Value<String?> notes = const Value.absent(),
          String? syncStatus,
          Value<String?> syncError = const Value.absent(),
          int? retryCount,
          Value<DateTime?> nextRetryAt = const Value.absent()}) =>
      LocalCollection(
        localId: localId ?? this.localId,
        serverId: serverId.present ? serverId.value : this.serverId,
        outletId: outletId.present ? outletId.value : this.outletId,
        outletName: outletName.present ? outletName.value : this.outletName,
        amount: amount ?? this.amount,
        currency: currency ?? this.currency,
        paymentMethod: paymentMethod ?? this.paymentMethod,
        collectionDatetime: collectionDatetime ?? this.collectionDatetime,
        referenceNumber: referenceNumber.present
            ? referenceNumber.value
            : this.referenceNumber,
        notes: notes.present ? notes.value : this.notes,
        syncStatus: syncStatus ?? this.syncStatus,
        syncError: syncError.present ? syncError.value : this.syncError,
        retryCount: retryCount ?? this.retryCount,
        nextRetryAt: nextRetryAt.present ? nextRetryAt.value : this.nextRetryAt,
      );
  LocalCollection copyWithCompanion(LocalCollectionsCompanion data) {
    return LocalCollection(
      localId: data.localId.present ? data.localId.value : this.localId,
      serverId: data.serverId.present ? data.serverId.value : this.serverId,
      outletId: data.outletId.present ? data.outletId.value : this.outletId,
      outletName:
          data.outletName.present ? data.outletName.value : this.outletName,
      amount: data.amount.present ? data.amount.value : this.amount,
      currency: data.currency.present ? data.currency.value : this.currency,
      paymentMethod: data.paymentMethod.present
          ? data.paymentMethod.value
          : this.paymentMethod,
      collectionDatetime: data.collectionDatetime.present
          ? data.collectionDatetime.value
          : this.collectionDatetime,
      referenceNumber: data.referenceNumber.present
          ? data.referenceNumber.value
          : this.referenceNumber,
      notes: data.notes.present ? data.notes.value : this.notes,
      syncStatus:
          data.syncStatus.present ? data.syncStatus.value : this.syncStatus,
      syncError: data.syncError.present ? data.syncError.value : this.syncError,
      retryCount:
          data.retryCount.present ? data.retryCount.value : this.retryCount,
      nextRetryAt:
          data.nextRetryAt.present ? data.nextRetryAt.value : this.nextRetryAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('LocalCollection(')
          ..write('localId: $localId, ')
          ..write('serverId: $serverId, ')
          ..write('outletId: $outletId, ')
          ..write('outletName: $outletName, ')
          ..write('amount: $amount, ')
          ..write('currency: $currency, ')
          ..write('paymentMethod: $paymentMethod, ')
          ..write('collectionDatetime: $collectionDatetime, ')
          ..write('referenceNumber: $referenceNumber, ')
          ..write('notes: $notes, ')
          ..write('syncStatus: $syncStatus, ')
          ..write('syncError: $syncError, ')
          ..write('retryCount: $retryCount, ')
          ..write('nextRetryAt: $nextRetryAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
      localId,
      serverId,
      outletId,
      outletName,
      amount,
      currency,
      paymentMethod,
      collectionDatetime,
      referenceNumber,
      notes,
      syncStatus,
      syncError,
      retryCount,
      nextRetryAt);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is LocalCollection &&
          other.localId == this.localId &&
          other.serverId == this.serverId &&
          other.outletId == this.outletId &&
          other.outletName == this.outletName &&
          other.amount == this.amount &&
          other.currency == this.currency &&
          other.paymentMethod == this.paymentMethod &&
          other.collectionDatetime == this.collectionDatetime &&
          other.referenceNumber == this.referenceNumber &&
          other.notes == this.notes &&
          other.syncStatus == this.syncStatus &&
          other.syncError == this.syncError &&
          other.retryCount == this.retryCount &&
          other.nextRetryAt == this.nextRetryAt);
}

class LocalCollectionsCompanion extends UpdateCompanion<LocalCollection> {
  final Value<String> localId;
  final Value<String?> serverId;
  final Value<String?> outletId;
  final Value<String?> outletName;
  final Value<double> amount;
  final Value<String> currency;
  final Value<String> paymentMethod;
  final Value<DateTime> collectionDatetime;
  final Value<String?> referenceNumber;
  final Value<String?> notes;
  final Value<String> syncStatus;
  final Value<String?> syncError;
  final Value<int> retryCount;
  final Value<DateTime?> nextRetryAt;
  final Value<int> rowid;
  const LocalCollectionsCompanion({
    this.localId = const Value.absent(),
    this.serverId = const Value.absent(),
    this.outletId = const Value.absent(),
    this.outletName = const Value.absent(),
    this.amount = const Value.absent(),
    this.currency = const Value.absent(),
    this.paymentMethod = const Value.absent(),
    this.collectionDatetime = const Value.absent(),
    this.referenceNumber = const Value.absent(),
    this.notes = const Value.absent(),
    this.syncStatus = const Value.absent(),
    this.syncError = const Value.absent(),
    this.retryCount = const Value.absent(),
    this.nextRetryAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  LocalCollectionsCompanion.insert({
    required String localId,
    this.serverId = const Value.absent(),
    this.outletId = const Value.absent(),
    this.outletName = const Value.absent(),
    required double amount,
    this.currency = const Value.absent(),
    required String paymentMethod,
    required DateTime collectionDatetime,
    this.referenceNumber = const Value.absent(),
    this.notes = const Value.absent(),
    this.syncStatus = const Value.absent(),
    this.syncError = const Value.absent(),
    this.retryCount = const Value.absent(),
    this.nextRetryAt = const Value.absent(),
    this.rowid = const Value.absent(),
  })  : localId = Value(localId),
        amount = Value(amount),
        paymentMethod = Value(paymentMethod),
        collectionDatetime = Value(collectionDatetime);
  static Insertable<LocalCollection> custom({
    Expression<String>? localId,
    Expression<String>? serverId,
    Expression<String>? outletId,
    Expression<String>? outletName,
    Expression<double>? amount,
    Expression<String>? currency,
    Expression<String>? paymentMethod,
    Expression<DateTime>? collectionDatetime,
    Expression<String>? referenceNumber,
    Expression<String>? notes,
    Expression<String>? syncStatus,
    Expression<String>? syncError,
    Expression<int>? retryCount,
    Expression<DateTime>? nextRetryAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (localId != null) 'local_id': localId,
      if (serverId != null) 'server_id': serverId,
      if (outletId != null) 'outlet_id': outletId,
      if (outletName != null) 'outlet_name': outletName,
      if (amount != null) 'amount': amount,
      if (currency != null) 'currency': currency,
      if (paymentMethod != null) 'payment_method': paymentMethod,
      if (collectionDatetime != null) 'collection_datetime': collectionDatetime,
      if (referenceNumber != null) 'reference_number': referenceNumber,
      if (notes != null) 'notes': notes,
      if (syncStatus != null) 'sync_status': syncStatus,
      if (syncError != null) 'sync_error': syncError,
      if (retryCount != null) 'retry_count': retryCount,
      if (nextRetryAt != null) 'next_retry_at': nextRetryAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  LocalCollectionsCompanion copyWith(
      {Value<String>? localId,
      Value<String?>? serverId,
      Value<String?>? outletId,
      Value<String?>? outletName,
      Value<double>? amount,
      Value<String>? currency,
      Value<String>? paymentMethod,
      Value<DateTime>? collectionDatetime,
      Value<String?>? referenceNumber,
      Value<String?>? notes,
      Value<String>? syncStatus,
      Value<String?>? syncError,
      Value<int>? retryCount,
      Value<DateTime?>? nextRetryAt,
      Value<int>? rowid}) {
    return LocalCollectionsCompanion(
      localId: localId ?? this.localId,
      serverId: serverId ?? this.serverId,
      outletId: outletId ?? this.outletId,
      outletName: outletName ?? this.outletName,
      amount: amount ?? this.amount,
      currency: currency ?? this.currency,
      paymentMethod: paymentMethod ?? this.paymentMethod,
      collectionDatetime: collectionDatetime ?? this.collectionDatetime,
      referenceNumber: referenceNumber ?? this.referenceNumber,
      notes: notes ?? this.notes,
      syncStatus: syncStatus ?? this.syncStatus,
      syncError: syncError ?? this.syncError,
      retryCount: retryCount ?? this.retryCount,
      nextRetryAt: nextRetryAt ?? this.nextRetryAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (localId.present) {
      map['local_id'] = Variable<String>(localId.value);
    }
    if (serverId.present) {
      map['server_id'] = Variable<String>(serverId.value);
    }
    if (outletId.present) {
      map['outlet_id'] = Variable<String>(outletId.value);
    }
    if (outletName.present) {
      map['outlet_name'] = Variable<String>(outletName.value);
    }
    if (amount.present) {
      map['amount'] = Variable<double>(amount.value);
    }
    if (currency.present) {
      map['currency'] = Variable<String>(currency.value);
    }
    if (paymentMethod.present) {
      map['payment_method'] = Variable<String>(paymentMethod.value);
    }
    if (collectionDatetime.present) {
      map['collection_datetime'] = Variable<DateTime>(collectionDatetime.value);
    }
    if (referenceNumber.present) {
      map['reference_number'] = Variable<String>(referenceNumber.value);
    }
    if (notes.present) {
      map['notes'] = Variable<String>(notes.value);
    }
    if (syncStatus.present) {
      map['sync_status'] = Variable<String>(syncStatus.value);
    }
    if (syncError.present) {
      map['sync_error'] = Variable<String>(syncError.value);
    }
    if (retryCount.present) {
      map['retry_count'] = Variable<int>(retryCount.value);
    }
    if (nextRetryAt.present) {
      map['next_retry_at'] = Variable<DateTime>(nextRetryAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('LocalCollectionsCompanion(')
          ..write('localId: $localId, ')
          ..write('serverId: $serverId, ')
          ..write('outletId: $outletId, ')
          ..write('outletName: $outletName, ')
          ..write('amount: $amount, ')
          ..write('currency: $currency, ')
          ..write('paymentMethod: $paymentMethod, ')
          ..write('collectionDatetime: $collectionDatetime, ')
          ..write('referenceNumber: $referenceNumber, ')
          ..write('notes: $notes, ')
          ..write('syncStatus: $syncStatus, ')
          ..write('syncError: $syncError, ')
          ..write('retryCount: $retryCount, ')
          ..write('nextRetryAt: $nextRetryAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $SyncConflictsTable extends SyncConflicts
    with TableInfo<$SyncConflictsTable, SyncConflict> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $SyncConflictsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _idMeta = const VerificationMeta('id');
  @override
  late final GeneratedColumn<int> id = GeneratedColumn<int>(
      'id', aliasedName, false,
      hasAutoIncrement: true,
      type: DriftSqlType.int,
      requiredDuringInsert: false,
      defaultConstraints:
          GeneratedColumn.constraintIsAlways('PRIMARY KEY AUTOINCREMENT'));
  static const VerificationMeta _entityTypeMeta =
      const VerificationMeta('entityType');
  @override
  late final GeneratedColumn<String> entityType = GeneratedColumn<String>(
      'entity_type', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _entityIdMeta =
      const VerificationMeta('entityId');
  @override
  late final GeneratedColumn<String> entityId = GeneratedColumn<String>(
      'entity_id', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _targetNameMeta =
      const VerificationMeta('targetName');
  @override
  late final GeneratedColumn<String> targetName = GeneratedColumn<String>(
      'target_name', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _messageMeta =
      const VerificationMeta('message');
  @override
  late final GeneratedColumn<String> message = GeneratedColumn<String>(
      'message', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _localSnapshotJsonMeta =
      const VerificationMeta('localSnapshotJson');
  @override
  late final GeneratedColumn<String> localSnapshotJson =
      GeneratedColumn<String>('local_snapshot_json', aliasedName, false,
          type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _serverSnapshotJsonMeta =
      const VerificationMeta('serverSnapshotJson');
  @override
  late final GeneratedColumn<String> serverSnapshotJson =
      GeneratedColumn<String>('server_snapshot_json', aliasedName, false,
          type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _createdAtMeta =
      const VerificationMeta('createdAt');
  @override
  late final GeneratedColumn<DateTime> createdAt = GeneratedColumn<DateTime>(
      'created_at', aliasedName, false,
      type: DriftSqlType.dateTime,
      requiredDuringInsert: false,
      defaultValue: currentDateAndTime);
  static const VerificationMeta _resolvedMeta =
      const VerificationMeta('resolved');
  @override
  late final GeneratedColumn<bool> resolved = GeneratedColumn<bool>(
      'resolved', aliasedName, false,
      type: DriftSqlType.bool,
      requiredDuringInsert: false,
      defaultConstraints:
          GeneratedColumn.constraintIsAlways('CHECK ("resolved" IN (0, 1))'),
      defaultValue: const Constant(false));
  @override
  List<GeneratedColumn> get $columns => [
        id,
        entityType,
        entityId,
        targetName,
        message,
        localSnapshotJson,
        serverSnapshotJson,
        createdAt,
        resolved
      ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'sync_conflicts';
  @override
  VerificationContext validateIntegrity(Insertable<SyncConflict> instance,
      {bool isInserting = false}) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('id')) {
      context.handle(_idMeta, id.isAcceptableOrUnknown(data['id']!, _idMeta));
    }
    if (data.containsKey('entity_type')) {
      context.handle(
          _entityTypeMeta,
          entityType.isAcceptableOrUnknown(
              data['entity_type']!, _entityTypeMeta));
    } else if (isInserting) {
      context.missing(_entityTypeMeta);
    }
    if (data.containsKey('entity_id')) {
      context.handle(_entityIdMeta,
          entityId.isAcceptableOrUnknown(data['entity_id']!, _entityIdMeta));
    } else if (isInserting) {
      context.missing(_entityIdMeta);
    }
    if (data.containsKey('target_name')) {
      context.handle(
          _targetNameMeta,
          targetName.isAcceptableOrUnknown(
              data['target_name']!, _targetNameMeta));
    } else if (isInserting) {
      context.missing(_targetNameMeta);
    }
    if (data.containsKey('message')) {
      context.handle(_messageMeta,
          message.isAcceptableOrUnknown(data['message']!, _messageMeta));
    } else if (isInserting) {
      context.missing(_messageMeta);
    }
    if (data.containsKey('local_snapshot_json')) {
      context.handle(
          _localSnapshotJsonMeta,
          localSnapshotJson.isAcceptableOrUnknown(
              data['local_snapshot_json']!, _localSnapshotJsonMeta));
    } else if (isInserting) {
      context.missing(_localSnapshotJsonMeta);
    }
    if (data.containsKey('server_snapshot_json')) {
      context.handle(
          _serverSnapshotJsonMeta,
          serverSnapshotJson.isAcceptableOrUnknown(
              data['server_snapshot_json']!, _serverSnapshotJsonMeta));
    } else if (isInserting) {
      context.missing(_serverSnapshotJsonMeta);
    }
    if (data.containsKey('created_at')) {
      context.handle(_createdAtMeta,
          createdAt.isAcceptableOrUnknown(data['created_at']!, _createdAtMeta));
    }
    if (data.containsKey('resolved')) {
      context.handle(_resolvedMeta,
          resolved.isAcceptableOrUnknown(data['resolved']!, _resolvedMeta));
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {id};
  @override
  SyncConflict map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return SyncConflict(
      id: attachedDatabase.typeMapping
          .read(DriftSqlType.int, data['${effectivePrefix}id'])!,
      entityType: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}entity_type'])!,
      entityId: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}entity_id'])!,
      targetName: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}target_name'])!,
      message: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}message'])!,
      localSnapshotJson: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}local_snapshot_json'])!,
      serverSnapshotJson: attachedDatabase.typeMapping.read(
          DriftSqlType.string, data['${effectivePrefix}server_snapshot_json'])!,
      createdAt: attachedDatabase.typeMapping
          .read(DriftSqlType.dateTime, data['${effectivePrefix}created_at'])!,
      resolved: attachedDatabase.typeMapping
          .read(DriftSqlType.bool, data['${effectivePrefix}resolved'])!,
    );
  }

  @override
  $SyncConflictsTable createAlias(String alias) {
    return $SyncConflictsTable(attachedDatabase, alias);
  }
}

class SyncConflict extends DataClass implements Insertable<SyncConflict> {
  final int id;
  final String entityType;
  final String entityId;
  final String targetName;
  final String message;
  final String localSnapshotJson;
  final String serverSnapshotJson;
  final DateTime createdAt;
  final bool resolved;
  const SyncConflict(
      {required this.id,
      required this.entityType,
      required this.entityId,
      required this.targetName,
      required this.message,
      required this.localSnapshotJson,
      required this.serverSnapshotJson,
      required this.createdAt,
      required this.resolved});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['id'] = Variable<int>(id);
    map['entity_type'] = Variable<String>(entityType);
    map['entity_id'] = Variable<String>(entityId);
    map['target_name'] = Variable<String>(targetName);
    map['message'] = Variable<String>(message);
    map['local_snapshot_json'] = Variable<String>(localSnapshotJson);
    map['server_snapshot_json'] = Variable<String>(serverSnapshotJson);
    map['created_at'] = Variable<DateTime>(createdAt);
    map['resolved'] = Variable<bool>(resolved);
    return map;
  }

  SyncConflictsCompanion toCompanion(bool nullToAbsent) {
    return SyncConflictsCompanion(
      id: Value(id),
      entityType: Value(entityType),
      entityId: Value(entityId),
      targetName: Value(targetName),
      message: Value(message),
      localSnapshotJson: Value(localSnapshotJson),
      serverSnapshotJson: Value(serverSnapshotJson),
      createdAt: Value(createdAt),
      resolved: Value(resolved),
    );
  }

  factory SyncConflict.fromJson(Map<String, dynamic> json,
      {ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return SyncConflict(
      id: serializer.fromJson<int>(json['id']),
      entityType: serializer.fromJson<String>(json['entityType']),
      entityId: serializer.fromJson<String>(json['entityId']),
      targetName: serializer.fromJson<String>(json['targetName']),
      message: serializer.fromJson<String>(json['message']),
      localSnapshotJson: serializer.fromJson<String>(json['localSnapshotJson']),
      serverSnapshotJson:
          serializer.fromJson<String>(json['serverSnapshotJson']),
      createdAt: serializer.fromJson<DateTime>(json['createdAt']),
      resolved: serializer.fromJson<bool>(json['resolved']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'id': serializer.toJson<int>(id),
      'entityType': serializer.toJson<String>(entityType),
      'entityId': serializer.toJson<String>(entityId),
      'targetName': serializer.toJson<String>(targetName),
      'message': serializer.toJson<String>(message),
      'localSnapshotJson': serializer.toJson<String>(localSnapshotJson),
      'serverSnapshotJson': serializer.toJson<String>(serverSnapshotJson),
      'createdAt': serializer.toJson<DateTime>(createdAt),
      'resolved': serializer.toJson<bool>(resolved),
    };
  }

  SyncConflict copyWith(
          {int? id,
          String? entityType,
          String? entityId,
          String? targetName,
          String? message,
          String? localSnapshotJson,
          String? serverSnapshotJson,
          DateTime? createdAt,
          bool? resolved}) =>
      SyncConflict(
        id: id ?? this.id,
        entityType: entityType ?? this.entityType,
        entityId: entityId ?? this.entityId,
        targetName: targetName ?? this.targetName,
        message: message ?? this.message,
        localSnapshotJson: localSnapshotJson ?? this.localSnapshotJson,
        serverSnapshotJson: serverSnapshotJson ?? this.serverSnapshotJson,
        createdAt: createdAt ?? this.createdAt,
        resolved: resolved ?? this.resolved,
      );
  SyncConflict copyWithCompanion(SyncConflictsCompanion data) {
    return SyncConflict(
      id: data.id.present ? data.id.value : this.id,
      entityType:
          data.entityType.present ? data.entityType.value : this.entityType,
      entityId: data.entityId.present ? data.entityId.value : this.entityId,
      targetName:
          data.targetName.present ? data.targetName.value : this.targetName,
      message: data.message.present ? data.message.value : this.message,
      localSnapshotJson: data.localSnapshotJson.present
          ? data.localSnapshotJson.value
          : this.localSnapshotJson,
      serverSnapshotJson: data.serverSnapshotJson.present
          ? data.serverSnapshotJson.value
          : this.serverSnapshotJson,
      createdAt: data.createdAt.present ? data.createdAt.value : this.createdAt,
      resolved: data.resolved.present ? data.resolved.value : this.resolved,
    );
  }

  @override
  String toString() {
    return (StringBuffer('SyncConflict(')
          ..write('id: $id, ')
          ..write('entityType: $entityType, ')
          ..write('entityId: $entityId, ')
          ..write('targetName: $targetName, ')
          ..write('message: $message, ')
          ..write('localSnapshotJson: $localSnapshotJson, ')
          ..write('serverSnapshotJson: $serverSnapshotJson, ')
          ..write('createdAt: $createdAt, ')
          ..write('resolved: $resolved')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(id, entityType, entityId, targetName, message,
      localSnapshotJson, serverSnapshotJson, createdAt, resolved);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is SyncConflict &&
          other.id == this.id &&
          other.entityType == this.entityType &&
          other.entityId == this.entityId &&
          other.targetName == this.targetName &&
          other.message == this.message &&
          other.localSnapshotJson == this.localSnapshotJson &&
          other.serverSnapshotJson == this.serverSnapshotJson &&
          other.createdAt == this.createdAt &&
          other.resolved == this.resolved);
}

class SyncConflictsCompanion extends UpdateCompanion<SyncConflict> {
  final Value<int> id;
  final Value<String> entityType;
  final Value<String> entityId;
  final Value<String> targetName;
  final Value<String> message;
  final Value<String> localSnapshotJson;
  final Value<String> serverSnapshotJson;
  final Value<DateTime> createdAt;
  final Value<bool> resolved;
  const SyncConflictsCompanion({
    this.id = const Value.absent(),
    this.entityType = const Value.absent(),
    this.entityId = const Value.absent(),
    this.targetName = const Value.absent(),
    this.message = const Value.absent(),
    this.localSnapshotJson = const Value.absent(),
    this.serverSnapshotJson = const Value.absent(),
    this.createdAt = const Value.absent(),
    this.resolved = const Value.absent(),
  });
  SyncConflictsCompanion.insert({
    this.id = const Value.absent(),
    required String entityType,
    required String entityId,
    required String targetName,
    required String message,
    required String localSnapshotJson,
    required String serverSnapshotJson,
    this.createdAt = const Value.absent(),
    this.resolved = const Value.absent(),
  })  : entityType = Value(entityType),
        entityId = Value(entityId),
        targetName = Value(targetName),
        message = Value(message),
        localSnapshotJson = Value(localSnapshotJson),
        serverSnapshotJson = Value(serverSnapshotJson);
  static Insertable<SyncConflict> custom({
    Expression<int>? id,
    Expression<String>? entityType,
    Expression<String>? entityId,
    Expression<String>? targetName,
    Expression<String>? message,
    Expression<String>? localSnapshotJson,
    Expression<String>? serverSnapshotJson,
    Expression<DateTime>? createdAt,
    Expression<bool>? resolved,
  }) {
    return RawValuesInsertable({
      if (id != null) 'id': id,
      if (entityType != null) 'entity_type': entityType,
      if (entityId != null) 'entity_id': entityId,
      if (targetName != null) 'target_name': targetName,
      if (message != null) 'message': message,
      if (localSnapshotJson != null) 'local_snapshot_json': localSnapshotJson,
      if (serverSnapshotJson != null)
        'server_snapshot_json': serverSnapshotJson,
      if (createdAt != null) 'created_at': createdAt,
      if (resolved != null) 'resolved': resolved,
    });
  }

  SyncConflictsCompanion copyWith(
      {Value<int>? id,
      Value<String>? entityType,
      Value<String>? entityId,
      Value<String>? targetName,
      Value<String>? message,
      Value<String>? localSnapshotJson,
      Value<String>? serverSnapshotJson,
      Value<DateTime>? createdAt,
      Value<bool>? resolved}) {
    return SyncConflictsCompanion(
      id: id ?? this.id,
      entityType: entityType ?? this.entityType,
      entityId: entityId ?? this.entityId,
      targetName: targetName ?? this.targetName,
      message: message ?? this.message,
      localSnapshotJson: localSnapshotJson ?? this.localSnapshotJson,
      serverSnapshotJson: serverSnapshotJson ?? this.serverSnapshotJson,
      createdAt: createdAt ?? this.createdAt,
      resolved: resolved ?? this.resolved,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (id.present) {
      map['id'] = Variable<int>(id.value);
    }
    if (entityType.present) {
      map['entity_type'] = Variable<String>(entityType.value);
    }
    if (entityId.present) {
      map['entity_id'] = Variable<String>(entityId.value);
    }
    if (targetName.present) {
      map['target_name'] = Variable<String>(targetName.value);
    }
    if (message.present) {
      map['message'] = Variable<String>(message.value);
    }
    if (localSnapshotJson.present) {
      map['local_snapshot_json'] = Variable<String>(localSnapshotJson.value);
    }
    if (serverSnapshotJson.present) {
      map['server_snapshot_json'] = Variable<String>(serverSnapshotJson.value);
    }
    if (createdAt.present) {
      map['created_at'] = Variable<DateTime>(createdAt.value);
    }
    if (resolved.present) {
      map['resolved'] = Variable<bool>(resolved.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('SyncConflictsCompanion(')
          ..write('id: $id, ')
          ..write('entityType: $entityType, ')
          ..write('entityId: $entityId, ')
          ..write('targetName: $targetName, ')
          ..write('message: $message, ')
          ..write('localSnapshotJson: $localSnapshotJson, ')
          ..write('serverSnapshotJson: $serverSnapshotJson, ')
          ..write('createdAt: $createdAt, ')
          ..write('resolved: $resolved')
          ..write(')'))
        .toString();
  }
}

class $CachedAppStateTable extends CachedAppState
    with TableInfo<$CachedAppStateTable, CachedAppStateData> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $CachedAppStateTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _keyMeta = const VerificationMeta('key');
  @override
  late final GeneratedColumn<String> key = GeneratedColumn<String>(
      'key', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _valueJsonMeta =
      const VerificationMeta('valueJson');
  @override
  late final GeneratedColumn<String> valueJson = GeneratedColumn<String>(
      'value_json', aliasedName, false,
      type: DriftSqlType.string, requiredDuringInsert: true);
  static const VerificationMeta _updatedAtMeta =
      const VerificationMeta('updatedAt');
  @override
  late final GeneratedColumn<DateTime> updatedAt = GeneratedColumn<DateTime>(
      'updated_at', aliasedName, false,
      type: DriftSqlType.dateTime, requiredDuringInsert: true);
  @override
  List<GeneratedColumn> get $columns => [key, valueJson, updatedAt];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'cached_app_state';
  @override
  VerificationContext validateIntegrity(Insertable<CachedAppStateData> instance,
      {bool isInserting = false}) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('key')) {
      context.handle(
          _keyMeta, key.isAcceptableOrUnknown(data['key']!, _keyMeta));
    } else if (isInserting) {
      context.missing(_keyMeta);
    }
    if (data.containsKey('value_json')) {
      context.handle(_valueJsonMeta,
          valueJson.isAcceptableOrUnknown(data['value_json']!, _valueJsonMeta));
    } else if (isInserting) {
      context.missing(_valueJsonMeta);
    }
    if (data.containsKey('updated_at')) {
      context.handle(_updatedAtMeta,
          updatedAt.isAcceptableOrUnknown(data['updated_at']!, _updatedAtMeta));
    } else if (isInserting) {
      context.missing(_updatedAtMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {key};
  @override
  CachedAppStateData map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return CachedAppStateData(
      key: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}key'])!,
      valueJson: attachedDatabase.typeMapping
          .read(DriftSqlType.string, data['${effectivePrefix}value_json'])!,
      updatedAt: attachedDatabase.typeMapping
          .read(DriftSqlType.dateTime, data['${effectivePrefix}updated_at'])!,
    );
  }

  @override
  $CachedAppStateTable createAlias(String alias) {
    return $CachedAppStateTable(attachedDatabase, alias);
  }
}

class CachedAppStateData extends DataClass
    implements Insertable<CachedAppStateData> {
  final String key;
  final String valueJson;
  final DateTime updatedAt;
  const CachedAppStateData(
      {required this.key, required this.valueJson, required this.updatedAt});
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['key'] = Variable<String>(key);
    map['value_json'] = Variable<String>(valueJson);
    map['updated_at'] = Variable<DateTime>(updatedAt);
    return map;
  }

  CachedAppStateCompanion toCompanion(bool nullToAbsent) {
    return CachedAppStateCompanion(
      key: Value(key),
      valueJson: Value(valueJson),
      updatedAt: Value(updatedAt),
    );
  }

  factory CachedAppStateData.fromJson(Map<String, dynamic> json,
      {ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return CachedAppStateData(
      key: serializer.fromJson<String>(json['key']),
      valueJson: serializer.fromJson<String>(json['valueJson']),
      updatedAt: serializer.fromJson<DateTime>(json['updatedAt']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'key': serializer.toJson<String>(key),
      'valueJson': serializer.toJson<String>(valueJson),
      'updatedAt': serializer.toJson<DateTime>(updatedAt),
    };
  }

  CachedAppStateData copyWith(
          {String? key, String? valueJson, DateTime? updatedAt}) =>
      CachedAppStateData(
        key: key ?? this.key,
        valueJson: valueJson ?? this.valueJson,
        updatedAt: updatedAt ?? this.updatedAt,
      );
  CachedAppStateData copyWithCompanion(CachedAppStateCompanion data) {
    return CachedAppStateData(
      key: data.key.present ? data.key.value : this.key,
      valueJson: data.valueJson.present ? data.valueJson.value : this.valueJson,
      updatedAt: data.updatedAt.present ? data.updatedAt.value : this.updatedAt,
    );
  }

  @override
  String toString() {
    return (StringBuffer('CachedAppStateData(')
          ..write('key: $key, ')
          ..write('valueJson: $valueJson, ')
          ..write('updatedAt: $updatedAt')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(key, valueJson, updatedAt);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is CachedAppStateData &&
          other.key == this.key &&
          other.valueJson == this.valueJson &&
          other.updatedAt == this.updatedAt);
}

class CachedAppStateCompanion extends UpdateCompanion<CachedAppStateData> {
  final Value<String> key;
  final Value<String> valueJson;
  final Value<DateTime> updatedAt;
  final Value<int> rowid;
  const CachedAppStateCompanion({
    this.key = const Value.absent(),
    this.valueJson = const Value.absent(),
    this.updatedAt = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  CachedAppStateCompanion.insert({
    required String key,
    required String valueJson,
    required DateTime updatedAt,
    this.rowid = const Value.absent(),
  })  : key = Value(key),
        valueJson = Value(valueJson),
        updatedAt = Value(updatedAt);
  static Insertable<CachedAppStateData> custom({
    Expression<String>? key,
    Expression<String>? valueJson,
    Expression<DateTime>? updatedAt,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (key != null) 'key': key,
      if (valueJson != null) 'value_json': valueJson,
      if (updatedAt != null) 'updated_at': updatedAt,
      if (rowid != null) 'rowid': rowid,
    });
  }

  CachedAppStateCompanion copyWith(
      {Value<String>? key,
      Value<String>? valueJson,
      Value<DateTime>? updatedAt,
      Value<int>? rowid}) {
    return CachedAppStateCompanion(
      key: key ?? this.key,
      valueJson: valueJson ?? this.valueJson,
      updatedAt: updatedAt ?? this.updatedAt,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (key.present) {
      map['key'] = Variable<String>(key.value);
    }
    if (valueJson.present) {
      map['value_json'] = Variable<String>(valueJson.value);
    }
    if (updatedAt.present) {
      map['updated_at'] = Variable<DateTime>(updatedAt.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('CachedAppStateCompanion(')
          ..write('key: $key, ')
          ..write('valueJson: $valueJson, ')
          ..write('updatedAt: $updatedAt, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

abstract class _$LocalDatabase extends GeneratedDatabase {
  _$LocalDatabase(QueryExecutor e) : super(e);
  $LocalDatabaseManager get managers => $LocalDatabaseManager(this);
  late final $OutletsTable outlets = $OutletsTable(this);
  late final $SkusTable skus = $SkusTable(this);
  late final $LocalVisitsTable localVisits = $LocalVisitsTable(this);
  late final $LocalCollectionsTable localCollections =
      $LocalCollectionsTable(this);
  late final $SyncConflictsTable syncConflicts = $SyncConflictsTable(this);
  late final $CachedAppStateTable cachedAppState = $CachedAppStateTable(this);
  @override
  Iterable<TableInfo<Table, Object?>> get allTables =>
      allSchemaEntities.whereType<TableInfo<Table, Object?>>();
  @override
  List<DatabaseSchemaEntity> get allSchemaEntities => [
        outlets,
        skus,
        localVisits,
        localCollections,
        syncConflicts,
        cachedAppState
      ];
}

typedef $$OutletsTableCreateCompanionBuilder = OutletsCompanion Function({
  required String id,
  Value<String?> externalId,
  required String name,
  Value<String?> ownerContactName,
  Value<String?> phone,
  Value<String> outletType,
  Value<double?> latitude,
  Value<double?> longitude,
  required String territoryId,
  Value<String?> assignedRepId,
  Value<String> status,
  Value<String?> photoPath,
  Value<DateTime?> serverUpdatedAt,
  Value<bool> isLocalOnly,
  Value<bool> isDirty,
  Value<String> syncStatus,
  Value<String?> syncError,
  Value<int> rowid,
});
typedef $$OutletsTableUpdateCompanionBuilder = OutletsCompanion Function({
  Value<String> id,
  Value<String?> externalId,
  Value<String> name,
  Value<String?> ownerContactName,
  Value<String?> phone,
  Value<String> outletType,
  Value<double?> latitude,
  Value<double?> longitude,
  Value<String> territoryId,
  Value<String?> assignedRepId,
  Value<String> status,
  Value<String?> photoPath,
  Value<DateTime?> serverUpdatedAt,
  Value<bool> isLocalOnly,
  Value<bool> isDirty,
  Value<String> syncStatus,
  Value<String?> syncError,
  Value<int> rowid,
});

class $$OutletsTableFilterComposer
    extends Composer<_$LocalDatabase, $OutletsTable> {
  $$OutletsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
      column: $table.id, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get externalId => $composableBuilder(
      column: $table.externalId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get name => $composableBuilder(
      column: $table.name, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get ownerContactName => $composableBuilder(
      column: $table.ownerContactName,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get phone => $composableBuilder(
      column: $table.phone, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get outletType => $composableBuilder(
      column: $table.outletType, builder: (column) => ColumnFilters(column));

  ColumnFilters<double> get latitude => $composableBuilder(
      column: $table.latitude, builder: (column) => ColumnFilters(column));

  ColumnFilters<double> get longitude => $composableBuilder(
      column: $table.longitude, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get territoryId => $composableBuilder(
      column: $table.territoryId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get assignedRepId => $composableBuilder(
      column: $table.assignedRepId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get status => $composableBuilder(
      column: $table.status, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get photoPath => $composableBuilder(
      column: $table.photoPath, builder: (column) => ColumnFilters(column));

  ColumnFilters<DateTime> get serverUpdatedAt => $composableBuilder(
      column: $table.serverUpdatedAt,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<bool> get isLocalOnly => $composableBuilder(
      column: $table.isLocalOnly, builder: (column) => ColumnFilters(column));

  ColumnFilters<bool> get isDirty => $composableBuilder(
      column: $table.isDirty, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get syncError => $composableBuilder(
      column: $table.syncError, builder: (column) => ColumnFilters(column));
}

class $$OutletsTableOrderingComposer
    extends Composer<_$LocalDatabase, $OutletsTable> {
  $$OutletsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
      column: $table.id, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get externalId => $composableBuilder(
      column: $table.externalId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get name => $composableBuilder(
      column: $table.name, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get ownerContactName => $composableBuilder(
      column: $table.ownerContactName,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get phone => $composableBuilder(
      column: $table.phone, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get outletType => $composableBuilder(
      column: $table.outletType, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<double> get latitude => $composableBuilder(
      column: $table.latitude, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<double> get longitude => $composableBuilder(
      column: $table.longitude, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get territoryId => $composableBuilder(
      column: $table.territoryId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get assignedRepId => $composableBuilder(
      column: $table.assignedRepId,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get status => $composableBuilder(
      column: $table.status, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get photoPath => $composableBuilder(
      column: $table.photoPath, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<DateTime> get serverUpdatedAt => $composableBuilder(
      column: $table.serverUpdatedAt,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<bool> get isLocalOnly => $composableBuilder(
      column: $table.isLocalOnly, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<bool> get isDirty => $composableBuilder(
      column: $table.isDirty, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get syncError => $composableBuilder(
      column: $table.syncError, builder: (column) => ColumnOrderings(column));
}

class $$OutletsTableAnnotationComposer
    extends Composer<_$LocalDatabase, $OutletsTable> {
  $$OutletsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get externalId => $composableBuilder(
      column: $table.externalId, builder: (column) => column);

  GeneratedColumn<String> get name =>
      $composableBuilder(column: $table.name, builder: (column) => column);

  GeneratedColumn<String> get ownerContactName => $composableBuilder(
      column: $table.ownerContactName, builder: (column) => column);

  GeneratedColumn<String> get phone =>
      $composableBuilder(column: $table.phone, builder: (column) => column);

  GeneratedColumn<String> get outletType => $composableBuilder(
      column: $table.outletType, builder: (column) => column);

  GeneratedColumn<double> get latitude =>
      $composableBuilder(column: $table.latitude, builder: (column) => column);

  GeneratedColumn<double> get longitude =>
      $composableBuilder(column: $table.longitude, builder: (column) => column);

  GeneratedColumn<String> get territoryId => $composableBuilder(
      column: $table.territoryId, builder: (column) => column);

  GeneratedColumn<String> get assignedRepId => $composableBuilder(
      column: $table.assignedRepId, builder: (column) => column);

  GeneratedColumn<String> get status =>
      $composableBuilder(column: $table.status, builder: (column) => column);

  GeneratedColumn<String> get photoPath =>
      $composableBuilder(column: $table.photoPath, builder: (column) => column);

  GeneratedColumn<DateTime> get serverUpdatedAt => $composableBuilder(
      column: $table.serverUpdatedAt, builder: (column) => column);

  GeneratedColumn<bool> get isLocalOnly => $composableBuilder(
      column: $table.isLocalOnly, builder: (column) => column);

  GeneratedColumn<bool> get isDirty =>
      $composableBuilder(column: $table.isDirty, builder: (column) => column);

  GeneratedColumn<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => column);

  GeneratedColumn<String> get syncError =>
      $composableBuilder(column: $table.syncError, builder: (column) => column);
}

class $$OutletsTableTableManager extends RootTableManager<
    _$LocalDatabase,
    $OutletsTable,
    Outlet,
    $$OutletsTableFilterComposer,
    $$OutletsTableOrderingComposer,
    $$OutletsTableAnnotationComposer,
    $$OutletsTableCreateCompanionBuilder,
    $$OutletsTableUpdateCompanionBuilder,
    (Outlet, BaseReferences<_$LocalDatabase, $OutletsTable, Outlet>),
    Outlet,
    PrefetchHooks Function()> {
  $$OutletsTableTableManager(_$LocalDatabase db, $OutletsTable table)
      : super(TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$OutletsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$OutletsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$OutletsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback: ({
            Value<String> id = const Value.absent(),
            Value<String?> externalId = const Value.absent(),
            Value<String> name = const Value.absent(),
            Value<String?> ownerContactName = const Value.absent(),
            Value<String?> phone = const Value.absent(),
            Value<String> outletType = const Value.absent(),
            Value<double?> latitude = const Value.absent(),
            Value<double?> longitude = const Value.absent(),
            Value<String> territoryId = const Value.absent(),
            Value<String?> assignedRepId = const Value.absent(),
            Value<String> status = const Value.absent(),
            Value<String?> photoPath = const Value.absent(),
            Value<DateTime?> serverUpdatedAt = const Value.absent(),
            Value<bool> isLocalOnly = const Value.absent(),
            Value<bool> isDirty = const Value.absent(),
            Value<String> syncStatus = const Value.absent(),
            Value<String?> syncError = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              OutletsCompanion(
            id: id,
            externalId: externalId,
            name: name,
            ownerContactName: ownerContactName,
            phone: phone,
            outletType: outletType,
            latitude: latitude,
            longitude: longitude,
            territoryId: territoryId,
            assignedRepId: assignedRepId,
            status: status,
            photoPath: photoPath,
            serverUpdatedAt: serverUpdatedAt,
            isLocalOnly: isLocalOnly,
            isDirty: isDirty,
            syncStatus: syncStatus,
            syncError: syncError,
            rowid: rowid,
          ),
          createCompanionCallback: ({
            required String id,
            Value<String?> externalId = const Value.absent(),
            required String name,
            Value<String?> ownerContactName = const Value.absent(),
            Value<String?> phone = const Value.absent(),
            Value<String> outletType = const Value.absent(),
            Value<double?> latitude = const Value.absent(),
            Value<double?> longitude = const Value.absent(),
            required String territoryId,
            Value<String?> assignedRepId = const Value.absent(),
            Value<String> status = const Value.absent(),
            Value<String?> photoPath = const Value.absent(),
            Value<DateTime?> serverUpdatedAt = const Value.absent(),
            Value<bool> isLocalOnly = const Value.absent(),
            Value<bool> isDirty = const Value.absent(),
            Value<String> syncStatus = const Value.absent(),
            Value<String?> syncError = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              OutletsCompanion.insert(
            id: id,
            externalId: externalId,
            name: name,
            ownerContactName: ownerContactName,
            phone: phone,
            outletType: outletType,
            latitude: latitude,
            longitude: longitude,
            territoryId: territoryId,
            assignedRepId: assignedRepId,
            status: status,
            photoPath: photoPath,
            serverUpdatedAt: serverUpdatedAt,
            isLocalOnly: isLocalOnly,
            isDirty: isDirty,
            syncStatus: syncStatus,
            syncError: syncError,
            rowid: rowid,
          ),
          withReferenceMapper: (p0) => p0
              .map((e) => (
                    e.readTable<$OutletsTable, Outlet>(table),
                    BaseReferences<_$LocalDatabase, $OutletsTable, Outlet>(
                        db, table, e)
                  ))
              .toList(),
          prefetchHooksCallback: null,
        ));
}

typedef $$OutletsTableProcessedTableManager = ProcessedTableManager<
    _$LocalDatabase,
    $OutletsTable,
    Outlet,
    $$OutletsTableFilterComposer,
    $$OutletsTableOrderingComposer,
    $$OutletsTableAnnotationComposer,
    $$OutletsTableCreateCompanionBuilder,
    $$OutletsTableUpdateCompanionBuilder,
    (Outlet, BaseReferences<_$LocalDatabase, $OutletsTable, Outlet>),
    Outlet,
    PrefetchHooks Function()>;
typedef $$SkusTableCreateCompanionBuilder = SkusCompanion Function({
  required String id,
  required String name,
  Value<String?> code,
  Value<String?> category,
  Value<String> uom,
  required double unitPrice,
  Value<bool> active,
  Value<int> rowid,
});
typedef $$SkusTableUpdateCompanionBuilder = SkusCompanion Function({
  Value<String> id,
  Value<String> name,
  Value<String?> code,
  Value<String?> category,
  Value<String> uom,
  Value<double> unitPrice,
  Value<bool> active,
  Value<int> rowid,
});

class $$SkusTableFilterComposer extends Composer<_$LocalDatabase, $SkusTable> {
  $$SkusTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get id => $composableBuilder(
      column: $table.id, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get name => $composableBuilder(
      column: $table.name, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get code => $composableBuilder(
      column: $table.code, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get category => $composableBuilder(
      column: $table.category, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get uom => $composableBuilder(
      column: $table.uom, builder: (column) => ColumnFilters(column));

  ColumnFilters<double> get unitPrice => $composableBuilder(
      column: $table.unitPrice, builder: (column) => ColumnFilters(column));

  ColumnFilters<bool> get active => $composableBuilder(
      column: $table.active, builder: (column) => ColumnFilters(column));
}

class $$SkusTableOrderingComposer
    extends Composer<_$LocalDatabase, $SkusTable> {
  $$SkusTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get id => $composableBuilder(
      column: $table.id, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get name => $composableBuilder(
      column: $table.name, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get code => $composableBuilder(
      column: $table.code, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get category => $composableBuilder(
      column: $table.category, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get uom => $composableBuilder(
      column: $table.uom, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<double> get unitPrice => $composableBuilder(
      column: $table.unitPrice, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<bool> get active => $composableBuilder(
      column: $table.active, builder: (column) => ColumnOrderings(column));
}

class $$SkusTableAnnotationComposer
    extends Composer<_$LocalDatabase, $SkusTable> {
  $$SkusTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get name =>
      $composableBuilder(column: $table.name, builder: (column) => column);

  GeneratedColumn<String> get code =>
      $composableBuilder(column: $table.code, builder: (column) => column);

  GeneratedColumn<String> get category =>
      $composableBuilder(column: $table.category, builder: (column) => column);

  GeneratedColumn<String> get uom =>
      $composableBuilder(column: $table.uom, builder: (column) => column);

  GeneratedColumn<double> get unitPrice =>
      $composableBuilder(column: $table.unitPrice, builder: (column) => column);

  GeneratedColumn<bool> get active =>
      $composableBuilder(column: $table.active, builder: (column) => column);
}

class $$SkusTableTableManager extends RootTableManager<
    _$LocalDatabase,
    $SkusTable,
    Sku,
    $$SkusTableFilterComposer,
    $$SkusTableOrderingComposer,
    $$SkusTableAnnotationComposer,
    $$SkusTableCreateCompanionBuilder,
    $$SkusTableUpdateCompanionBuilder,
    (Sku, BaseReferences<_$LocalDatabase, $SkusTable, Sku>),
    Sku,
    PrefetchHooks Function()> {
  $$SkusTableTableManager(_$LocalDatabase db, $SkusTable table)
      : super(TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$SkusTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$SkusTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$SkusTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback: ({
            Value<String> id = const Value.absent(),
            Value<String> name = const Value.absent(),
            Value<String?> code = const Value.absent(),
            Value<String?> category = const Value.absent(),
            Value<String> uom = const Value.absent(),
            Value<double> unitPrice = const Value.absent(),
            Value<bool> active = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              SkusCompanion(
            id: id,
            name: name,
            code: code,
            category: category,
            uom: uom,
            unitPrice: unitPrice,
            active: active,
            rowid: rowid,
          ),
          createCompanionCallback: ({
            required String id,
            required String name,
            Value<String?> code = const Value.absent(),
            Value<String?> category = const Value.absent(),
            Value<String> uom = const Value.absent(),
            required double unitPrice,
            Value<bool> active = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              SkusCompanion.insert(
            id: id,
            name: name,
            code: code,
            category: category,
            uom: uom,
            unitPrice: unitPrice,
            active: active,
            rowid: rowid,
          ),
          withReferenceMapper: (p0) => p0
              .map((e) => (
                    e.readTable<$SkusTable, Sku>(table),
                    BaseReferences<_$LocalDatabase, $SkusTable, Sku>(
                        db, table, e)
                  ))
              .toList(),
          prefetchHooksCallback: null,
        ));
}

typedef $$SkusTableProcessedTableManager = ProcessedTableManager<
    _$LocalDatabase,
    $SkusTable,
    Sku,
    $$SkusTableFilterComposer,
    $$SkusTableOrderingComposer,
    $$SkusTableAnnotationComposer,
    $$SkusTableCreateCompanionBuilder,
    $$SkusTableUpdateCompanionBuilder,
    (Sku, BaseReferences<_$LocalDatabase, $SkusTable, Sku>),
    Sku,
    PrefetchHooks Function()>;
typedef $$LocalVisitsTableCreateCompanionBuilder = LocalVisitsCompanion
    Function({
  required String localId,
  Value<String?> serverId,
  required String outletId,
  required String outletName,
  required DateTime visitDatetime,
  Value<double?> gpsLat,
  Value<double?> gpsLng,
  Value<String?> generalComments,
  Value<int?> ourFacings,
  Value<int?> totalFacings,
  Value<String?> shelfPhotoPath,
  Value<String> competitorObsJson,
  Value<String> deliveriesJson,
  Value<String> syncStatus,
  Value<String?> syncError,
  Value<int> retryCount,
  Value<DateTime?> nextRetryAt,
  Value<int> rowid,
});
typedef $$LocalVisitsTableUpdateCompanionBuilder = LocalVisitsCompanion
    Function({
  Value<String> localId,
  Value<String?> serverId,
  Value<String> outletId,
  Value<String> outletName,
  Value<DateTime> visitDatetime,
  Value<double?> gpsLat,
  Value<double?> gpsLng,
  Value<String?> generalComments,
  Value<int?> ourFacings,
  Value<int?> totalFacings,
  Value<String?> shelfPhotoPath,
  Value<String> competitorObsJson,
  Value<String> deliveriesJson,
  Value<String> syncStatus,
  Value<String?> syncError,
  Value<int> retryCount,
  Value<DateTime?> nextRetryAt,
  Value<int> rowid,
});

class $$LocalVisitsTableFilterComposer
    extends Composer<_$LocalDatabase, $LocalVisitsTable> {
  $$LocalVisitsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get localId => $composableBuilder(
      column: $table.localId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get serverId => $composableBuilder(
      column: $table.serverId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get outletId => $composableBuilder(
      column: $table.outletId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get outletName => $composableBuilder(
      column: $table.outletName, builder: (column) => ColumnFilters(column));

  ColumnFilters<DateTime> get visitDatetime => $composableBuilder(
      column: $table.visitDatetime, builder: (column) => ColumnFilters(column));

  ColumnFilters<double> get gpsLat => $composableBuilder(
      column: $table.gpsLat, builder: (column) => ColumnFilters(column));

  ColumnFilters<double> get gpsLng => $composableBuilder(
      column: $table.gpsLng, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get generalComments => $composableBuilder(
      column: $table.generalComments,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<int> get ourFacings => $composableBuilder(
      column: $table.ourFacings, builder: (column) => ColumnFilters(column));

  ColumnFilters<int> get totalFacings => $composableBuilder(
      column: $table.totalFacings, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get shelfPhotoPath => $composableBuilder(
      column: $table.shelfPhotoPath,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get competitorObsJson => $composableBuilder(
      column: $table.competitorObsJson,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get deliveriesJson => $composableBuilder(
      column: $table.deliveriesJson,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get syncError => $composableBuilder(
      column: $table.syncError, builder: (column) => ColumnFilters(column));

  ColumnFilters<int> get retryCount => $composableBuilder(
      column: $table.retryCount, builder: (column) => ColumnFilters(column));

  ColumnFilters<DateTime> get nextRetryAt => $composableBuilder(
      column: $table.nextRetryAt, builder: (column) => ColumnFilters(column));
}

class $$LocalVisitsTableOrderingComposer
    extends Composer<_$LocalDatabase, $LocalVisitsTable> {
  $$LocalVisitsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get localId => $composableBuilder(
      column: $table.localId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get serverId => $composableBuilder(
      column: $table.serverId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get outletId => $composableBuilder(
      column: $table.outletId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get outletName => $composableBuilder(
      column: $table.outletName, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<DateTime> get visitDatetime => $composableBuilder(
      column: $table.visitDatetime,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<double> get gpsLat => $composableBuilder(
      column: $table.gpsLat, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<double> get gpsLng => $composableBuilder(
      column: $table.gpsLng, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get generalComments => $composableBuilder(
      column: $table.generalComments,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<int> get ourFacings => $composableBuilder(
      column: $table.ourFacings, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<int> get totalFacings => $composableBuilder(
      column: $table.totalFacings,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get shelfPhotoPath => $composableBuilder(
      column: $table.shelfPhotoPath,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get competitorObsJson => $composableBuilder(
      column: $table.competitorObsJson,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get deliveriesJson => $composableBuilder(
      column: $table.deliveriesJson,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get syncError => $composableBuilder(
      column: $table.syncError, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<int> get retryCount => $composableBuilder(
      column: $table.retryCount, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<DateTime> get nextRetryAt => $composableBuilder(
      column: $table.nextRetryAt, builder: (column) => ColumnOrderings(column));
}

class $$LocalVisitsTableAnnotationComposer
    extends Composer<_$LocalDatabase, $LocalVisitsTable> {
  $$LocalVisitsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get localId =>
      $composableBuilder(column: $table.localId, builder: (column) => column);

  GeneratedColumn<String> get serverId =>
      $composableBuilder(column: $table.serverId, builder: (column) => column);

  GeneratedColumn<String> get outletId =>
      $composableBuilder(column: $table.outletId, builder: (column) => column);

  GeneratedColumn<String> get outletName => $composableBuilder(
      column: $table.outletName, builder: (column) => column);

  GeneratedColumn<DateTime> get visitDatetime => $composableBuilder(
      column: $table.visitDatetime, builder: (column) => column);

  GeneratedColumn<double> get gpsLat =>
      $composableBuilder(column: $table.gpsLat, builder: (column) => column);

  GeneratedColumn<double> get gpsLng =>
      $composableBuilder(column: $table.gpsLng, builder: (column) => column);

  GeneratedColumn<String> get generalComments => $composableBuilder(
      column: $table.generalComments, builder: (column) => column);

  GeneratedColumn<int> get ourFacings => $composableBuilder(
      column: $table.ourFacings, builder: (column) => column);

  GeneratedColumn<int> get totalFacings => $composableBuilder(
      column: $table.totalFacings, builder: (column) => column);

  GeneratedColumn<String> get shelfPhotoPath => $composableBuilder(
      column: $table.shelfPhotoPath, builder: (column) => column);

  GeneratedColumn<String> get competitorObsJson => $composableBuilder(
      column: $table.competitorObsJson, builder: (column) => column);

  GeneratedColumn<String> get deliveriesJson => $composableBuilder(
      column: $table.deliveriesJson, builder: (column) => column);

  GeneratedColumn<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => column);

  GeneratedColumn<String> get syncError =>
      $composableBuilder(column: $table.syncError, builder: (column) => column);

  GeneratedColumn<int> get retryCount => $composableBuilder(
      column: $table.retryCount, builder: (column) => column);

  GeneratedColumn<DateTime> get nextRetryAt => $composableBuilder(
      column: $table.nextRetryAt, builder: (column) => column);
}

class $$LocalVisitsTableTableManager extends RootTableManager<
    _$LocalDatabase,
    $LocalVisitsTable,
    LocalVisit,
    $$LocalVisitsTableFilterComposer,
    $$LocalVisitsTableOrderingComposer,
    $$LocalVisitsTableAnnotationComposer,
    $$LocalVisitsTableCreateCompanionBuilder,
    $$LocalVisitsTableUpdateCompanionBuilder,
    (
      LocalVisit,
      BaseReferences<_$LocalDatabase, $LocalVisitsTable, LocalVisit>
    ),
    LocalVisit,
    PrefetchHooks Function()> {
  $$LocalVisitsTableTableManager(_$LocalDatabase db, $LocalVisitsTable table)
      : super(TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$LocalVisitsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$LocalVisitsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$LocalVisitsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback: ({
            Value<String> localId = const Value.absent(),
            Value<String?> serverId = const Value.absent(),
            Value<String> outletId = const Value.absent(),
            Value<String> outletName = const Value.absent(),
            Value<DateTime> visitDatetime = const Value.absent(),
            Value<double?> gpsLat = const Value.absent(),
            Value<double?> gpsLng = const Value.absent(),
            Value<String?> generalComments = const Value.absent(),
            Value<int?> ourFacings = const Value.absent(),
            Value<int?> totalFacings = const Value.absent(),
            Value<String?> shelfPhotoPath = const Value.absent(),
            Value<String> competitorObsJson = const Value.absent(),
            Value<String> deliveriesJson = const Value.absent(),
            Value<String> syncStatus = const Value.absent(),
            Value<String?> syncError = const Value.absent(),
            Value<int> retryCount = const Value.absent(),
            Value<DateTime?> nextRetryAt = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              LocalVisitsCompanion(
            localId: localId,
            serverId: serverId,
            outletId: outletId,
            outletName: outletName,
            visitDatetime: visitDatetime,
            gpsLat: gpsLat,
            gpsLng: gpsLng,
            generalComments: generalComments,
            ourFacings: ourFacings,
            totalFacings: totalFacings,
            shelfPhotoPath: shelfPhotoPath,
            competitorObsJson: competitorObsJson,
            deliveriesJson: deliveriesJson,
            syncStatus: syncStatus,
            syncError: syncError,
            retryCount: retryCount,
            nextRetryAt: nextRetryAt,
            rowid: rowid,
          ),
          createCompanionCallback: ({
            required String localId,
            Value<String?> serverId = const Value.absent(),
            required String outletId,
            required String outletName,
            required DateTime visitDatetime,
            Value<double?> gpsLat = const Value.absent(),
            Value<double?> gpsLng = const Value.absent(),
            Value<String?> generalComments = const Value.absent(),
            Value<int?> ourFacings = const Value.absent(),
            Value<int?> totalFacings = const Value.absent(),
            Value<String?> shelfPhotoPath = const Value.absent(),
            Value<String> competitorObsJson = const Value.absent(),
            Value<String> deliveriesJson = const Value.absent(),
            Value<String> syncStatus = const Value.absent(),
            Value<String?> syncError = const Value.absent(),
            Value<int> retryCount = const Value.absent(),
            Value<DateTime?> nextRetryAt = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              LocalVisitsCompanion.insert(
            localId: localId,
            serverId: serverId,
            outletId: outletId,
            outletName: outletName,
            visitDatetime: visitDatetime,
            gpsLat: gpsLat,
            gpsLng: gpsLng,
            generalComments: generalComments,
            ourFacings: ourFacings,
            totalFacings: totalFacings,
            shelfPhotoPath: shelfPhotoPath,
            competitorObsJson: competitorObsJson,
            deliveriesJson: deliveriesJson,
            syncStatus: syncStatus,
            syncError: syncError,
            retryCount: retryCount,
            nextRetryAt: nextRetryAt,
            rowid: rowid,
          ),
          withReferenceMapper: (p0) => p0
              .map((e) => (
                    e.readTable<$LocalVisitsTable, LocalVisit>(table),
                    BaseReferences<_$LocalDatabase, $LocalVisitsTable,
                        LocalVisit>(db, table, e)
                  ))
              .toList(),
          prefetchHooksCallback: null,
        ));
}

typedef $$LocalVisitsTableProcessedTableManager = ProcessedTableManager<
    _$LocalDatabase,
    $LocalVisitsTable,
    LocalVisit,
    $$LocalVisitsTableFilterComposer,
    $$LocalVisitsTableOrderingComposer,
    $$LocalVisitsTableAnnotationComposer,
    $$LocalVisitsTableCreateCompanionBuilder,
    $$LocalVisitsTableUpdateCompanionBuilder,
    (
      LocalVisit,
      BaseReferences<_$LocalDatabase, $LocalVisitsTable, LocalVisit>
    ),
    LocalVisit,
    PrefetchHooks Function()>;
typedef $$LocalCollectionsTableCreateCompanionBuilder
    = LocalCollectionsCompanion Function({
  required String localId,
  Value<String?> serverId,
  Value<String?> outletId,
  Value<String?> outletName,
  required double amount,
  Value<String> currency,
  required String paymentMethod,
  required DateTime collectionDatetime,
  Value<String?> referenceNumber,
  Value<String?> notes,
  Value<String> syncStatus,
  Value<String?> syncError,
  Value<int> retryCount,
  Value<DateTime?> nextRetryAt,
  Value<int> rowid,
});
typedef $$LocalCollectionsTableUpdateCompanionBuilder
    = LocalCollectionsCompanion Function({
  Value<String> localId,
  Value<String?> serverId,
  Value<String?> outletId,
  Value<String?> outletName,
  Value<double> amount,
  Value<String> currency,
  Value<String> paymentMethod,
  Value<DateTime> collectionDatetime,
  Value<String?> referenceNumber,
  Value<String?> notes,
  Value<String> syncStatus,
  Value<String?> syncError,
  Value<int> retryCount,
  Value<DateTime?> nextRetryAt,
  Value<int> rowid,
});

class $$LocalCollectionsTableFilterComposer
    extends Composer<_$LocalDatabase, $LocalCollectionsTable> {
  $$LocalCollectionsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get localId => $composableBuilder(
      column: $table.localId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get serverId => $composableBuilder(
      column: $table.serverId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get outletId => $composableBuilder(
      column: $table.outletId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get outletName => $composableBuilder(
      column: $table.outletName, builder: (column) => ColumnFilters(column));

  ColumnFilters<double> get amount => $composableBuilder(
      column: $table.amount, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get currency => $composableBuilder(
      column: $table.currency, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get paymentMethod => $composableBuilder(
      column: $table.paymentMethod, builder: (column) => ColumnFilters(column));

  ColumnFilters<DateTime> get collectionDatetime => $composableBuilder(
      column: $table.collectionDatetime,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get referenceNumber => $composableBuilder(
      column: $table.referenceNumber,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get notes => $composableBuilder(
      column: $table.notes, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get syncError => $composableBuilder(
      column: $table.syncError, builder: (column) => ColumnFilters(column));

  ColumnFilters<int> get retryCount => $composableBuilder(
      column: $table.retryCount, builder: (column) => ColumnFilters(column));

  ColumnFilters<DateTime> get nextRetryAt => $composableBuilder(
      column: $table.nextRetryAt, builder: (column) => ColumnFilters(column));
}

class $$LocalCollectionsTableOrderingComposer
    extends Composer<_$LocalDatabase, $LocalCollectionsTable> {
  $$LocalCollectionsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get localId => $composableBuilder(
      column: $table.localId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get serverId => $composableBuilder(
      column: $table.serverId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get outletId => $composableBuilder(
      column: $table.outletId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get outletName => $composableBuilder(
      column: $table.outletName, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<double> get amount => $composableBuilder(
      column: $table.amount, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get currency => $composableBuilder(
      column: $table.currency, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get paymentMethod => $composableBuilder(
      column: $table.paymentMethod,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<DateTime> get collectionDatetime => $composableBuilder(
      column: $table.collectionDatetime,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get referenceNumber => $composableBuilder(
      column: $table.referenceNumber,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get notes => $composableBuilder(
      column: $table.notes, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get syncError => $composableBuilder(
      column: $table.syncError, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<int> get retryCount => $composableBuilder(
      column: $table.retryCount, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<DateTime> get nextRetryAt => $composableBuilder(
      column: $table.nextRetryAt, builder: (column) => ColumnOrderings(column));
}

class $$LocalCollectionsTableAnnotationComposer
    extends Composer<_$LocalDatabase, $LocalCollectionsTable> {
  $$LocalCollectionsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get localId =>
      $composableBuilder(column: $table.localId, builder: (column) => column);

  GeneratedColumn<String> get serverId =>
      $composableBuilder(column: $table.serverId, builder: (column) => column);

  GeneratedColumn<String> get outletId =>
      $composableBuilder(column: $table.outletId, builder: (column) => column);

  GeneratedColumn<String> get outletName => $composableBuilder(
      column: $table.outletName, builder: (column) => column);

  GeneratedColumn<double> get amount =>
      $composableBuilder(column: $table.amount, builder: (column) => column);

  GeneratedColumn<String> get currency =>
      $composableBuilder(column: $table.currency, builder: (column) => column);

  GeneratedColumn<String> get paymentMethod => $composableBuilder(
      column: $table.paymentMethod, builder: (column) => column);

  GeneratedColumn<DateTime> get collectionDatetime => $composableBuilder(
      column: $table.collectionDatetime, builder: (column) => column);

  GeneratedColumn<String> get referenceNumber => $composableBuilder(
      column: $table.referenceNumber, builder: (column) => column);

  GeneratedColumn<String> get notes =>
      $composableBuilder(column: $table.notes, builder: (column) => column);

  GeneratedColumn<String> get syncStatus => $composableBuilder(
      column: $table.syncStatus, builder: (column) => column);

  GeneratedColumn<String> get syncError =>
      $composableBuilder(column: $table.syncError, builder: (column) => column);

  GeneratedColumn<int> get retryCount => $composableBuilder(
      column: $table.retryCount, builder: (column) => column);

  GeneratedColumn<DateTime> get nextRetryAt => $composableBuilder(
      column: $table.nextRetryAt, builder: (column) => column);
}

class $$LocalCollectionsTableTableManager extends RootTableManager<
    _$LocalDatabase,
    $LocalCollectionsTable,
    LocalCollection,
    $$LocalCollectionsTableFilterComposer,
    $$LocalCollectionsTableOrderingComposer,
    $$LocalCollectionsTableAnnotationComposer,
    $$LocalCollectionsTableCreateCompanionBuilder,
    $$LocalCollectionsTableUpdateCompanionBuilder,
    (
      LocalCollection,
      BaseReferences<_$LocalDatabase, $LocalCollectionsTable, LocalCollection>
    ),
    LocalCollection,
    PrefetchHooks Function()> {
  $$LocalCollectionsTableTableManager(
      _$LocalDatabase db, $LocalCollectionsTable table)
      : super(TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$LocalCollectionsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$LocalCollectionsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$LocalCollectionsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback: ({
            Value<String> localId = const Value.absent(),
            Value<String?> serverId = const Value.absent(),
            Value<String?> outletId = const Value.absent(),
            Value<String?> outletName = const Value.absent(),
            Value<double> amount = const Value.absent(),
            Value<String> currency = const Value.absent(),
            Value<String> paymentMethod = const Value.absent(),
            Value<DateTime> collectionDatetime = const Value.absent(),
            Value<String?> referenceNumber = const Value.absent(),
            Value<String?> notes = const Value.absent(),
            Value<String> syncStatus = const Value.absent(),
            Value<String?> syncError = const Value.absent(),
            Value<int> retryCount = const Value.absent(),
            Value<DateTime?> nextRetryAt = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              LocalCollectionsCompanion(
            localId: localId,
            serverId: serverId,
            outletId: outletId,
            outletName: outletName,
            amount: amount,
            currency: currency,
            paymentMethod: paymentMethod,
            collectionDatetime: collectionDatetime,
            referenceNumber: referenceNumber,
            notes: notes,
            syncStatus: syncStatus,
            syncError: syncError,
            retryCount: retryCount,
            nextRetryAt: nextRetryAt,
            rowid: rowid,
          ),
          createCompanionCallback: ({
            required String localId,
            Value<String?> serverId = const Value.absent(),
            Value<String?> outletId = const Value.absent(),
            Value<String?> outletName = const Value.absent(),
            required double amount,
            Value<String> currency = const Value.absent(),
            required String paymentMethod,
            required DateTime collectionDatetime,
            Value<String?> referenceNumber = const Value.absent(),
            Value<String?> notes = const Value.absent(),
            Value<String> syncStatus = const Value.absent(),
            Value<String?> syncError = const Value.absent(),
            Value<int> retryCount = const Value.absent(),
            Value<DateTime?> nextRetryAt = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              LocalCollectionsCompanion.insert(
            localId: localId,
            serverId: serverId,
            outletId: outletId,
            outletName: outletName,
            amount: amount,
            currency: currency,
            paymentMethod: paymentMethod,
            collectionDatetime: collectionDatetime,
            referenceNumber: referenceNumber,
            notes: notes,
            syncStatus: syncStatus,
            syncError: syncError,
            retryCount: retryCount,
            nextRetryAt: nextRetryAt,
            rowid: rowid,
          ),
          withReferenceMapper: (p0) => p0
              .map((e) => (
                    e.readTable<$LocalCollectionsTable, LocalCollection>(table),
                    BaseReferences<_$LocalDatabase, $LocalCollectionsTable,
                        LocalCollection>(db, table, e)
                  ))
              .toList(),
          prefetchHooksCallback: null,
        ));
}

typedef $$LocalCollectionsTableProcessedTableManager = ProcessedTableManager<
    _$LocalDatabase,
    $LocalCollectionsTable,
    LocalCollection,
    $$LocalCollectionsTableFilterComposer,
    $$LocalCollectionsTableOrderingComposer,
    $$LocalCollectionsTableAnnotationComposer,
    $$LocalCollectionsTableCreateCompanionBuilder,
    $$LocalCollectionsTableUpdateCompanionBuilder,
    (
      LocalCollection,
      BaseReferences<_$LocalDatabase, $LocalCollectionsTable, LocalCollection>
    ),
    LocalCollection,
    PrefetchHooks Function()>;
typedef $$SyncConflictsTableCreateCompanionBuilder = SyncConflictsCompanion
    Function({
  Value<int> id,
  required String entityType,
  required String entityId,
  required String targetName,
  required String message,
  required String localSnapshotJson,
  required String serverSnapshotJson,
  Value<DateTime> createdAt,
  Value<bool> resolved,
});
typedef $$SyncConflictsTableUpdateCompanionBuilder = SyncConflictsCompanion
    Function({
  Value<int> id,
  Value<String> entityType,
  Value<String> entityId,
  Value<String> targetName,
  Value<String> message,
  Value<String> localSnapshotJson,
  Value<String> serverSnapshotJson,
  Value<DateTime> createdAt,
  Value<bool> resolved,
});

class $$SyncConflictsTableFilterComposer
    extends Composer<_$LocalDatabase, $SyncConflictsTable> {
  $$SyncConflictsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<int> get id => $composableBuilder(
      column: $table.id, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get entityType => $composableBuilder(
      column: $table.entityType, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get entityId => $composableBuilder(
      column: $table.entityId, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get targetName => $composableBuilder(
      column: $table.targetName, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get message => $composableBuilder(
      column: $table.message, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get localSnapshotJson => $composableBuilder(
      column: $table.localSnapshotJson,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get serverSnapshotJson => $composableBuilder(
      column: $table.serverSnapshotJson,
      builder: (column) => ColumnFilters(column));

  ColumnFilters<DateTime> get createdAt => $composableBuilder(
      column: $table.createdAt, builder: (column) => ColumnFilters(column));

  ColumnFilters<bool> get resolved => $composableBuilder(
      column: $table.resolved, builder: (column) => ColumnFilters(column));
}

class $$SyncConflictsTableOrderingComposer
    extends Composer<_$LocalDatabase, $SyncConflictsTable> {
  $$SyncConflictsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<int> get id => $composableBuilder(
      column: $table.id, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get entityType => $composableBuilder(
      column: $table.entityType, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get entityId => $composableBuilder(
      column: $table.entityId, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get targetName => $composableBuilder(
      column: $table.targetName, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get message => $composableBuilder(
      column: $table.message, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get localSnapshotJson => $composableBuilder(
      column: $table.localSnapshotJson,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get serverSnapshotJson => $composableBuilder(
      column: $table.serverSnapshotJson,
      builder: (column) => ColumnOrderings(column));

  ColumnOrderings<DateTime> get createdAt => $composableBuilder(
      column: $table.createdAt, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<bool> get resolved => $composableBuilder(
      column: $table.resolved, builder: (column) => ColumnOrderings(column));
}

class $$SyncConflictsTableAnnotationComposer
    extends Composer<_$LocalDatabase, $SyncConflictsTable> {
  $$SyncConflictsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<int> get id =>
      $composableBuilder(column: $table.id, builder: (column) => column);

  GeneratedColumn<String> get entityType => $composableBuilder(
      column: $table.entityType, builder: (column) => column);

  GeneratedColumn<String> get entityId =>
      $composableBuilder(column: $table.entityId, builder: (column) => column);

  GeneratedColumn<String> get targetName => $composableBuilder(
      column: $table.targetName, builder: (column) => column);

  GeneratedColumn<String> get message =>
      $composableBuilder(column: $table.message, builder: (column) => column);

  GeneratedColumn<String> get localSnapshotJson => $composableBuilder(
      column: $table.localSnapshotJson, builder: (column) => column);

  GeneratedColumn<String> get serverSnapshotJson => $composableBuilder(
      column: $table.serverSnapshotJson, builder: (column) => column);

  GeneratedColumn<DateTime> get createdAt =>
      $composableBuilder(column: $table.createdAt, builder: (column) => column);

  GeneratedColumn<bool> get resolved =>
      $composableBuilder(column: $table.resolved, builder: (column) => column);
}

class $$SyncConflictsTableTableManager extends RootTableManager<
    _$LocalDatabase,
    $SyncConflictsTable,
    SyncConflict,
    $$SyncConflictsTableFilterComposer,
    $$SyncConflictsTableOrderingComposer,
    $$SyncConflictsTableAnnotationComposer,
    $$SyncConflictsTableCreateCompanionBuilder,
    $$SyncConflictsTableUpdateCompanionBuilder,
    (
      SyncConflict,
      BaseReferences<_$LocalDatabase, $SyncConflictsTable, SyncConflict>
    ),
    SyncConflict,
    PrefetchHooks Function()> {
  $$SyncConflictsTableTableManager(
      _$LocalDatabase db, $SyncConflictsTable table)
      : super(TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$SyncConflictsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$SyncConflictsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$SyncConflictsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback: ({
            Value<int> id = const Value.absent(),
            Value<String> entityType = const Value.absent(),
            Value<String> entityId = const Value.absent(),
            Value<String> targetName = const Value.absent(),
            Value<String> message = const Value.absent(),
            Value<String> localSnapshotJson = const Value.absent(),
            Value<String> serverSnapshotJson = const Value.absent(),
            Value<DateTime> createdAt = const Value.absent(),
            Value<bool> resolved = const Value.absent(),
          }) =>
              SyncConflictsCompanion(
            id: id,
            entityType: entityType,
            entityId: entityId,
            targetName: targetName,
            message: message,
            localSnapshotJson: localSnapshotJson,
            serverSnapshotJson: serverSnapshotJson,
            createdAt: createdAt,
            resolved: resolved,
          ),
          createCompanionCallback: ({
            Value<int> id = const Value.absent(),
            required String entityType,
            required String entityId,
            required String targetName,
            required String message,
            required String localSnapshotJson,
            required String serverSnapshotJson,
            Value<DateTime> createdAt = const Value.absent(),
            Value<bool> resolved = const Value.absent(),
          }) =>
              SyncConflictsCompanion.insert(
            id: id,
            entityType: entityType,
            entityId: entityId,
            targetName: targetName,
            message: message,
            localSnapshotJson: localSnapshotJson,
            serverSnapshotJson: serverSnapshotJson,
            createdAt: createdAt,
            resolved: resolved,
          ),
          withReferenceMapper: (p0) => p0
              .map((e) => (
                    e.readTable<$SyncConflictsTable, SyncConflict>(table),
                    BaseReferences<_$LocalDatabase, $SyncConflictsTable,
                        SyncConflict>(db, table, e)
                  ))
              .toList(),
          prefetchHooksCallback: null,
        ));
}

typedef $$SyncConflictsTableProcessedTableManager = ProcessedTableManager<
    _$LocalDatabase,
    $SyncConflictsTable,
    SyncConflict,
    $$SyncConflictsTableFilterComposer,
    $$SyncConflictsTableOrderingComposer,
    $$SyncConflictsTableAnnotationComposer,
    $$SyncConflictsTableCreateCompanionBuilder,
    $$SyncConflictsTableUpdateCompanionBuilder,
    (
      SyncConflict,
      BaseReferences<_$LocalDatabase, $SyncConflictsTable, SyncConflict>
    ),
    SyncConflict,
    PrefetchHooks Function()>;
typedef $$CachedAppStateTableCreateCompanionBuilder = CachedAppStateCompanion
    Function({
  required String key,
  required String valueJson,
  required DateTime updatedAt,
  Value<int> rowid,
});
typedef $$CachedAppStateTableUpdateCompanionBuilder = CachedAppStateCompanion
    Function({
  Value<String> key,
  Value<String> valueJson,
  Value<DateTime> updatedAt,
  Value<int> rowid,
});

class $$CachedAppStateTableFilterComposer
    extends Composer<_$LocalDatabase, $CachedAppStateTable> {
  $$CachedAppStateTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get key => $composableBuilder(
      column: $table.key, builder: (column) => ColumnFilters(column));

  ColumnFilters<String> get valueJson => $composableBuilder(
      column: $table.valueJson, builder: (column) => ColumnFilters(column));

  ColumnFilters<DateTime> get updatedAt => $composableBuilder(
      column: $table.updatedAt, builder: (column) => ColumnFilters(column));
}

class $$CachedAppStateTableOrderingComposer
    extends Composer<_$LocalDatabase, $CachedAppStateTable> {
  $$CachedAppStateTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get key => $composableBuilder(
      column: $table.key, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<String> get valueJson => $composableBuilder(
      column: $table.valueJson, builder: (column) => ColumnOrderings(column));

  ColumnOrderings<DateTime> get updatedAt => $composableBuilder(
      column: $table.updatedAt, builder: (column) => ColumnOrderings(column));
}

class $$CachedAppStateTableAnnotationComposer
    extends Composer<_$LocalDatabase, $CachedAppStateTable> {
  $$CachedAppStateTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get key =>
      $composableBuilder(column: $table.key, builder: (column) => column);

  GeneratedColumn<String> get valueJson =>
      $composableBuilder(column: $table.valueJson, builder: (column) => column);

  GeneratedColumn<DateTime> get updatedAt =>
      $composableBuilder(column: $table.updatedAt, builder: (column) => column);
}

class $$CachedAppStateTableTableManager extends RootTableManager<
    _$LocalDatabase,
    $CachedAppStateTable,
    CachedAppStateData,
    $$CachedAppStateTableFilterComposer,
    $$CachedAppStateTableOrderingComposer,
    $$CachedAppStateTableAnnotationComposer,
    $$CachedAppStateTableCreateCompanionBuilder,
    $$CachedAppStateTableUpdateCompanionBuilder,
    (
      CachedAppStateData,
      BaseReferences<_$LocalDatabase, $CachedAppStateTable, CachedAppStateData>
    ),
    CachedAppStateData,
    PrefetchHooks Function()> {
  $$CachedAppStateTableTableManager(
      _$LocalDatabase db, $CachedAppStateTable table)
      : super(TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$CachedAppStateTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$CachedAppStateTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$CachedAppStateTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback: ({
            Value<String> key = const Value.absent(),
            Value<String> valueJson = const Value.absent(),
            Value<DateTime> updatedAt = const Value.absent(),
            Value<int> rowid = const Value.absent(),
          }) =>
              CachedAppStateCompanion(
            key: key,
            valueJson: valueJson,
            updatedAt: updatedAt,
            rowid: rowid,
          ),
          createCompanionCallback: ({
            required String key,
            required String valueJson,
            required DateTime updatedAt,
            Value<int> rowid = const Value.absent(),
          }) =>
              CachedAppStateCompanion.insert(
            key: key,
            valueJson: valueJson,
            updatedAt: updatedAt,
            rowid: rowid,
          ),
          withReferenceMapper: (p0) => p0
              .map((e) => (
                    e.readTable<$CachedAppStateTable, CachedAppStateData>(
                        table),
                    BaseReferences<_$LocalDatabase, $CachedAppStateTable,
                        CachedAppStateData>(db, table, e)
                  ))
              .toList(),
          prefetchHooksCallback: null,
        ));
}

typedef $$CachedAppStateTableProcessedTableManager = ProcessedTableManager<
    _$LocalDatabase,
    $CachedAppStateTable,
    CachedAppStateData,
    $$CachedAppStateTableFilterComposer,
    $$CachedAppStateTableOrderingComposer,
    $$CachedAppStateTableAnnotationComposer,
    $$CachedAppStateTableCreateCompanionBuilder,
    $$CachedAppStateTableUpdateCompanionBuilder,
    (
      CachedAppStateData,
      BaseReferences<_$LocalDatabase, $CachedAppStateTable, CachedAppStateData>
    ),
    CachedAppStateData,
    PrefetchHooks Function()>;

class $LocalDatabaseManager {
  final _$LocalDatabase _db;
  $LocalDatabaseManager(this._db);
  $$OutletsTableTableManager get outlets =>
      $$OutletsTableTableManager(_db, _db.outlets);
  $$SkusTableTableManager get skus => $$SkusTableTableManager(_db, _db.skus);
  $$LocalVisitsTableTableManager get localVisits =>
      $$LocalVisitsTableTableManager(_db, _db.localVisits);
  $$LocalCollectionsTableTableManager get localCollections =>
      $$LocalCollectionsTableTableManager(_db, _db.localCollections);
  $$SyncConflictsTableTableManager get syncConflicts =>
      $$SyncConflictsTableTableManager(_db, _db.syncConflicts);
  $$CachedAppStateTableTableManager get cachedAppState =>
      $$CachedAppStateTableTableManager(_db, _db.cachedAppState);
}
