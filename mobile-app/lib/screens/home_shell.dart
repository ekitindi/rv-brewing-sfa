import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/auth_service.dart';
import '../services/sync_service.dart';
import '../widgets/sync_status_banner.dart';
import 'collection_capture_screen.dart';
import 'outlet_list_screen.dart';
import 'performance_screen.dart';
import 'sync_queue_screen.dart';
import 'visit_capture_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthService>().user;
    final sync = context.watch<SyncService>();
    final badgeCount = sync.counts.totalPending + sync.counts.conflicts;

    final screens = <Widget>[
      const OutletListScreen(),
      const _QuickCaptureHub(),
      const PerformanceScreen(),
      const SyncQueueScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('RV Brewing SFA', style: TextStyle(fontSize: 17)),
            if (user != null)
              Text(
                '${user.name}${user.territoryName != null ? ' • ${user.territoryName}' : ''}',
                style: const TextStyle(fontSize: 11, color: Colors.black54),
              ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Sync now',
            icon: const Icon(Icons.refresh),
            onPressed: sync.isSyncing ? null : () => sync.syncNow(force: true),
          ),
        ],
      ),
      body: Column(
        children: [
          const SyncStatusBanner(),
          Expanded(child: IndexedStack(index: _index, children: screens)),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.storefront_outlined),
            selectedIcon: Icon(Icons.storefront),
            label: 'Outlets',
          ),
          const NavigationDestination(
            icon: Icon(Icons.add_task_outlined),
            selectedIcon: Icon(Icons.add_task),
            label: 'Capture',
          ),
          const NavigationDestination(
            icon: Icon(Icons.insights_outlined),
            selectedIcon: Icon(Icons.insights),
            label: 'KPIs',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: badgeCount > 0,
              label: Text('$badgeCount'),
              child: const Icon(Icons.sync_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: badgeCount > 0,
              label: Text('$badgeCount'),
              child: const Icon(Icons.sync),
            ),
            label: 'Sync',
          ),
        ],
      ),
    );
  }
}

class _QuickCaptureHub extends StatelessWidget {
  const _QuickCaptureHub();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Offline Field Capture',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 4),
        const Text(
          'All entries save straight to local SQLite first and sync automatically when signal returns.',
          style: TextStyle(fontSize: 13, color: Colors.black54),
        ),
        const SizedBox(height: 16),
        Card(
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: Colors.amber.shade100,
              child: Icon(Icons.assignment_turned_in, color: Colors.amber.shade900),
            ),
            title: const Text('Log Outlet Visit & Delivery'),
            subtitle: const Text(
              'GPS check-in, Share-of-Shelf facings, competitor pricing, SKU boxes & optional payment',
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const VisitCaptureScreen()),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: Colors.green.shade100,
              child: Icon(Icons.payments, color: Colors.green.shade800),
            ),
            title: const Text('Record Payment Collection'),
            subtitle: const Text(
              'Cash, M-Pesa, Cheque, or Bank Transfer with receipt reference',
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const CollectionCaptureScreen()),
            ),
          ),
        ),
      ],
    );
  }
}
