import React, { useState } from 'react';
import { Button, Heading, Notice, Panel, Body } from '../ui';
import { Options, SectionLabel } from './controls';
import { services, symptomGroups } from './journey';

export function Symptoms({ symptoms, onChange, onPredict, onManual, busy, error }) {
  return <>
    <Heading>What do you notice?</Heading>
    <Body>Select any symptoms you can observe.</Body>
    {symptomGroups.map(([title, options]) => <Panel key={title}>
      <SectionLabel>{title}</SectionLabel>
      <Options multiple value={symptoms} options={options} disabled={busy} onChange={onChange} />
    </Panel>)}
    {error ? <Notice error>{error}</Notice> : null}
    <Button title={busy ? 'Checking symptoms…' : 'Check symptoms'} onPress={onPredict} disabled={!symptoms.length || busy} />
    <Button title="Choose a service manually" variant="secondary" onPress={onManual} disabled={busy} />
  </>;
}

export function ServiceSelection({ vehicle, prediction, unavailable, category, onChange, onContinue }) {
  const [expanded, setExpanded] = useState(false);
  return <>
    <Heading>Choose a service</Heading>
    {vehicle.type === 'tuk_tuk' ? <Body>Choose the roadside service or towing you need for your tuk-tuk.</Body> : null}
    {unavailable ? <Notice error>Symptom checking is unavailable. Choose a service below or select towing.</Notice> : null}
    {prediction ? <Panel>
      <Body>Suggested service</Body>
      <SectionLabel>{services[prediction.category] || prediction.category}</SectionLabel>
      <Body>{Math.round(prediction.confidence * 100)}% confidence · {prediction.uncertain ? 'Low confidence' : 'Model suggestion'}</Body>
      {prediction.uncertain ? <Body>The model is unsure. Select the service you want to request.</Body> : null}
      <Body>{prediction.disclaimer || 'Use this as a guide. A provider can assess the vehicle.'}</Body>
      <Body>Model {prediction.modelVersion}</Body>
      <Button title={expanded ? 'Hide probabilities' : 'View category probabilities'} variant="quiet" onPress={() => setExpanded(!expanded)} />
      {expanded ? Object.entries(prediction.probabilities || {}).sort((a, b) => b[1] - a[1]).map(([key, probability]) =>
        <Body key={key}>{services[key] || key} · {Math.round(probability * 100)}%</Body>) : null}
    </Panel> : null}
    <Panel>
      <SectionLabel>Service needed</SectionLabel>
      <Options options={services} value={category} onChange={onChange} />
    </Panel>
    <Button title="Choose pickup point" disabled={!category} onPress={onContinue} />
  </>;
}
