import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Body, Button, colors, Field, Heading, Notice, Panel } from '../ui';
import Tracking from '../Tracking';
import { idOf, isTerminal, pickupPoint, services, symptomGroups, vehicleTypes } from '../traveler/journey';
import { nextJobStep, stateLabels } from './providerModel';

const symptomLabels = Object.assign({}, ...symptomGroups.map(([, labels]) => labels));

export default function JobDetail({ job, api, socket, busy, error, mutate, onBack, onRefresh }) {
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [mapError, setMapError] = useState('');
  const stage = nextJobStep(job);
  const terminal = isTerminal(job.state);
  const canEscalate = !job.towingRequired && job.selectedCategory !== 'towing' && ['arrived', 'in_service'].includes(job.state);
  const point = pickupPoint(job.pickupLocation?.latitude, job.pickupLocation?.longitude);
  const id = idOf(job);

  function transition(targetState, note) {
    return api(`/requests/${id}/status`, {
      method: 'PUT', body: { targetState, expectedVersion: job.version, ...(note && { reason: note }) },
    });
  }
  function resetReason() {
    setAction(null);
    setReason('');
  }
  function confirmAction() {
    const note = reason.trim();
    if (!note) return;
    mutate(() => action === 'tow'
      ? api(`/requests/${id}/tow-escalations`, { method: 'POST', body: { expectedVersion: job.version, reason: note } })
      : transition('cancelled', note), resetReason);
  }
  async function navigate() {
    try {
      setMapError('');
      const destination = encodeURIComponent(`${point.latitude},${point.longitude}`);
      await Linking.openURL(`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${destination}`);
    } catch {
      setMapError('Maps could not open. Use the pickup coordinates in your navigation app.');
    }
  }

  const showReason = !terminal && (action === 'cancel' || (action === 'tow' && canEscalate));
  return (
    <View style={styles.stack}>
      <Button title="Back to dispatch" variant="quiet" onPress={onBack} disabled={busy} />
      <Heading>{services[job.selectedCategory] || 'Roadside service'}</Heading>
      <Panel>
        <Text style={styles.status}>{stateLabels[job.state] || job.state}</Text>
        <Body>Job #{id.slice(-6).toUpperCase()}</Body>
        {!!job.vehicle && <Body>{[vehicleTypes[job.vehicle.type], job.vehicle.make, job.vehicle.model].filter(Boolean).join(' · ')}</Body>}
        {!!job.symptoms?.length && <Body>Reported symptoms: {job.symptoms.map(code => symptomLabels[code] || code.replaceAll('_', ' ')).join(', ')}</Body>}
        {!!job.parentRequestId && <Body>Original job #{idOf(job.parentRequestId).slice(-6).toUpperCase()}</Body>}
        {!!job.linkedTow && <Body>Towing job #{idOf(job.linkedTow).slice(-6).toUpperCase()} · {stateLabels[job.linkedTow.state]}</Body>}
        {job.state === 'awaiting_tow' && job.linkedTow?.state !== 'completed' &&
          <Body>The original job stays open while the traveler arranges towing.</Body>}
        {job.state === 'cancelled' && !!job.cancellationReason && <Body>Reason: {job.cancellationReason}</Body>}
        {!!stage && !showReason && <Button title={stage.label} disabled={busy} onPress={() => mutate(() => transition(stage.state))} />}
      </Panel>
      {!terminal && (
        <Panel>
          <Heading>Traveler pickup</Heading>
          {point ? <>
            <Text selectable style={styles.point}>{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</Text>
            <Button title="Navigate to pickup" variant="secondary" onPress={navigate} />
          </> : <Body>Pickup coordinates are unavailable.</Body>}
          {!!mapError && <Notice error>{mapError}</Notice>}
        </Panel>
      )}
      {!terminal && <Tracking request={job} role="provider" api={api} socket={socket} onRefresh={onRefresh} />}
      {showReason ? (
        <Panel>
          <Heading>{action === 'tow' ? 'Arrange towing' : 'Cancel this job?'}</Heading>
          <Body>{action === 'tow'
            ? 'This opens a linked towing request. The traveler can then choose a towing provider.'
            : 'The traveler will see the cancellation and the reason you give.'}</Body>
          <Field label={action === 'tow' ? 'Why is towing needed?' : 'Cancellation reason'} value={reason}
            onChangeText={setReason} maxLength={500} multiline />
          <Button title={action === 'tow' ? 'Request towing' : 'Confirm cancellation'}
            variant={action === 'tow' ? 'primary' : 'danger'} disabled={busy || !reason.trim()} onPress={confirmAction} />
          <Button title="Keep current job" variant="quiet" disabled={busy} onPress={resetReason} />
        </Panel>
      ) : !terminal && (
        <View style={styles.stack}>
          {canEscalate && <Button title="Escalate to towing" variant="secondary" disabled={busy} onPress={() => setAction('tow')} />}
          <Button title="Cancel job" variant="quiet" disabled={busy} onPress={() => setAction('cancel')} />
        </View>
      )}
      {!!error && <Notice error>{error}</Notice>}
      <Button title="Refresh job" variant="quiet" disabled={busy} onPress={onRefresh} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  status: { fontWeight: '700', fontSize: 21, color: colors.ink },
  point: { color: colors.muted, fontSize: 16, fontVariant: ['tabular-nums'] },
});
