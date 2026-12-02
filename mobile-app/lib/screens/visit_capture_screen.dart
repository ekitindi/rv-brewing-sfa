import 'dart:convert';
import 'dart:io';

import 'package:drift/drift.dart' show Value;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:uuid/uuid.dart';

import '../models/models.dart';
import '../services/local_database.dart';
import '../services/location_service.dart';
import '../services/sync_service.dart';

class VisitCaptureScreen extends StatefulWidget {
  final Outlet? preselectedOutlet;

  const VisitCaptureScreen({super.key, this.preselectedOutlet});

  @override
  State<VisitCaptureScreen> createState() => _VisitCaptureScreenState();
}

class _VisitCaptureScreenState extends State<VisitCaptureScreen> {
  final _formKey = GlobalKey<FormState>();
  final _commentsCtrl = TextEditingController();
  final _ourFacingsCtrl = TextEditingController(text: '0');
  final _totalFacingsCtrl = TextEditingController(text: '0');

  // Optional inline collection
  bool _recordPayment = false;
  final _colAmountCtrl = TextEditingController();
  final _colRefCtrl = TextEditingController();
  String _colMethod = 'mpesa';

  String? _selectedOutletId;
  double? _gpsLat;
  double? _gpsLng;
  String? _shelfPhotoPath;
  bool _capturingGps = false;
  bool _saving = false;

  final List<CompetitorObsDraft> _competitors = [];
  final List<DeliveryDraft> _deliveries = [];

  List<Outlet> _outlets = [];
  List<Sku> _skus = [];
  bool _loadingCatalog = true;

  @override
  void initState() {
    super.initState();
    _selectedOutletId = widget.preselectedOutlet?.id;
    _loadCatalog();
  }

  Future<void> _loadCatalog() async {
    final db = context.read<LocalDatabase>();
    final outlets = await db.getOutlets();
    final skus = await db.getActiveSkus();
    if (!mounted) return;
    setState(() {
      _outlets = outlets;
      _skus = skus;
      if (_selectedOutletId == null && outlets.isNotEmpty) {
        _selectedOutletId = outlets.first.id;
      }
      _loadingCatalog = false;
    });
  }

  @override
  void dispose() {
    _commentsCtrl.dispose();
    _ourFacingsCtrl.dispose();
    _totalFacingsCtrl.dispose();
    _colAmountCtrl.dispose();
    _colRefCtrl.dispose();
    super.dispose();
  }

  Future<void> _captureGps() async {
    setState(() => _capturingGps = true);
    final res = await context.read<LocationService>().captureCurrentLocation();
    if (!mounted) return;
    setState(() {
      _capturingGps = false;
      if (res.hasCoordinates) {
        _gpsLat = res.latitude;
        _gpsLng = res.longitude;
      }
    });
    if (res.error != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(res.error!)));
    }
  }

  Future<void> _pickShelfPhoto() async {
    try {
      final picker = ImagePicker();
      final img = await picker.pickImage(
        source: ImageSource.camera,
        imageQuality: 75,
      );
      if (img != null && mounted) {
        setState(() => _shelfPhotoPath = img.path);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Camera error: $e')));
      }
    }
  }

  Future<void> _addCompetitorDialog() async {
    final brandCtrl = TextEditingController();
    final skuCtrl = TextEditingController();
    final facingsCtrl = TextEditingController(text: '0');
    final priceCtrl = TextEditingController();
    final notesCtrl = TextEditingController();

    final added = await showDialog<CompetitorObsDraft>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Competitor Observation'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: brandCtrl,
                decoration: const InputDecoration(labelText: 'Competitor Brand *'),
              ),
              TextField(
                controller: skuCtrl,
                decoration: const InputDecoration(labelText: 'Competitor SKU'),
              ),
              TextField(
                controller: facingsCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Shelf Facings'),
              ),
              TextField(
                controller: priceCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Price Observed (KES)'),
              ),
              TextField(
                controller: notesCtrl,
                decoration: const InputDecoration(labelText: 'Promo Notes'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              if (brandCtrl.text.trim().isEmpty) return;
              Navigator.of(ctx).pop(
                CompetitorObsDraft(
                  competitorBrand: brandCtrl.text.trim(),
                  competitorSku: skuCtrl.text.trim().isEmpty
                      ? null
                      : skuCtrl.text.trim(),
                  shelfFacings: int.tryParse(facingsCtrl.text.trim()) ?? 0,
                  priceObserved: double.tryParse(priceCtrl.text.trim()),
                  promoNotes: notesCtrl.text.trim().isEmpty
                      ? null
                      : notesCtrl.text.trim(),
                ),
              );
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );

    if (added != null && mounted) {
      setState(() => _competitors.add(added));
    }
  }

  Future<void> _addDeliveryDialog() async {
    if (_skus.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No SKUs cached. Tap Sync when online.')),
      );
      return;
    }

    Sku selectedSku = _skus.first;
    final qtyCtrl = TextEditingController(text: '1');
    final refCtrl = TextEditingController();

    final added = await showDialog<DeliveryDraft>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Add SKU Delivery'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<Sku>(
                initialValue: selectedSku,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Product / SKU'),
                items: _skus
                    .map(
                      (s) => DropdownMenuItem(
                        value: s,
                        child: Text(
                          '${s.name} (KES ${s.unitPrice.toStringAsFixed(0)})',
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setDialogState(() => selectedSku = v);
                },
              ),
              const SizedBox(height: 8),
              TextField(
                controller: qtyCtrl,
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Boxes Delivered *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: refCtrl,
                decoration:
                    const InputDecoration(labelText: 'Order Reference (optional)'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () {
                final boxes = double.tryParse(qtyCtrl.text.trim());
                if (boxes == null || boxes <= 0) return;
                Navigator.of(ctx).pop(
                  DeliveryDraft(
                    skuId: selectedSku.id,
                    skuName: selectedSku.name,
                    boxesDelivered: boxes,
                    unitPrice: selectedSku.unitPrice,
                    orderReference: refCtrl.text.trim().isEmpty
                        ? null
                        : refCtrl.text.trim(),
                  ),
                );
              },
              child: const Text('Add'),
            ),
          ],
        ),
      ),
    );

    if (added != null && mounted) {
      setState(() => _deliveries.add(added));
    }
  }

  Future<void> _saveVisit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedOutletId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select an outlet first')),
      );
      return;
    }

    if (_recordPayment) {
      final amt = double.tryParse(_colAmountCtrl.text.trim());
      if (amt == null || amt <= 0) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Enter a valid collection amount')),
        );
        return;
      }
    }

    setState(() => _saving = true);
    final db = context.read<LocalDatabase>();
    final sync = context.read<SyncService>();
    final outlet = _outlets.firstWhere((o) => o.id == _selectedOutletId);
    final now = DateTime.now().toUtc();

    final ourFacings = int.tryParse(_ourFacingsCtrl.text.trim()) ?? 0;
    final totalFacings = int.tryParse(_totalFacingsCtrl.text.trim()) ?? 0;

    try {
      final visitLocalId = const Uuid().v4();
      await db.enqueueVisit(
        LocalVisitsCompanion.insert(
          localId: visitLocalId,
          outletId: outlet.id,
          outletName: outlet.name,
          visitDatetime: now,
          gpsLat: Value(_gpsLat),
          gpsLng: Value(_gpsLng),
          generalComments: Value(
            _commentsCtrl.text.trim().isEmpty
                ? null
                : _commentsCtrl.text.trim(),
          ),
          ourFacings: Value(totalFacings > 0 ? ourFacings : null),
          totalFacings: Value(totalFacings > 0 ? totalFacings : null),
          shelfPhotoPath: Value(_shelfPhotoPath),
          competitorObsJson: Value(
            jsonEncode(_competitors.map((c) => c.toJson()).toList()),
          ),
          deliveriesJson: Value(
            jsonEncode(_deliveries.map((d) => d.toJson()).toList()),
          ),
          syncStatus: const Value('pending'),
        ),
      );

      if (_recordPayment) {
        final amount = double.parse(_colAmountCtrl.text.trim());
        await db.enqueueCollection(
          LocalCollectionsCompanion.insert(
            localId: const Uuid().v4(),
            outletId: Value(outlet.id),
            outletName: Value(outlet.name),
            amount: amount,
            paymentMethod: _colMethod,
            collectionDatetime: now,
            referenceNumber: Value(
              _colRefCtrl.text.trim().isEmpty
                  ? null
                  : _colRefCtrl.text.trim(),
            ),
            notes: const Value('Captured during outlet visit'),
            syncStatus: const Value('pending'),
          ),
        );
      }

      await sync.refreshLocalState();
      if (sync.isOnline) {
        sync.syncNow();
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Visit saved locally — queued for sync'),
          ),
        );
        Navigator.of(context).pop();
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final kesFmt = NumberFormat.currency(symbol: 'KES ', decimalDigits: 0);
    final ourF = int.tryParse(_ourFacingsCtrl.text.trim()) ?? 0;
    final totF = int.tryParse(_totalFacingsCtrl.text.trim()) ?? 0;
    final sosPct = totF > 0 ? (ourF / totF * 100).clamp(0, 100) : null;
    final estDeliveryTotal =
        _deliveries.fold<double>(0, (s, d) => s + d.estimatedTotal);

    return Scaffold(
      appBar: AppBar(title: const Text('Capture Outlet Visit')),
      body: _loadingCatalog
          ? const Center(child: CircularProgressIndicator())
          : _outlets.isEmpty
              ? const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'No outlets cached locally. Add an outlet first or tap Sync when online.',
                      textAlign: TextAlign.center,
                    ),
                  ),
                )
              : Form(
                  key: _formKey,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      DropdownButtonFormField<String>(
                        initialValue:
                            _outlets.any((o) => o.id == _selectedOutletId)
                                ? _selectedOutletId
                                : _outlets.first.id,
                        isExpanded: true,
                        decoration: const InputDecoration(
                          labelText: 'Outlet *',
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
                        onChanged: (v) => setState(() => _selectedOutletId = v),
                      ),
                      const SizedBox(height: 12),
                      Card(
                        child: ListTile(
                          leading: const Icon(Icons.gps_fixed),
                          title: Text(
                            _gpsLat != null && _gpsLng != null
                                ? 'Checked in: ${_gpsLat!.toStringAsFixed(5)}, ${_gpsLng!.toStringAsFixed(5)}'
                                : 'Check-in GPS (optional offline)',
                          ),
                          trailing: OutlinedButton(
                            onPressed: _capturingGps ? null : _captureGps,
                            child: Text(_capturingGps ? '...' : 'Stamp GPS'),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  const Text(
                                    'Share of Shelf',
                                    style: TextStyle(fontWeight: FontWeight.w600),
                                  ),
                                  if (sosPct != null)
                                    Chip(
                                      label: Text(
                                        '${sosPct.toStringAsFixed(1)}%',
                                        style: const TextStyle(fontSize: 12),
                                      ),
                                    ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: TextFormField(
                                      controller: _ourFacingsCtrl,
                                      keyboardType: TextInputType.number,
                                      decoration: const InputDecoration(
                                        labelText: 'Our Facings',
                                        border: OutlineInputBorder(),
                                        isDense: true,
                                      ),
                                      onChanged: (_) => setState(() {}),
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: TextFormField(
                                      controller: _totalFacingsCtrl,
                                      keyboardType: TextInputType.number,
                                      decoration: const InputDecoration(
                                        labelText: 'Total Category Facings',
                                        border: OutlineInputBorder(),
                                        isDense: true,
                                      ),
                                      onChanged: (_) => setState(() {}),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              if (_shelfPhotoPath != null &&
                                  File(_shelfPhotoPath!).existsSync())
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(8),
                                    child: Image.file(
                                      File(_shelfPhotoPath!),
                                      height: 110,
                                      width: double.infinity,
                                      fit: BoxFit.cover,
                                    ),
                                  ),
                                ),
                              OutlinedButton.icon(
                                onPressed: _pickShelfPhoto,
                                icon: const Icon(Icons.camera_alt_outlined),
                                label: const Text('Shelf Photo'),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    'Competitor Observations (${_competitors.length})',
                                    style: const TextStyle(fontWeight: FontWeight.w600),
                                  ),
                                  TextButton.icon(
                                    onPressed: _addCompetitorDialog,
                                    icon: const Icon(Icons.add),
                                    label: const Text('Add'),
                                  ),
                                ],
                              ),
                              for (var i = 0; i < _competitors.length; i++)
                                ListTile(
                                  dense: true,
                                  contentPadding: EdgeInsets.zero,
                                  title: Text(
                                    '${_competitors[i].competitorBrand}'
                                    '${_competitors[i].competitorSku != null ? ' • ${_competitors[i].competitorSku}' : ''}',
                                  ),
                                  subtitle: Text(
                                    'Facings: ${_competitors[i].shelfFacings}'
                                    '${_competitors[i].priceObserved != null ? ' • KES ${_competitors[i].priceObserved!.toStringAsFixed(0)}' : ''}',
                                  ),
                                  trailing: IconButton(
                                    icon: const Icon(Icons.delete_outline),
                                    onPressed: () =>
                                        setState(() => _competitors.removeAt(i)),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    'SKU Deliveries (${_deliveries.length})',
                                    style: const TextStyle(fontWeight: FontWeight.w600),
                                  ),
                                  TextButton.icon(
                                    onPressed: _addDeliveryDialog,
                                    icon: const Icon(Icons.add_shopping_cart),
                                    label: const Text('Add SKU'),
                                  ),
                                ],
                              ),
                              for (var i = 0; i < _deliveries.length; i++)
                                ListTile(
                                  dense: true,
                                  contentPadding: EdgeInsets.zero,
                                  title: Text(_deliveries[i].skuName),
                                  subtitle: Text(
                                    '${_deliveries[i].boxesDelivered} cases • Est ${kesFmt.format(_deliveries[i].estimatedTotal)}',
                                  ),
                                  trailing: IconButton(
                                    icon: const Icon(Icons.delete_outline),
                                    onPressed: () =>
                                        setState(() => _deliveries.removeAt(i)),
                                  ),
                                ),
                              if (_deliveries.isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(top: 6),
                                  child: Text(
                                    'Est. Total (server verifies final pricing): ${kesFmt.format(estDeliveryTotal)}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            children: [
                              SwitchListTile(
                                contentPadding: EdgeInsets.zero,
                                title: const Text('Record Payment Collection'),
                                value: _recordPayment,
                                onChanged: (v) => setState(() => _recordPayment = v),
                              ),
                              if (_recordPayment) ...[
                                const SizedBox(height: 8),
                                TextField(
                                  controller: _colAmountCtrl,
                                  keyboardType:
                                      const TextInputType.numberWithOptions(
                                    decimal: true,
                                  ),
                                  decoration: const InputDecoration(
                                    labelText: 'Amount Collected (KES) *',
                                    border: OutlineInputBorder(),
                                    isDense: true,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                DropdownButtonFormField<String>(
                                  initialValue: _colMethod,
                                  decoration: const InputDecoration(
                                    labelText: 'Payment Method',
                                    border: OutlineInputBorder(),
                                    isDense: true,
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
                                    if (v != null) setState(() => _colMethod = v);
                                  },
                                ),
                                const SizedBox(height: 8),
                                TextField(
                                  controller: _colRefCtrl,
                                  decoration: const InputDecoration(
                                    labelText: 'Reference Number (M-Pesa / Cheque #)',
                                    border: OutlineInputBorder(),
                                    isDense: true,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _commentsCtrl,
                        maxLines: 3,
                        decoration: const InputDecoration(
                          labelText: 'General Visit Comments',
                          border: OutlineInputBorder(),
                        ),
                      ),
                      const SizedBox(height: 20),
                      FilledButton.icon(
                        onPressed: _saving ? null : _saveVisit,
                        style: FilledButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          backgroundColor: Colors.amber.shade700,
                        ),
                        icon: const Icon(Icons.save),
                        label: Text(
                          _saving ? 'Saving...' : 'Save Visit Offline',
                        ),
                      ),
                    ],
                  ),
                ),
    );
  }
}
