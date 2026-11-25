import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import PickupMap from './PickupMap';
import { Body, Button, Heading, Notice, Panel } from './ui';
import { isTrackable, validPoint } from './sessionRules';
import { createLocationFeed } from './locationFeed';

export default function Tracking(props) {
  const id = props.request?._id || props.request?.id;
  return isTrackable(props.request) && id ? <LiveJob key={id} {...props} id={id} /> : null;
}

function LiveJob({ request, id, role, api, socket, onRefresh }) {
  const other = role === 'traveler' ? 'provider' : 'traveler';
  const ownConsent = Boolean(request.shareLiveLocation?.[role]);
  const peerConsent = Boolean(request.shareLiveLocation?.[other]);
  const [sharing, setSharing] = useState(false);
  const [peer, setPeer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const feed = useRef(null);
  if (!feed.current) feed.current = createLocationFeed();
  const sequence = useRef(0);
  const locked = useRef(false);
  const peerClock = useRef(0);
  const peerTimer = useRef(null);
  const mounted = useRef(true);
  const stop = useCallback(() => {
    sequence.current++;
    feed.current.stop();
    if (mounted.current) setSharing(false);
  }, []);
  const clearPeer = useCallback(() => {
    clearTimeout(peerTimer.current);
    if (mounted.current) setPeer(null);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stop(); clearPeer(); };
  }, [stop, clearPeer]);

  useEffect(() => { if (!ownConsent) stop(); }, [ownConsent, stop]);
  useEffect(() => { if (!peerConsent) clearPeer(); }, [peerConsent, clearPeer]);

  useEffect(() => {
    if (!socket) return;
    const join = () => socket.emit('join.request', { requestId: id });
    const pause = () => { stop(); clearPeer(); };
    const update = event => {
      const time = Date.parse(event.timestamp);
      if (String(event.requestId) !== String(id) || event.senderRole !== other ||
          !validPoint(event) || !Number.isFinite(time) || time <= peerClock.current ||
          AppState.currentState !== 'active') return;
      peerClock.current = time;
      clearPeer();
      setPeer({ latitude: event.latitude, longitude: event.longitude });
      peerTimer.current = setTimeout(clearPeer, 45000);
    };
    const stopped = event => {
      if (String(event.requestId) !== String(id)) return;
      if (!event.senderRole || event.senderRole === role) stop();
      if (!event.senderRole || event.senderRole === other) {
        peerClock.current = Math.max(peerClock.current, Date.parse(event.occurredAt) || 0);
        clearPeer();
      }
    };
    if (socket.connected) join();
    socket.on('connect', join).on('disconnect', pause).on('location.updated', update).on('location.stopped', stopped);
    const state = AppState.addEventListener('change', next => { if (next !== 'active') pause(); });
    return () => {
      state.remove();
      socket.off('connect', join).off('disconnect', pause).off('location.updated', update).off('location.stopped', stopped);
      if (socket.connected) socket.emit('leave.request', { requestId: id });
      pause();
    };
  }, [id, role, other, socket, stop, clearPeer]);

  async function change(enabled) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    stop();
    const attempt = sequence.current;
    const current = () => mounted.current && sequence.current === attempt && socket?.connected && AppState.currentState === 'active';
    try {
      if (enabled) {
        if (!socket?.connected) throw new Error('Reconnect to share your location. Pickup and job status are still available.');
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) throw new Error('Location permission is off. You can still use pickup and job status.');
        if (!current()) return;
      }
      await api('/requests/' + id + '/location-consent', { method: 'PUT', body: { shareLiveLocation: enabled } });
      if (enabled && current()) {
        await feed.current.start(callback => Location.watchPositionAsync({
          accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 10
        }, fix => callback(fix.coords)), coords => {
          if (current()) socket.volatile.emit('location.update', {
            requestId: id, latitude: coords.latitude, longitude: coords.longitude, timestamp: new Date().toISOString()
          });
        });
        if (current()) setSharing(true);
      }
    } catch (err) {
      stop();
      if (mounted.current) setMessage(err.message);
    } finally {
      locked.current = false;
      if (mounted.current) { setBusy(false); onRefresh?.(); }
    }
  }
  return <Panel>
    <Heading>Job location</Heading>
    <PickupMap point={request.pickupLocation || request.searchPoint} peer={peerConsent ? peer : null} />
    <Body>{peerConsent && peer ? 'Showing the ' + other + '’s live position.' : 'Showing the confirmed pickup.'}</Body>
    <Body>{sharing ? 'Your location is shared while this job is open on screen.' :
      'Your live location is off on this device. You can share it with the ' + other + ' for this job.'}</Body>
    {message ? <Notice error>{message}</Notice> : null}
    {!sharing && <Button title={busy ? 'Updating…' : 'Share my location'} variant="secondary" disabled={busy} onPress={() => change(true)} />}
    {(sharing || ownConsent) && <Button title="Withdraw location consent" variant="secondary" disabled={busy} onPress={() => change(false)} />}
  </Panel>;
}
