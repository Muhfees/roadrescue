import React, { useState } from 'react';
import { Button, Field, Heading, Notice, Panel, Body } from '../ui';
import { ageGroups, idOf, vehicleName, vehicleTypes } from './journey';
import { Options, SectionLabel, useAction } from './controls';

const newVehicle = { type: 'car', make: '', model: '', ageGroup: 'unknown' };

export default function Garage({ api, vehicles, onSaved, onRemoved, onUse }) {
  const [editor, edit] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const { busy, error, run, setError } = useAction();
  function open(vehicle) {
    setError('');
    setConfirm(false);
    edit(vehicle ? { ...newVehicle, ...vehicle } : { ...newVehicle });
  }
  function update(key, value) { edit(current => ({ ...current, [key]: value })); }
  if (editor) {
    const id = idOf(editor);
    return <>
      <Heading>{id ? 'Edit vehicle' : 'Add a vehicle'}</Heading>
      <Panel>
        <SectionLabel>Vehicle type</SectionLabel>
        <Options options={vehicleTypes} value={editor.type} onChange={type => update('type', type)} />
        <Field label="Make (optional)" maxLength={80} value={editor.make} onChangeText={v => update('make', v)} />
        <Field label="Model (optional)" maxLength={80} value={editor.model} onChangeText={v => update('model', v)} />
        <SectionLabel>Vehicle age</SectionLabel>
        <Options options={ageGroups} value={editor.ageGroup} onChange={v => update('ageGroup', v)} />
      </Panel>
      {error ? <Notice error>{error}</Notice> : null}
      <Button title={busy ? 'Saving…' : 'Save vehicle'} disabled={busy} onPress={() => run(async () => {
        const { type, make, model, ageGroup } = editor;
        const saved = await api(id ? '/vehicles/' + id : '/vehicles', {
          method: id ? 'PUT' : 'POST', body: { type, make: make.trim(), model: model.trim(), ageGroup },
        });
        onSaved(saved);
        edit(null);
      })} />
      <Button title="Back to garage" variant="quiet" disabled={busy} onPress={() => edit(null)} />
      {id && !confirm ? <Button variant="quiet" title="Remove vehicle" disabled={busy} onPress={() => setConfirm(true)} /> : null}
      {confirm ? <Panel>
        <SectionLabel>Remove {vehicleName(editor)}?</SectionLabel>
        <Body>Your previous requests will stay in your history.</Body>
        <Button variant="danger" title="Confirm removal" disabled={busy} onPress={() => run(async () => {
          await api('/vehicles/' + id, { method: 'DELETE' });
          onRemoved(id); edit(null); setConfirm(false);
        })} />
        <Button title="Keep vehicle" variant="quiet" disabled={busy} onPress={() => setConfirm(false)} />
      </Panel> : null}
    </>;
  }
  return <>
    <Heading>My garage</Heading>
    {vehicles.length === 0 ? <Body>Add the vehicle you need assistance with.</Body> : null}
    {vehicles.map(v => <Panel key={idOf(v)}>
      <SectionLabel>{vehicleName(v)}</SectionLabel>
      <Body>{vehicleTypes[v.type]} · {ageGroups[v.ageGroup] || 'Age unknown'}</Body>
      <Button title="Get assistance" onPress={() => onUse(v)} />
      <Button title="Edit vehicle" variant="quiet" onPress={() => open(v)} />
    </Panel>)}
    <Button title="Add a vehicle" variant={vehicles.length ? 'secondary' : 'primary'} onPress={() => open(null)} />
  </>;
}
