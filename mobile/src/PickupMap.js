import React, { useEffect, useRef, useState } from 'react';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import MapView, { Marker } from 'react-native-maps';
import { Platform, StyleSheet, View } from 'react-native';
import MapCoordinates from './MapCoordinates';
import { colors } from './ui';
import { validPoint } from './sessionRules';

const sriLanka = { latitude: 7.83, longitude: 80.73, latitudeDelta: 5.0, longitudeDelta: 4.0 };
export default function PickupMap(props) {
  if (Platform.OS === 'android' && !isRunningInExpoGo() && !Constants.expoConfig?.extra?.androidMapsConfigured) {
    return <MapCoordinates {...props} />;
  }
  return <NativeMap {...props} />;
}

function NativeMap({ point, onPick, peer }) {
  const map = useRef(null);
  const [ready, setReady] = useState(false);
  const lat = point?.latitude;
  const lng = point?.longitude;
  const peerLat = peer?.latitude;
  const peerLng = peer?.longitude;
  useEffect(() => {
    if (!ready || !validPoint({ latitude: lat, longitude: lng })) return;
    const target = { latitude: lat, longitude: lng };
    if (validPoint({ latitude: peerLat, longitude: peerLng })) {
      map.current?.fitToCoordinates([target, { latitude: peerLat, longitude: peerLng }],
        { edgePadding: { top: 40, left: 40, right: 40, bottom: 40 }, animated: false });
    } else {
      map.current?.animateToRegion({ ...target, latitudeDelta: 0.025, longitudeDelta: 0.025 }, 250);
    }
  }, [lat, lng, peerLat, peerLng, ready]);
  return <View style={styles.frame}>
    <MapView ref={map} style={StyleSheet.absoluteFill} initialRegion={sriLanka} onMapReady={() => setReady(true)}
      showsUserLocation={false} showsMyLocationButton={false} toolbarEnabled={false} rotateEnabled={false}
      accessibilityLabel={onPick ? 'Map. Tap to choose a pickup point, or use the coordinate fields.' : 'Job pickup map'}
      onPress={onPick ? event => onPick(event.nativeEvent.coordinate) : undefined}>
      {validPoint(point) && <Marker coordinate={point} title="Pickup" pinColor={colors.brand} />}
      {validPoint(peer) && <Marker coordinate={peer} title="Live location" pinColor="#B45E35" />}
    </MapView>
  </View>;
}
const styles = StyleSheet.create({ frame: { height: 210, overflow: 'hidden', borderRadius: 8, backgroundColor: '#E2E8DE' } });
