import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'screens/home_shell.dart';
import 'screens/login_screen.dart';
import 'services/auth_service.dart';
import 'services/local_database.dart';
import 'services/location_service.dart';
import 'services/sync_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final db = LocalDatabase();
  final auth = AuthService(db: db);
  await auth.initialize();

  final sync = SyncService(
    db: db,
    apiClient: auth.apiClient,
    onUserProfileUpdated: auth.updateCachedProfile,
  );
  await sync.initialize();

  runApp(
    MultiProvider(
      providers: [
        Provider<LocalDatabase>.value(value: db),
        Provider<LocationService>(create: (_) => LocationService()),
        ChangeNotifierProvider<AuthService>.value(value: auth),
        ChangeNotifierProvider<SyncService>.value(value: sync),
      ],
      child: const RvBrewingSfaApp(),
    ),
  );
}

class RvBrewingSfaApp extends StatelessWidget {
  const RvBrewingSfaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'RV Brewing SFA',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: Colors.amber,
        useMaterial3: true,
      ),
      home: const _AuthGate(),
    );
  }
}

class _AuthGate extends StatelessWidget {
  const _AuthGate();

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthService>();
    if (auth.initializing) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }
    return auth.isAuthenticated ? const HomeShell() : const LoginScreen();
  }
}
