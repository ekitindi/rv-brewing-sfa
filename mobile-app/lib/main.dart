import 'package:flutter/material.dart';

void main() {
  runApp(const RvBrewingSfaApp());
}

class RvBrewingSfaApp extends StatelessWidget {
  const RvBrewingSfaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'RV Brewing SFA',
      theme: ThemeData(colorSchemeSeed: Colors.amber, useMaterial3: true),
      home: const PlaceholderHome(),
    );
  }
}

// Placeholder — replace with LoginScreen once auth (Phase 3 item 2) is built.
class PlaceholderHome extends StatelessWidget {
  const PlaceholderHome({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('RV Brewing SFA')),
      body: const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text(
            'Scaffold ready. Next: build LoginScreen, OutletListScreen, '
            'and VisitCaptureScreen — see docs/PROJECT_PLAN.md Phase 3.',
            textAlign: TextAlign.center,
          ),
        ),
      ),
    );
  }
}
