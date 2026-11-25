import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Body, Button, colors, Heading, Notice, Panel, Tabs } from '../ui';
import { idOf, isTerminal, services, vehicleTypes } from '../traveler/journey';
import { offerSecondsLeft, stateLabels } from './providerModel';
import { ToggleRow } from './ProfileForm';

const availability = [
  { key: 'online', label: 'Online' },
  { key: 'busy', label: 'Busy' },
  { key: 'offline', label: 'Offline' },
];

function discoveryStatus(profile) {
  if (profile.approvalStatus === 'suspended') return 'Your profile is suspended. New offers are paused.';
  if (profile.approvalStatus !== 'approved') return 'Your profile is awaiting approval.';
  if (!profile.serviceLocationConsent) return 'Discovery is off. Turn it on to receive nearby offers.';
  if (profile.status !== 'online') return 'Set your availability to Online to receive nearby offers.';
  if (profile.activeJobs >= profile.workloadLimit) return 'Your job limit is full.';
  return 'Available for nearby requests.';
}

function OfferCard({ offer, busy, available, onDecision }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = offerSecondsLeft(offer.expiresAt, now);
  return (
    <Panel style={styles.offer}>
      <Text style={styles.title}>{services[offer.selectedCategory] || 'Roadside assistance'}</Text>
      <Body>{vehicleTypes[offer.vehicleType] || 'Vehicle'} · {seconds ? `Reply within ${seconds}s` : 'Offer expired'}</Body>
      <Button title="Accept offer" disabled={busy || !seconds || !available} onPress={() => onDecision(offer, 'accept')} />
      <Button title="Decline offer" variant="secondary" disabled={busy || !seconds} onPress={() => onDecision(offer, 'reject')} />
    </Panel>
  );
}

function JobRow({ job, onOpen }) {
  const id = idOf(job);
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen(id)}
      accessibilityLabel={`${services[job.selectedCategory]}, job ${id.slice(-6)}, ${stateLabels[job.state]}`}
      style={({ pressed }) => [styles.job, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <Text style={styles.jobTitle}>{services[job.selectedCategory]}</Text>
        <Body>{stateLabels[job.state]} · #{id.slice(-6).toUpperCase()}</Body>
      </View>
      <Text style={styles.chevron} accessibilityElementsHidden importantForAccessibility="no">›</Text>
    </Pressable>
  );
}

export default function Dispatch({ profile, offers, jobs, error, busy, loading, onRefresh, onEdit, onOpen,
  onStatus, onConsent, onDecision }) {
  const [list, setList] = useState('active');
  const rows = jobs.filter(job => list === 'history' ? isTerminal(job.state) : !isTerminal(job.state));
  const available = profile?.approvalStatus === 'approved' && profile.status === 'online'
    && profile.serviceLocationConsent && profile.activeJobs < profile.workloadLimit;
  return (
    <View style={styles.stack}>
      <Heading>Dispatch</Heading>
      {!!error && <Notice error>{error}</Notice>}
      {profile ? <>
        <Panel>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.title}>{profile.displayName}</Text>
              <Body>{profile.activeJobs} of {profile.workloadLimit} active jobs</Body>
            </View>
            <Button title="Edit profile" variant="quiet" onPress={onEdit} disabled={busy} />
          </View>
          <Text style={styles.label}>Availability</Text>
          <Tabs items={availability} value={profile.status} onChange={status => {
            if (!busy && profile.status !== status) onStatus(status);
          }} />
          <ToggleRow label="Allow service-area discovery" value={profile.serviceLocationConsent} onChange={onConsent} disabled={busy} />
          <Body>{discoveryStatus(profile)}</Body>
        </Panel>
        <Heading>Incoming offers</Heading>
        {offers.length ? offers.map(offer => <OfferCard key={idOf(offer)} offer={offer} busy={busy}
          available={available} onDecision={onDecision} />) : <Body>No pending offers.</Body>}
        <Heading>Your jobs</Heading>
        <Tabs items={[{ key: 'active', label: 'Active jobs' }, { key: 'history', label: 'History' }]}
          value={list} onChange={setList} />
        {rows.length ? <Panel>{rows.map(job => <JobRow key={idOf(job)} job={job} onOpen={onOpen} />)}</Panel>
          : <Body>{list === 'active' ? 'Accepted jobs appear here.' : 'Completed and cancelled jobs appear here.'}</Body>}
      </> : profile === null ? (
        <Panel>
          <Text style={styles.title}>Create your service profile</Text>
          <Body>Add the vehicles you service, your capabilities and the area you cover.</Body>
          <Button title="Set up profile" onPress={onEdit} />
        </Panel>
      ) : loading && <Body>Loading dispatch…</Body>}
      <Button title={loading ? 'Refreshing…' : 'Refresh dispatch'} variant="quiet" disabled={loading || busy} onPress={onRefresh} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  job: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, minHeight: 54,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  jobTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  pressed: { opacity: 0.65 },
  chevron: { fontSize: 24, color: colors.muted },
  title: { color: colors.ink, fontWeight: '700', fontSize: 20 },
  label: { color: colors.ink, fontWeight: '600', fontSize: 15 },
  offer: { borderLeftWidth: 4, borderLeftColor: colors.brand },
});
