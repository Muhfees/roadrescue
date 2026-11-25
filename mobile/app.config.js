const androidMapsKey = process.env.ANDROID_MAPS_API_KEY?.trim();

module.exports = {
  name: 'RoadRescue',
  slug: 'roadrescue',
  version: '0.1.0',
  orientation: 'default',
  userInterfaceStyle: 'light',
  android: { package: 'lk.roadrescue.mobile' },
  extra: { androidMapsConfigured: Boolean(androidMapsKey) },
  ios: { bundleIdentifier: 'lk.roadrescue.mobile', supportsTablet: true },
  plugins: [
    'expo-secure-store',
    ['expo-location', { locationWhenInUsePermission: 'RoadRescue uses your location for the pickup or the active job you choose to share.' }],
    ...(androidMapsKey ? [
      ['react-native-maps', { androidGoogleMapsApiKey: androidMapsKey }]
    ] : [])
  ]
};
