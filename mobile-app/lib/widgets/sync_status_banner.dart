import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/sync_service.dart';

class SyncStatusBanner extends StatelessWidget {
  const SyncStatusBanner({super.key});

  @override
  Widget build(BuildContext context) {
    final sync = context.watch<SyncService>();
    final counts = sync.counts;

    final Color bgColor;
    final Color fgColor;
    final IconData icon;
    final String label;

    if (sync.isSyncing) {
      bgColor = Colors.amber.shade100;
      fgColor = Colors.amber.shade900;
      icon = Icons.sync;
      label = 'Syncing ${counts.totalPending} pending record(s)...';
    } else if (counts.conflicts > 0) {
      bgColor = Colors.orange.shade100;
      fgColor = Colors.orange.shade900;
      icon = Icons.warning_amber_rounded;
      label =
          '${counts.conflicts} sync conflict(s) • ${counts.totalPending} pending';
    } else if (!sync.isOnline) {
      bgColor = Colors.red.shade50;
      fgColor = Colors.red.shade800;
      icon = Icons.cloud_off;
      label = 'Offline mode • ${counts.totalPending} queued locally';
    } else if (counts.totalPending > 0) {
      bgColor = Colors.amber.shade50;
      fgColor = Colors.amber.shade900;
      icon = Icons.cloud_upload_outlined;
      label = 'Online • ${counts.totalPending} pending upload';
    } else {
      bgColor = Colors.green.shade50;
      fgColor = Colors.green.shade800;
      icon = Icons.cloud_done_outlined;
      final lastTime = sync.lastSyncedAt != null
          ? TimeOfDay.fromDateTime(sync.lastSyncedAt!.toLocal()).format(context)
          : 'Just now';
      label = 'All synced • Last sync $lastTime';
    }

    return Material(
      color: bgColor,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        child: Row(
          children: [
            Icon(icon, size: 18, color: fgColor),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: fgColor,
                ),
                overflow: TextOverflow.ellipsis,
              ),
            ),
            if (sync.isSyncing)
              const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            else
              TextButton(
                onPressed: () => sync.syncNow(force: true),
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  minimumSize: const Size(0, 28),
                  foregroundColor: fgColor,
                ),
                child: const Text('Sync', style: TextStyle(fontSize: 12)),
              ),
          ],
        ),
      ),
    );
  }
}
