class UserProfile {
  final String id;
  final String name;
  final String phone;
  final String? email;
  final String role;
  final String? regionId;
  final String? regionName;
  final String? territoryId;
  final String? territoryName;

  const UserProfile({
    required this.id,
    required this.name,
    required this.phone,
    this.email,
    required this.role,
    this.regionId,
    this.regionName,
    this.territoryId,
    this.territoryName,
  });

  factory UserProfile.fromJson(Map<String, dynamic> json) {
    final regionObj = json['region'];
    final territoryObj = json['territory'];
    return UserProfile(
      id: json['id'] as String,
      name: json['name'] as String,
      phone: json['phone'] as String,
      email: json['email'] as String?,
      role: json['role'] as String,
      regionId: json['regionId'] as String?,
      regionName:
          regionObj is Map<String, dynamic> ? regionObj['name'] as String? : null,
      territoryId: json['territoryId'] as String?,
      territoryName: territoryObj is Map<String, dynamic>
          ? territoryObj['name'] as String?
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'phone': phone,
        'email': email,
        'role': role,
        'regionId': regionId,
        'region': regionName != null ? {'id': regionId, 'name': regionName} : null,
        'territoryId': territoryId,
        'territory':
            territoryName != null ? {'id': territoryId, 'name': territoryName} : null,
      };
}

class TerritoryOption {
  final String id;
  final String name;
  final String regionId;
  final String regionName;

  const TerritoryOption({
    required this.id,
    required this.name,
    required this.regionId,
    required this.regionName,
  });

  factory TerritoryOption.fromJson(Map<String, dynamic> json) {
    return TerritoryOption(
      id: json['id'] as String,
      name: json['name'] as String,
      regionId: json['regionId'] as String,
      regionName: (json['regionName'] as String?) ?? '',
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'regionId': regionId,
        'regionName': regionName,
      };
}

class CompetitorObsDraft {
  final String competitorBrand;
  final String? competitorSku;
  final int shelfFacings;
  final double? priceObserved;
  final String? promoNotes;

  const CompetitorObsDraft({
    required this.competitorBrand,
    this.competitorSku,
    this.shelfFacings = 0,
    this.priceObserved,
    this.promoNotes,
  });

  factory CompetitorObsDraft.fromJson(Map<String, dynamic> json) {
    return CompetitorObsDraft(
      competitorBrand: json['competitorBrand'] as String,
      competitorSku: json['competitorSku'] as String?,
      shelfFacings: (json['shelfFacings'] as num?)?.toInt() ?? 0,
      priceObserved: (json['priceObserved'] as num?)?.toDouble(),
      promoNotes: json['promoNotes'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'competitorBrand': competitorBrand,
        if (competitorSku != null && competitorSku!.isNotEmpty)
          'competitorSku': competitorSku,
        'shelfFacings': shelfFacings,
        if (priceObserved != null) 'priceObserved': priceObserved,
        if (promoNotes != null && promoNotes!.isNotEmpty)
          'promoNotes': promoNotes,
      };
}

class DeliveryDraft {
  final String skuId;
  final String skuName;
  final double boxesDelivered;
  final double unitPrice;
  final String? orderReference;

  const DeliveryDraft({
    required this.skuId,
    required this.skuName,
    required this.boxesDelivered,
    required this.unitPrice,
    this.orderReference,
  });

  double get estimatedTotal => boxesDelivered * unitPrice;

  factory DeliveryDraft.fromJson(Map<String, dynamic> json) {
    return DeliveryDraft(
      skuId: json['skuId'] as String,
      skuName: (json['skuName'] as String?) ?? '',
      boxesDelivered: (json['boxesDelivered'] as num).toDouble(),
      unitPrice: (json['unitPrice'] as num?)?.toDouble() ?? 0,
      orderReference: json['orderReference'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'skuId': skuId,
        'skuName': skuName,
        'boxesDelivered': boxesDelivered,
        'unitPrice': unitPrice,
        if (orderReference != null && orderReference!.isNotEmpty)
          'orderReference': orderReference,
      };

  Map<String, dynamic> toApiJson() => {
        'skuId': skuId,
        'boxesDelivered': boxesDelivered,
        if (orderReference != null && orderReference!.isNotEmpty)
          'orderReference': orderReference,
      };
}

class PeriodSalesKpi {
  final double salesTarget;
  final double salesActual;
  final double? achievementPct;
  final double salesBilled;
  final double collectionsReceived;
  final double? collectionRate;
  final String actionTier;

  const PeriodSalesKpi({
    required this.salesTarget,
    required this.salesActual,
    this.achievementPct,
    this.salesBilled = 0,
    this.collectionsReceived = 0,
    this.collectionRate,
    this.actionTier = 'no_target',
  });

  factory PeriodSalesKpi.fromJson(Map<String, dynamic> json) {
    return PeriodSalesKpi(
      salesTarget: (json['salesTarget'] as num?)?.toDouble() ?? 0,
      salesActual: (json['salesActual'] as num?)?.toDouble() ?? 0,
      achievementPct: (json['achievementPct'] as num?)?.toDouble(),
      salesBilled: (json['salesBilled'] as num?)?.toDouble() ?? 0,
      collectionsReceived:
          (json['collectionsReceived'] as num?)?.toDouble() ?? 0,
      collectionRate: (json['collectionRate'] as num?)?.toDouble(),
      actionTier: (json['actionTier'] as String?) ?? 'no_target',
    );
  }

  Map<String, dynamic> toJson() => {
        'salesTarget': salesTarget,
        'salesActual': salesActual,
        'achievementPct': achievementPct,
        'salesBilled': salesBilled,
        'collectionsReceived': collectionsReceived,
        'collectionRate': collectionRate,
        'actionTier': actionTier,
      };
}

class RepPerformanceSnapshot {
  final int year;
  final int month;
  final String quarter;
  final PeriodSalesKpi mtd;
  final PeriodSalesKpi qtd;
  final PeriodSalesKpi ytd;
  final int? peerRank;
  final int totalReps;
  final DateTime syncedAt;

  const RepPerformanceSnapshot({
    required this.year,
    required this.month,
    required this.quarter,
    required this.mtd,
    required this.qtd,
    required this.ytd,
    this.peerRank,
    required this.totalReps,
    required this.syncedAt,
  });

  factory RepPerformanceSnapshot.fromBootstrapJson(Map<String, dynamic> json) {
    final latest = json['latestPeriod'] as Map<String, dynamic>;
    final perf = json['performance'] as Map<String, dynamic>;
    return RepPerformanceSnapshot(
      year: (latest['year'] as num).toInt(),
      month: (latest['month'] as num).toInt(),
      quarter: (latest['quarter'] as String?) ?? 'Q1',
      mtd: PeriodSalesKpi.fromJson(perf['mtd'] as Map<String, dynamic>),
      qtd: PeriodSalesKpi.fromJson(perf['qtd'] as Map<String, dynamic>),
      ytd: PeriodSalesKpi.fromJson(perf['ytd'] as Map<String, dynamic>),
      peerRank: (perf['peerRank'] as num?)?.toInt(),
      totalReps: (perf['totalReps'] as num?)?.toInt() ?? 0,
      syncedAt: DateTime.tryParse((json['serverTime'] as String?) ?? '') ??
          DateTime.now().toUtc(),
    );
  }

  factory RepPerformanceSnapshot.fromJson(Map<String, dynamic> json) {
    return RepPerformanceSnapshot(
      year: (json['year'] as num).toInt(),
      month: (json['month'] as num).toInt(),
      quarter: json['quarter'] as String,
      mtd: PeriodSalesKpi.fromJson(json['mtd'] as Map<String, dynamic>),
      qtd: PeriodSalesKpi.fromJson(json['qtd'] as Map<String, dynamic>),
      ytd: PeriodSalesKpi.fromJson(json['ytd'] as Map<String, dynamic>),
      peerRank: (json['peerRank'] as num?)?.toInt(),
      totalReps: (json['totalReps'] as num?)?.toInt() ?? 0,
      syncedAt: DateTime.tryParse((json['syncedAt'] as String?) ?? '') ??
          DateTime.now().toUtc(),
    );
  }

  Map<String, dynamic> toJson() => {
        'year': year,
        'month': month,
        'quarter': quarter,
        'mtd': mtd.toJson(),
        'qtd': qtd.toJson(),
        'ytd': ytd.toJson(),
        'peerRank': peerRank,
        'totalReps': totalReps,
        'syncedAt': syncedAt.toIso8601String(),
      };
}

class SyncBootstrapPayload {
  final String serverTime;
  final UserProfile user;
  final List<TerritoryOption> territories;
  final List<Map<String, dynamic>> outlets;
  final List<Map<String, dynamic>> skus;
  final RepPerformanceSnapshot performance;

  const SyncBootstrapPayload({
    required this.serverTime,
    required this.user,
    required this.territories,
    required this.outlets,
    required this.skus,
    required this.performance,
  });

  factory SyncBootstrapPayload.fromJson(Map<String, dynamic> json) {
    final regions = (json['regions'] as List<dynamic>? ?? []);
    final territories = <TerritoryOption>[];
    for (final reg in regions) {
      if (reg is Map<String, dynamic>) {
        final regName = (reg['name'] as String?) ?? '';
        final regId = (reg['id'] as String?) ?? '';
        final tList = (reg['territories'] as List<dynamic>? ?? []);
        for (final t in tList) {
          if (t is Map<String, dynamic>) {
            territories.add(TerritoryOption(
              id: t['id'] as String,
              name: t['name'] as String,
              regionId: (t['regionId'] as String?) ?? regId,
              regionName: regName,
            ));
          }
        }
      }
    }

    return SyncBootstrapPayload(
      serverTime: (json['serverTime'] as String?) ??
          DateTime.now().toUtc().toIso8601String(),
      user: UserProfile.fromJson(json['user'] as Map<String, dynamic>),
      territories: territories,
      outlets: (json['outlets'] as List<dynamic>? ?? [])
          .cast<Map<String, dynamic>>(),
      skus: (json['skus'] as List<dynamic>? ?? [])
          .cast<Map<String, dynamic>>(),
      performance: RepPerformanceSnapshot.fromBootstrapJson(json),
    );
  }
}

class OutletSyncResponse {
  final Map<String, dynamic> outlet;
  final bool conflict;
  final String? serverPreviousUpdatedAt;

  const OutletSyncResponse({
    required this.outlet,
    required this.conflict,
    this.serverPreviousUpdatedAt,
  });

  factory OutletSyncResponse.fromJson(Map<String, dynamic> json) {
    return OutletSyncResponse(
      outlet: json,
      conflict: json['conflict'] == true,
      serverPreviousUpdatedAt: json['serverPreviousUpdatedAt'] as String?,
    );
  }
}

class PendingCounts {
  final int outlets;
  final int visits;
  final int collections;
  final int failed;
  final int conflicts;

  const PendingCounts({
    this.outlets = 0,
    this.visits = 0,
    this.collections = 0,
    this.failed = 0,
    this.conflicts = 0,
  });

  int get totalPending => outlets + visits + collections;
}
