import React from 'react';
import * as Location from 'expo-location';
import { Button, Body, Field, Heading, Notice, Panel } from '../ui';
import PickupMap from '../PickupMap';
import { SectionLabel, Options, useAction } from './controls';
import { pickupPoint, services } from './journey';

export function Pickup({ latitude, longitude, radius, consent, update, onSearch, busy, error }) {
  const locate = useAction();
  const point = pickupPoint(latitude, longitude);
  const validRadius = Number.isFinite(Number(radius)) && Number(radius) > 0 && Number(radius) <= 100;
  const pick = p => update({ latitude: p.latitude.toFixed(6), longitude: p.longitude.toFixed(6), consent: false });
  return <>
    <Heading>Confirm pickup</Heading>
    <Body>Use your current location or enter the coordinates where your provider should meet you.</Body>
    <PickupMap point={point} onPick={pick} />
    <Button variant="secondary" title={locate.busy ? 'Locating…' : 'Use my current location'} disabled={locate.busy || busy}
      onPress={() => locate.run(async () => {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) throw new Error('Location access is off. Enter your pickup coordinates below.');
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        pick(location.coords);
      })} />
    {locate.error ? <Notice error>{locate.error}</Notice> : null}
    <Panel>
      <Field label="Latitude (−90 to 90)" keyboardType="numbers-and-punctuation" value={latitude}
        onChangeText={v => update({ latitude: v, consent: false })} />
      <Field label="Longitude (−180 to 180)" keyboardType="numbers-and-punctuation" value={longitude}
        onChangeText={v => update({ longitude: v, consent: false })} />
      <Field label="Search radius (1–100 km)" keyboardType="decimal-pad" value={radius} onChangeText={v => update({ radius: v })} />
      <Options multiple options={{ allow: 'Use this pickup point to find providers' }} value={consent ? ['allow'] : []}
        disabled={busy} onChange={() => update({ consent: !consent })} />
    </Panel>
    {error ? <Notice error>{error}</Notice> : null}
    <Button title={busy ? 'Finding providers…' : 'Find nearby providers'} onPress={onSearch} disabled={!point || !validRadius || !consent || busy || locate.busy} />
  </>;
}

export function Candidates({ candidates, category, busy, error, onSelect, onRetry, onTow }) {
  return <>
    <Heading>Nearby providers</Heading>
    <Body>{services[category]} · {candidates.length} {candidates.length === 1 ? 'match' : 'matches'}</Body>
    {error ? <Notice error>{error}</Notice> : null}
    {candidates.length === 0 ? <Panel>
      <SectionLabel>No providers available</SectionLabel>
      <Body>Try again to check availability{onTow ? ' or search for towing.' : '.'}</Body>
      {onTow ? <Button title="Search for towing" variant="secondary" disabled={busy} onPress={onTow} /> : null}
    </Panel> : null}
    {candidates.map(c => {
      const eta = c.etaMinutes ?? c.estimatedArrivalMinutes;
      return <Panel key={c.providerId}>
        <SectionLabel>{c.displayName}</SectionLabel>
        <Body>{eta == null || c.etaSource === 'unavailable' ? 'Arrival estimate unavailable' : 'Estimated arrival · ' + eta + ' min'}
          {c.distanceKm != null ? '  /  ' + c.distanceKm + ' km away' : ''}</Body>
        {c.ratingCount > 0 ? <Body>{c.ratingAverage ?? c.rating} / 5 · {c.ratingCount} ratings</Body> : null}
        {c.approximatePrice != null ? <Body>Approximate price · {c.currency} {c.approximatePrice}</Body> : null}
        <Button title={'Request ' + c.displayName} disabled={busy} onPress={() => onSelect(c.providerId)} />
      </Panel>;
    })}
    {candidates.length ? <Body>Arrival times are estimates based on distance and may change with traffic.</Body> : null}
    <Button title={busy ? 'Please wait…' : 'Refresh matches'} variant="secondary" onPress={onRetry} disabled={busy} />
  </>;
}

export function findProviders(api, vehicleId, category, point, radius) {
  return api('/providers/recommendations', { method: 'POST', body: {
    vehicleId, selectedCategory: category, searchPoint: point, radiusKm: radius, locationConsent: true,
  } }).then(response => response.candidates);
}
