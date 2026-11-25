import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Body, Button, colors, Field, Heading, Notice, Panel } from '../ui';
import { services, vehicleTypes } from '../traveler/journey';
import { profileFields, profilePayload } from './providerModel';

function ChoiceGroup({ label, options, selected, onChange }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {Object.entries(options).map(([value, title]) => {
          const checked = selected.includes(value);
          return (
            <Pressable key={value} accessibilityRole="checkbox" accessibilityLabel={title}
              accessibilityState={{ checked }} style={[styles.choice, checked && styles.chosen]}
              onPress={() => onChange(checked ? selected.filter(item => item !== value) : [...selected, value])}>
              <Text style={[styles.choiceLabel, checked && styles.chosenLabel]}>{checked ? '✓ ' : ''}{title}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ToggleRow({ label, value, onChange, disabled }) {
  return (
    <View style={styles.toggle}>
      <Text style={[styles.label, styles.flex]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled}
        trackColor={{ true: colors.brand }} />
    </View>
  );
}

const specialties = Object.fromEntries(Object.entries(services).filter(([category]) => category !== 'towing'));

export default function ProfileForm({ profile, user, onSave, onBack, busy, error }) {
  const [fields, setFields] = useState(() => profileFields(profile, user));
  const [invalid, setInvalid] = useState('');
  function change(key, value) {
    setInvalid('');
    setFields(previous => ({ ...previous, [key]: value }));
  }
  function submit() {
    try {
      const payload = profilePayload({
        ...fields, serviceLocationConsent: profile?.serviceLocationConsent ?? fields.serviceLocationConsent,
      });
      onSave(payload);
    } catch (err) {
      setInvalid(err.message);
    }
  }
  return (
    <View style={styles.form}>
      <Heading>{profile ? 'Edit service profile' : 'Set up your service profile'}</Heading>
      <Body>Your profile helps travelers find a provider for their vehicle. New providers need approval before receiving offers.</Body>
      <Panel>
        <Field label="Service name" value={fields.displayName} maxLength={100}
          onChangeText={value => change('displayName', value)} />
        <ChoiceGroup label="Vehicles serviced" options={vehicleTypes} selected={fields.vehicleTypes}
          onChange={value => change('vehicleTypes', value)} />
        <ChoiceGroup label="Specialties" options={specialties} selected={fields.specialties}
          onChange={value => change('specialties', value)} />
        <ToggleRow label="Equipped for towing" value={fields.towing} onChange={value => change('towing', value)} />
        <Field label="Equipment (comma-separated)" placeholder="Wheel lift, jump starter" value={fields.equipment}
          onChangeText={value => change('equipment', value)} />
      </Panel>
      <Panel>
        <Heading>Service area</Heading>
        <Body>Enter the coordinates of your service base. Discovery uses this fixed point to match nearby requests.</Body>
        <Field label="Base latitude" placeholder="6.9271" value={fields.latitude}
          keyboardType="numbers-and-punctuation" onChangeText={value => change('latitude', value)} />
        <Field label="Base longitude" placeholder="79.8612" value={fields.longitude}
          keyboardType="numbers-and-punctuation" onChangeText={value => change('longitude', value)} />
        <Field label="Service radius (km)" value={fields.serviceRadiusKm} keyboardType="decimal-pad"
          onChangeText={value => change('serviceRadiusKm', value)} />
        {!profile && <ToggleRow label="Use my service base for discovery" value={fields.serviceLocationConsent}
          onChange={value => change('serviceLocationConsent', value)} />}
      </Panel>
      <Panel>
        <Field label="Maximum active jobs" value={fields.workloadLimit} keyboardType="number-pad"
          onChangeText={value => change('workloadLimit', value)} />
        <Field label="Estimated callout fee (optional)" value={fields.approximatePrice} keyboardType="decimal-pad"
          onChangeText={value => change('approximatePrice', value)} />
        {!!fields.approximatePrice && <Field label="Fee currency" value={fields.currency} maxLength={3}
          autoCapitalize="characters" onChangeText={value => change('currency', value)} />}
      </Panel>
      {!!(invalid || error) && <Notice error>{invalid || error}</Notice>}
      <Button title={busy ? 'Saving…' : 'Save service profile'} disabled={busy} onPress={submit} />
      <Button title="Back to dispatch" variant="quiet" disabled={busy} onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  section: { gap: 8, marginVertical: 4 },
  label: { color: colors.ink, fontWeight: '600', fontSize: 15 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, justifyContent: 'center',
    borderColor: colors.line, borderWidth: 1, borderRadius: 8,
  },
  chosen: { backgroundColor: colors.brand, borderColor: colors.brand },
  choiceLabel: { fontSize: 14, color: colors.ink },
  chosenLabel: { color: 'white', fontWeight: '600' },
  toggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
});
