import 'dart:io';

import 'package:drift/drift.dart' show Value;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import 'package:uuid/uuid.dart';

import '../services/auth_service.dart';
import '../services/local_database.dart';
import '../services/location_service.dart';
import '../services/sync_service.dart';

class OutletFormScreen extends StatefulWidget {
  final Outlet? existingOutlet;

  const OutletFormScreen({super.key, this.existingOutlet});

  @override
  State<OutletFormScreen> createState() => _OutletFormScreenState();
}

class _OutletFormScreenState extends State<OutletFormScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtrl;
  late final TextEditingController _ownerCtrl;
  late final TextEditingController _phoneCtrl;

  String _outletType = 'retail';
  String _status = 'active';
  String? _territoryId;
  double? _lat;
  double? _lng;
  String? _photoPath;
  bool _capturingGps = false;
  bool _saving = false;

  static const _outletTypes = [
    'retail',
    'bar',
    'wholesale',
    'restaurant',
    'distributor',
    'other',
  ];

  static const _statuses = ['active', 'dormant', 'closed'];

  @override
  void initState() {
    super.initState();
    final o = widget.existingOutlet;
    _nameCtrl = TextEditingController(text: o?.name ?? '');
    _ownerCtrl = TextEditingController(text: o?.ownerContactName ?? '');
    _phoneCtrl = TextEditingController(text: o?.phone ?? '');
    _outletType = o?.outletType ?? 'retail';
    _status = o?.status ?? 'active';
    _lat = o?.latitude;
    _lng = o?.longitude;
    _photoPath = o?.photoPath;

    final auth = context.read<AuthService>();
    final sync = context.read<SyncService>();
    _territoryId = o?.territoryId ??
        auth.user?.territoryId ??
        (sync.territories.isNotEmpty ? sync.territories.first.id : null);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _ownerCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _captureGps() async {
    setState(() => _capturingGps = true);
    final res = await context.read<LocationService>().captureCurrentLocation();
    if (!mounted) return;
    setState(() {
      _capturingGps = false;
      if (res.hasCoordinates) {
        _lat = res.latitude;
        _lng = res.longitude;
      }
    });
    if (res.error != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(res.error!)));
    }
  }

  Future<void> _pickPhoto(ImageSource source) async {
    try {
      final picker = ImagePicker();
      final img = await picker.pickImage(source: source, imageQuality: 75);
      if (img != null && mounted) {
        setState(() => _photoPath = img.path);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Photo error: $e')));
      }
    }
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    if (_territoryId == null || _territoryId!.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select a territory before saving')),
      );
      return;
    }

    setState(() => _saving = true);
    final db = context.read<LocalDatabase>();
    final sync = context.read<SyncService>();
    final auth = context.read<AuthService>();
    final existing = widget.existingOutlet;

    try {
      if (existing == null) {
        final localId = 'local-outlet-${const Uuid().v4()}';
        await db.upsertLocalOutlet(
          OutletsCompanion.insert(
            id: localId,
            externalId: Value(localId),
            name: _nameCtrl.text.trim(),
            ownerContactName: Value(
              _ownerCtrl.text.trim().isEmpty ? null : _ownerCtrl.text.trim(),
            ),
            phone: Value(
              _phoneCtrl.text.trim().isEmpty ? null : _phoneCtrl.text.trim(),
            ),
            outletType: Value(_outletType),
            latitude: Value(_lat),
            longitude: Value(_lng),
            territoryId: _territoryId!,
            assignedRepId: Value(auth.user?.id),
            status: Value(_status),
            photoPath: Value(_photoPath),
            isLocalOnly: const Value(true),
            isDirty: const Value(true),
            syncStatus: const Value('pending'),
          ),
        );
      } else {
        await db.upsertLocalOutlet(
          OutletsCompanion(
            id: Value(existing.id),
            externalId: Value(existing.externalId),
            name: Value(_nameCtrl.text.trim()),
            ownerContactName: Value(
              _ownerCtrl.text.trim().isEmpty ? null : _ownerCtrl.text.trim(),
            ),
            phone: Value(
              _phoneCtrl.text.trim().isEmpty ? null : _phoneCtrl.text.trim(),
            ),
            outletType: Value(_outletType),
            latitude: Value(_lat),
            longitude: Value(_lng),
            territoryId: Value(_territoryId!),
            assignedRepId: Value(existing.assignedRepId),
            status: Value(_status),
            photoPath: Value(_photoPath),
            serverUpdatedAt: Value(existing.serverUpdatedAt),
            isLocalOnly: Value(existing.isLocalOnly),
            isDirty: const Value(true),
            syncStatus: const Value('pending'),
            syncError: const Value(null),
          ),
        );
      }

      await sync.refreshLocalState();
      if (sync.isOnline) {
        // Trigger background sync without blocking the UI return.
        sync.syncNow();
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Outlet saved to device')),
        );
        Navigator.of(context).pop();
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final territories = context.watch<SyncService>().territories;
    final isEdit = widget.existingOutlet != null;

    return Scaffold(
      appBar: AppBar(title: Text(isEdit ? 'Edit Outlet' : 'Add New Outlet')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextFormField(
              controller: _nameCtrl,
              decoration: const InputDecoration(
                labelText: 'Outlet Name *',
                border: OutlineInputBorder(),
              ),
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? 'Outlet name is required' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _ownerCtrl,
              decoration: const InputDecoration(
                labelText: 'Owner / Contact Name',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(
                labelText: 'Phone Number',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _outletType,
              decoration: const InputDecoration(
                labelText: 'Outlet Type',
                border: OutlineInputBorder(),
              ),
              items: _outletTypes
                  .map(
                    (t) => DropdownMenuItem(
                      value: t,
                      child: Text(t[0].toUpperCase() + t.substring(1)),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _outletType = v);
              },
            ),
            const SizedBox(height: 12),
            if (isEdit) ...[
              DropdownButtonFormField<String>(
                initialValue: _status,
                decoration: const InputDecoration(
                  labelText: 'Status',
                  border: OutlineInputBorder(),
                ),
                items: _statuses
                    .map(
                      (s) => DropdownMenuItem(
                        value: s,
                        child: Text(s[0].toUpperCase() + s.substring(1)),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) setState(() => _status = v);
                },
              ),
              const SizedBox(height: 12),
            ],
            if (territories.isNotEmpty) ...[
              DropdownButtonFormField<String>(
                initialValue: territories.any((t) => t.id == _territoryId)
                    ? _territoryId
                    : territories.first.id,
                decoration: const InputDecoration(
                  labelText: 'Territory',
                  border: OutlineInputBorder(),
                ),
                items: territories
                    .map(
                      (t) => DropdownMenuItem(
                        value: t.id,
                        child: Text('${t.name} (${t.regionName})'),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _territoryId = v),
              ),
              const SizedBox(height: 12),
            ],
            Card(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Outlet GPS Location',
                      style: TextStyle(fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      _lat != null && _lng != null
                          ? 'Captured: ${_lat!.toStringAsFixed(6)}, ${_lng!.toStringAsFixed(6)}'
                          : 'No GPS coordinates captured yet',
                      style: const TextStyle(fontSize: 13, color: Colors.black54),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: _capturingGps ? null : _captureGps,
                      icon: _capturingGps
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.my_location),
                      label: const Text('Capture GPS Now'),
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
                    const Text(
                      'Outlet Storefront Photo (stored locally)',
                      style: TextStyle(fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 8),
                    if (_photoPath != null && File(_photoPath!).existsSync())
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: Image.file(
                            File(_photoPath!),
                            height: 140,
                            width: double.infinity,
                            fit: BoxFit.cover,
                          ),
                        ),
                      ),
                    Wrap(
                      spacing: 8,
                      children: [
                        OutlinedButton.icon(
                          onPressed: () => _pickPhoto(ImageSource.camera),
                          icon: const Icon(Icons.camera_alt_outlined),
                          label: const Text('Take Photo'),
                        ),
                        OutlinedButton.icon(
                          onPressed: () => _pickPhoto(ImageSource.gallery),
                          icon: const Icon(Icons.photo_library_outlined),
                          label: const Text('Gallery'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: _saving ? null : _save,
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 14),
                backgroundColor: Colors.amber.shade700,
              ),
              icon: const Icon(Icons.save),
              label: Text(_saving ? 'Saving...' : 'Save Outlet Offline'),
            ),
          ],
        ),
      ),
    );
  }
}
