import 'package:drift/drift.dart' show Value;
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:uuid/uuid.dart';

import '../services/local_database.dart';
import '../services/sync_service.dart';

class CollectionCaptureScreen extends StatefulWidget {
  final Outlet? preselectedOutlet;

  const CollectionCaptureScreen({super.key, this.preselectedOutlet});

  @override
  State<CollectionCaptureScreen> createState() =>
      _CollectionCaptureScreenState();
}

class _CollectionCaptureScreenState extends State<CollectionCaptureScreen> {
  final _formKey = GlobalKey<FormState>();
  final _amountCtrl = TextEditingController();
  final _refCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();

  String? _outletId;
  String _paymentMethod = 'mpesa';
  List<Outlet> _outlets = [];
  bool _loading = true;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _outletId = widget.preselectedOutlet?.id;
    _loadOutlets();
  }

  Future<void> _loadOutlets() async {
    final outlets = await context.read<LocalDatabase>().getOutlets();
    if (!mounted) return;
    setState(() {
      _outlets = outlets;
      if (_outletId == null && outlets.isNotEmpty) {
        _outletId = outlets.first.id;
      }
      _loading = false;
    });
  }

  @override
  void dispose() {
    _amountCtrl.dispose();
    _refCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);

    final db = context.read<LocalDatabase>();
    final sync = context.read<SyncService>();
    final selectedOutlet = _outlets.cast<Outlet?>().firstWhere(
          (o) => o?.id == _outletId,
          orElse: () => null,
        );

    try {
      await db.enqueueCollection(
        LocalCollectionsCompanion.insert(
          localId: const Uuid().v4(),
          outletId: Value(selectedOutlet?.id),
          outletName: Value(selectedOutlet?.name),
          amount: double.parse(_amountCtrl.text.trim()),
          paymentMethod: _paymentMethod,
          collectionDatetime: DateTime.now().toUtc(),
          referenceNumber: Value(
            _refCtrl.text.trim().isEmpty ? null : _refCtrl.text.trim(),
          ),
          notes: Value(
            _notesCtrl.text.trim().isEmpty ? null : _notesCtrl.text.trim(),
          ),
          syncStatus: const Value('pending'),
        ),
      );

      await sync.refreshLocalState();
      if (sync.isOnline) {
        sync.syncNow();
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Payment saved offline & queued')),
        );
        Navigator.of(context).pop();
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Record Payment Collection')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Form(
              key: _formKey,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (_outlets.isNotEmpty) ...[
                    DropdownButtonFormField<String>(
                      initialValue: _outlets.any((o) => o.id == _outletId)
                          ? _outletId
                          : _outlets.first.id,
                      isExpanded: true,
                      decoration: const InputDecoration(
                        labelText: 'Outlet / Distributor',
                        border: OutlineInputBorder(),
                      ),
                      items: _outlets
                          .map(
                            (o) => DropdownMenuItem(
                              value: o.id,
                              child: Text(o.name, overflow: TextOverflow.ellipsis),
                            ),
                          )
                          .toList(),
                      onChanged: (v) => setState(() => _outletId = v),
                    ),
                    const SizedBox(height: 12),
                  ],
                  TextFormField(
                    controller: _amountCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(
                      labelText: 'Amount (KES) *',
                      border: OutlineInputBorder(),
                    ),
                    validator: (v) {
                      final parsed = double.tryParse(v?.trim() ?? '');
                      if (parsed == null || parsed <= 0) {
                        return 'Enter a positive amount in KES';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: _paymentMethod,
                    decoration: const InputDecoration(
                      labelText: 'Payment Method',
                      border: OutlineInputBorder(),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'mpesa', child: Text('M-Pesa')),
                      DropdownMenuItem(value: 'cash', child: Text('Cash')),
                      DropdownMenuItem(value: 'cheque', child: Text('Cheque')),
                      DropdownMenuItem(
                        value: 'bank_transfer',
                        child: Text('Bank Transfer'),
                      ),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _paymentMethod = v);
                    },
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _refCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Reference Number (M-Pesa / Cheque / Bank)',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _notesCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Notes',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 20),
                  FilledButton.icon(
                    onPressed: _saving ? null : _save,
                    style: FilledButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      backgroundColor: Colors.green.shade700,
                    ),
                    icon: const Icon(Icons.save),
                    label: Text(
                      _saving ? 'Saving...' : 'Save Payment Offline',
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}
