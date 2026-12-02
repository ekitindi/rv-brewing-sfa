import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/local_database.dart';
import '../services/sync_service.dart';
import 'collection_capture_screen.dart';
import 'outlet_form_screen.dart';
import 'visit_capture_screen.dart';

class OutletListScreen extends StatefulWidget {
  const OutletListScreen({super.key});

  @override
  State<OutletListScreen> createState() => _OutletListScreenState();
}

class _OutletListScreenState extends State<OutletListScreen> {
  final _searchCtrl = TextEditingController();
  String _search = '';
  String _statusFilter = 'all';

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final db = context.read<LocalDatabase>();
    // Trigger rebuild whenever sync finishes
    context.watch<SyncService>();

    return Scaffold(
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 6),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchCtrl,
                    decoration: InputDecoration(
                      hintText: 'Search outlets or owners...',
                      prefixIcon: const Icon(Icons.search),
                      suffixIcon: _search.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear),
                              onPressed: () {
                                _searchCtrl.clear();
                                setState(() => _search = '');
                              },
                            )
                          : null,
                      border: const OutlineInputBorder(),
                      isDense: true,
                    ),
                    onChanged: (v) => setState(() => _search = v),
                  ),
                ),
                const SizedBox(width: 8),
                DropdownButton<String>(
                  value: _statusFilter,
                  items: const [
                    DropdownMenuItem(value: 'all', child: Text('All')),
                    DropdownMenuItem(value: 'active', child: Text('Active')),
                    DropdownMenuItem(value: 'dormant', child: Text('Dormant')),
                    DropdownMenuItem(value: 'closed', child: Text('Closed')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _statusFilter = v);
                  },
                ),
              ],
            ),
          ),
          Expanded(
            child: FutureBuilder<List<Outlet>>(
              future: db.getOutlets(
                search: _search,
                status: _statusFilter == 'all' ? null : _statusFilter,
              ),
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting &&
                    !snapshot.hasData) {
                  return const Center(child: CircularProgressIndicator());
                }
                final outlets = snapshot.data ?? const [];
                if (outlets.isEmpty) {
                  return const Center(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No outlets found offline. Tap + Add Outlet to onboard a new outlet, or tap Sync when online.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.black54),
                      ),
                    ),
                  );
                }

                return ListView.separated(
                  padding: const EdgeInsets.fromLTRB(12, 6, 12, 80),
                  itemCount: outlets.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, i) {
                    final o = outlets[i];
                    final pending = o.isLocalOnly || o.isDirty;
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    o.name,
                                    style: const TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                if (pending)
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: o.syncStatus == 'failed'
                                          ? Colors.red.shade100
                                          : Colors.amber.shade100,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Text(
                                      o.syncStatus == 'failed'
                                          ? 'Sync error'
                                          : 'Pending sync',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: o.syncStatus == 'failed'
                                            ? Colors.red.shade900
                                            : Colors.amber.shade900,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${o.outletType.toUpperCase()} • ${o.status}'
                              '${o.ownerContactName != null ? ' • ${o.ownerContactName}' : ''}'
                              '${o.phone != null ? ' (${o.phone})' : ''}',
                              style: const TextStyle(
                                fontSize: 12,
                                color: Colors.black54,
                              ),
                            ),
                            if (o.latitude != null && o.longitude != null)
                              Text(
                                'GPS: ${o.latitude!.toStringAsFixed(4)}, ${o.longitude!.toStringAsFixed(4)}',
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: Colors.black45,
                                ),
                              ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              children: [
                                OutlinedButton.icon(
                                  icon: const Icon(Icons.assignment_turned_in, size: 16),
                                  label: const Text('Visit'),
                                  onPressed: () async {
                                    await Navigator.of(context).push(
                                      MaterialPageRoute(
                                        builder: (_) =>
                                            VisitCaptureScreen(preselectedOutlet: o),
                                      ),
                                    );
                                    if (mounted) setState(() {});
                                  },
                                ),
                                OutlinedButton.icon(
                                  icon: const Icon(Icons.payments, size: 16),
                                  label: const Text('Collect'),
                                  onPressed: () async {
                                    await Navigator.of(context).push(
                                      MaterialPageRoute(
                                        builder: (_) => CollectionCaptureScreen(
                                          preselectedOutlet: o,
                                        ),
                                      ),
                                    );
                                    if (mounted) setState(() {});
                                  },
                                ),
                                TextButton.icon(
                                  icon: const Icon(Icons.edit_outlined, size: 16),
                                  label: const Text('Edit'),
                                  onPressed: () async {
                                    await Navigator.of(context).push(
                                      MaterialPageRoute(
                                        builder: (_) =>
                                            OutletFormScreen(existingOutlet: o),
                                      ),
                                    );
                                    if (mounted) setState(() {});
                                  },
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const OutletFormScreen()),
          );
          if (mounted) setState(() {});
        },
        icon: const Icon(Icons.add_business),
        label: const Text('Add Outlet'),
      ),
    );
  }
}
