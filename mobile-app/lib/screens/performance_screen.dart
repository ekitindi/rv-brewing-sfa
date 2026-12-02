import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../services/sync_service.dart';

class PerformanceScreen extends StatelessWidget {
  const PerformanceScreen({super.key});

  String _fmtPct(double? val) =>
      val == null ? '—' : '${(val * 100).toStringAsFixed(1)}%';

  String _tierLabel(String tier) {
    switch (tier) {
      case 'maintain':
        return 'Maintain (>=85%)';
      case 'monitor':
        return 'Monitor (70-85%)';
      case 'urgent_tighten_credit':
        return 'Tighten Credit (50-70%)';
      case 'immediate_cod_only':
        return 'COD Only (<50%)';
      default:
        return 'No Collection Target';
    }
  }

  @override
  Widget build(BuildContext context) {
    final sync = context.watch<SyncService>();
    final perf = sync.performance;
    final numFmt = NumberFormat('#,##0');
    final kesFmt = NumberFormat.currency(symbol: 'KES ', decimalDigits: 0);

    if (perf == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.insights, size: 48, color: Colors.black38),
              const SizedBox(height: 12),
              const Text(
                'No cached performance snapshot yet.\nConnect online and pull to sync your MTD/QTD KPIs.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.black54),
              ),
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: sync.isSyncing ? null : () => sync.syncNow(force: true),
                icon: const Icon(Icons.sync),
                label: const Text('Sync Performance'),
              ),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () => sync.syncNow(force: true),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'My Performance (${perf.quarter} ${perf.year} • Month ${perf.month})',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              if (perf.peerRank != null)
                Chip(
                  avatar: const Icon(Icons.leaderboard, size: 16),
                  label: Text('Rank #${perf.peerRank}/${perf.totalReps}'),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Cached snapshot (${DateFormat('MMM d, HH:mm').format(perf.syncedAt.toLocal())}) — works offline',
            style: const TextStyle(fontSize: 12, color: Colors.black54),
          ),
          const SizedBox(height: 16),
          _KpiProgressCard(
            title: 'MTD Sales Volume',
            value: '${numFmt.format(perf.mtd.salesActual)} cases',
            subtitle:
                'Target ${numFmt.format(perf.mtd.salesTarget)} • ${_fmtPct(perf.mtd.achievementPct)}',
            ratio: perf.mtd.achievementPct ?? 0,
            color: Colors.amber.shade700,
          ),
          const SizedBox(height: 10),
          _KpiProgressCard(
            title: '${perf.quarter} QTD Sales Volume',
            value: '${numFmt.format(perf.qtd.salesActual)} cases',
            subtitle:
                'Target ${numFmt.format(perf.qtd.salesTarget)} • ${_fmtPct(perf.qtd.achievementPct)}',
            ratio: perf.qtd.achievementPct ?? 0,
            color: Colors.deepOrange.shade600,
          ),
          const SizedBox(height: 10),
          _KpiProgressCard(
            title: 'YTD Sales Volume',
            value: '${numFmt.format(perf.ytd.salesActual)} cases',
            subtitle:
                'Target ${numFmt.format(perf.ytd.salesTarget)} • ${_fmtPct(perf.ytd.achievementPct)}',
            ratio: perf.ytd.achievementPct ?? 0,
            color: Colors.blueGrey.shade700,
          ),
          const SizedBox(height: 10),
          _KpiProgressCard(
            title: 'MTD Collections',
            value: kesFmt.format(perf.mtd.collectionsReceived),
            subtitle:
                'Billed ${kesFmt.format(perf.mtd.salesBilled)} • Rate ${_fmtPct(perf.mtd.collectionRate)} (${_tierLabel(perf.mtd.actionTier)})',
            ratio: perf.mtd.collectionRate ?? 0,
            color: Colors.green.shade700,
          ),
          const SizedBox(height: 10),
          _KpiProgressCard(
            title: '${perf.quarter} QTD Collections',
            value: kesFmt.format(perf.qtd.collectionsReceived),
            subtitle:
                'Billed ${kesFmt.format(perf.qtd.salesBilled)} • Rate ${_fmtPct(perf.qtd.collectionRate)} (${_tierLabel(perf.qtd.actionTier)})',
            ratio: perf.qtd.collectionRate ?? 0,
            color: Colors.teal.shade700,
          ),
        ],
      ),
    );
  }
}

class _KpiProgressCard extends StatelessWidget {
  final String title;
  final String value;
  final String subtitle;
  final double ratio;
  final Color color;

  const _KpiProgressCard({
    required this.title,
    required this.value,
    required this.subtitle,
    required this.ratio,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: const TextStyle(fontSize: 12, color: Colors.black54),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            LinearProgressIndicator(
              value: ratio.clamp(0.0, 1.0),
              minHeight: 7,
              borderRadius: BorderRadius.circular(4),
              color: color,
              backgroundColor: Colors.grey.shade200,
            ),
            const SizedBox(height: 6),
            Text(subtitle, style: const TextStyle(fontSize: 12)),
          ],
        ),
      ),
    );
  }
}
