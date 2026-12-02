import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../services/auth_service.dart';
import '../services/local_database.dart';
import '../services/sync_service.dart';

class SyncQueueScreen extends StatefulWidget {
  const SyncQueueScreen({super.key});

  @override
  State<SyncQueueScreen> createState() => _SyncQueueScreenState();
}

class _SyncQueueScreenState extends State<SyncQueueScreen> {
  Future<void> _confirmSignOut() async {
    final counts = context.read<SyncService>().counts;
    final auth = context.read<AuthService>();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign Out'),
        content: Text(
          counts.totalPending > 0
              ? 'You have ${counts.totalPending} unsynced record(s) queued on this device. Signing out clears local offline storage. Continue?'
              : 'Sign out of RV Brewing SFA?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await auth.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    final db = context.read<LocalDatabase>();
    final auth = context.watch<AuthService>();
    final sync = context.watch<SyncService>();
    final dateFmt = DateFormat('MMM d, HH:mm');

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Offline Sync Queue',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Text('Pending outlets: ${sync.counts.outlets}'),
                Text('Pending visits: ${sync.counts.visits}'),
                Text('Pending collections: ${sync.counts.collections}'),
                Text('Failed retries waiting: ${sync.counts.failed}'),
                Text('Flagged conflicts: ${sync.counts.conflicts}'),
                if (sync.lastError != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    'Last error: ${sync.lastError}',
                    style: TextStyle(fontSize: 12, color: Colors.red.shade800),
                  ),
                ],
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed:
                      sync.isSyncing ? null : () => sync.syncNow(force: true),
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.amber.shade700,
                  ),
                  icon: const Icon(Icons.sync),
                  label: Text(
                    sync.isSyncing ? 'Syncing...' : 'Force Sync All Now',
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        FutureBuilder<List<SyncConflict>>(
          future: db.getUnresolvedConflicts(),
          builder: (context, snap) {
            final conflicts = snap.data ?? const [];
            if (conflicts.isEmpty) return const SizedBox.shrink();
            return Card(
              color: Colors.orange.shade50,
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Sync Conflicts for Review (${conflicts.length})',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        color: Colors.orange.shade900,
                      ),
                    ),
                    const SizedBox(height: 8),
                    for (final c in conflicts)
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text('${c.entityType}: ${c.targetName}'),
                        subtitle: Text(
                          '${c.message}\n${dateFmt.format(c.createdAt.toLocal())}',
                        ),
                        trailing: TextButton(
                          onPressed: () async {
                            await db.resolveConflict(c.id);
                            await sync.refreshLocalState();
                            if (mounted) setState(() {});
                          },
                          child: const Text('Acknowledge'),
                        ),
                      ),
                  ],
                ),
              ),
            );
          },
        ),
        FutureBuilder<List<LocalVisit>>(
          future: db.getRecentVisits(limit: 10),
          builder: (context, snap) {
            final visits = snap.data ?? const [];
            if (visits.isEmpty) return const SizedBox.shrink();
            return Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Recent Local Visits',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 6),
                    for (final v in visits)
                      ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text(v.outletName),
                        subtitle: Text(dateFmt.format(v.visitDatetime.toLocal())),
                        trailing: _StatusChip(status: v.syncStatus),
                      ),
                  ],
                ),
              ),
            );
          },
        ),
        FutureBuilder<List<LocalCollection>>(
          future: db.getRecentCollections(limit: 10),
          builder: (context, snap) {
            final cols = snap.data ?? const [];
            if (cols.isEmpty) return const SizedBox.shrink();
            return Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Recent Local Collections',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 6),
                    for (final c in cols)
                      ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          '${c.outletName ?? 'Collection'} • KES ${c.amount.toStringAsFixed(0)}',
                        ),
                        subtitle: Text(
                          '${c.paymentMethod.toUpperCase()} • ${dateFmt.format(c.collectionDatetime.toLocal())}',
                        ),
                        trailing: _StatusChip(status: c.syncStatus),
                      ),
                  ],
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 12),
        Card(
          child: ListTile(
            leading: const Icon(Icons.devices),
            title: Text('Device ID: ${auth.deviceId}'),
            subtitle: Text('API: ${auth.apiBaseUrl}'),
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: _confirmSignOut,
          icon: const Icon(Icons.logout, color: Colors.red),
          label: const Text('Sign Out', style: TextStyle(color: Colors.red)),
        ),
      ],
    );
  }
}

class _StatusChip extends StatelessWidget {
  final String status;

  const _StatusChip({required this.status});

  @override
  Widget build(BuildContext context) {
    final Color color = status == 'synced'
        ? Colors.green
        : status == 'failed'
            ? Colors.red
            : Colors.amber.shade800;
    return Text(
      status.toUpperCase(),
      style: TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w700,
        color: color,
      ),
    );
  }
}
