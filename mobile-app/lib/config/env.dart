/// API base URL configuration.
///
/// - Android emulator talking to dev machine: `http://10.0.2.2:4001`
/// - Physical device on LAN: `http://<your-lan-ip>:4001` (editable in Login / Sync Settings)
/// - Production: real domain, e.g. `https://sfa.rvbrewing.co.ke/api`
const String defaultApiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:4001',
);
