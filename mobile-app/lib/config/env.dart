// API base URL configuration.
//
// - Android emulator talking to your dev machine: use 10.0.2.2 (not localhost)
// - Physical device on the same LAN: use your machine's LAN IP, e.g. 192.168.x.x
// - Production: your real domain, e.g. https://sfa.rvbrewing.co.ke/api
const String apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:4000',
);
