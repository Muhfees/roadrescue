import React, { useState } from 'react';
import { Button, Field, Panel, Body, Heading, Notice } from '../ui';
import Tracking from '../Tracking';
import { Candidates, findProviders } from './Discovery';
import { idOf, isTerminal, services, states } from './journey';
import { Options, SectionLabel, useAction } from './controls';

function Rating({ request, submit, busy }) {
  const [value, setValue] = useState('');
  const [comment, setComment] = useState('');
  if (request.rating) return <Panel>
    <SectionLabel>Your rating · {request.rating.score}/5</SectionLabel>
    {request.rating.comment ? <Body>{request.rating.comment}</Body> : null}
  </Panel>;
  return <Panel>
    <SectionLabel>Rate the service</SectionLabel>
    <Body>Choose a score from 1 (poor) to 5 (excellent).</Body>
    <Options options={{ 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' }} value={value} onChange={setValue} />
    <Field label="Comment (optional)" value={comment} onChangeText={setComment} multiline maxLength={500} />
    <Button title="Submit rating" disabled={!value || busy} onPress={() => submit(Number(value), comment.trim())} />
  </Panel>;
}

export default function RequestDetail({ api, socket, request, requests, onOpen, onBack, onRefresh, notice }) {
  const [matches, setMatches] = useState(null);
  const [action, setAction] = useState('');
  const [reason, setReason] = useState('');
  const { busy, error, run, setError } = useAction();
  const id = idOf(request);
  const endpoint = '/requests/' + id;
  const { state, selectedCategory, version } = request;
  const active = !isTerminal(state);
  const parent = requests.find(r => idOf(r) === idOf(request.parentRequestId));
  const child = request.linkedTow || requests.find(r => idOf(r.parentRequestId) === id);
  const canTow = selectedCategory !== 'towing' && ['searching', 'arrived', 'in_service'].includes(state);
  const closeParent = state === 'awaiting_tow' && !request.assignedProviderId && child?.state === 'completed';
  const point = request.pickupLocation || request.searchPoint;
  function changeAction(next) { setAction(next); setReason(''); setError(''); }

  function mutate(path, method, body) {
    return run(async () => {
      try {
        await api(endpoint + path, { method, body });
        changeAction(''); setMatches(null);
      } finally { onRefresh(); }
    });
  }
  function discover() {
    run(async () => {
      const candidates = await findProviders(api, idOf(request.vehicleId), selectedCategory, point, request.searchRadiusKm || 25);
      setMatches(candidates);
    });
  }
  return <>
    <Button title="Back to requests" variant="quiet" onPress={onBack} />
    <Heading>{services[selectedCategory] || 'Roadside assistance'}</Heading>
    <Panel>
      <SectionLabel>{states[state]}</SectionLabel>
      {state === 'offered' ? <Body>Your chosen provider has been asked to help. This request updates when they respond or the offer expires.</Body> : null}
      {request.assignedProvider?.displayName ? <Body>Provider · {request.assignedProvider.displayName}</Body> : null}
      {request.cancellationReason ? <Body>{request.cancellationReason}</Body> : null}
      <Body>Request #{String(id).slice(-6).toUpperCase()}</Body>
      <Button title="Refresh status" variant="quiet" disabled={busy} onPress={onRefresh} />
    </Panel>
    {notice ? <Notice>{notice}</Notice> : null}
    {error ? <Notice error>{error}</Notice> : null}
    {state === 'searching' && matches === null ?
      <Button title={busy ? 'Finding providers…' : 'Find available providers'} onPress={discover} disabled={busy} /> : null}
    {state === 'searching' && matches !== null ? <Candidates candidates={matches} category={selectedCategory} busy={busy}
      onSelect={providerId => mutate('/offers', 'POST', { providerId })} onRetry={discover}
      onTow={canTow ? () => { setMatches(null); changeAction('tow'); } : null} /> : null}
    {(parent || request.parentRequestId) ? <Panel>
      <SectionLabel>Original roadside request</SectionLabel>
      {parent ? <Body>{states[parent.state]}</Body> : null}
      <Button title="View original request" variant="secondary" onPress={() => onOpen(idOf(request.parentRequestId))} />
    </Panel> : null}
    {child ? <Panel>
      <SectionLabel>Linked tow request</SectionLabel>
      <Body>{states[child.state]}</Body>
      <Button title="View tow request" variant="secondary" onPress={() => onOpen(idOf(child))} />
    </Panel> : null}
    {active && request.assignedProviderId ? <Tracking request={request} role="traveler" api={api} socket={socket} onRefresh={onRefresh} /> : null}
    {request.history?.length ? <Panel>
      <SectionLabel>Request history</SectionLabel>
      {request.history.map(event => <Body key={idOf(event) || event.version}>
        {states[event.state]} · {new Date(event.occurredAt).toLocaleString()}
      </Body>)}
    </Panel> : null}
    {state === 'completed' && request.assignedProviderId ? <Rating request={request} busy={busy}
      submit={(score, comment) => mutate('/ratings', 'POST', { score, comment })} /> : null}
    {closeParent ? <Button title="Close original request" disabled={busy}
      onPress={() => mutate('/status', 'PUT', { targetState: 'completed', expectedVersion: version })} /> : null}
    {canTow && action !== 'tow' ? <Button title="Request towing instead" variant="secondary" disabled={busy} onPress={() => changeAction('tow')} /> : null}
    {active && action !== 'cancel' ? <Button title="Cancel request" variant="quiet" disabled={busy} onPress={() => changeAction('cancel')} /> : null}
    {active && (action === 'cancel' || (action === 'tow' && canTow)) ? <Panel>
      <SectionLabel>{action === 'tow' ? 'Request a linked tow' : 'Cancel this request?'}</SectionLabel>
      <Body>{action === 'tow' ? 'You can choose a towing provider after the linked request is created.' :
        child || parent ? 'Only this request will be cancelled. The linked request has its own status.' : 'Your provider search or service will end.'}</Body>
      <Field label="Reason" multiline maxLength={300} value={reason} onChangeText={setReason} />
      <Button title={action === 'tow' ? 'Create tow request' : 'Confirm cancellation'}
        variant={action === 'tow' ? 'primary' : 'danger'} disabled={busy || !reason.trim()}
        onPress={() => action === 'tow' ? mutate('/tow-escalations', 'POST', { expectedVersion: version, reason: reason.trim() })
          : mutate('/status', 'PUT', { expectedVersion: version, targetState: 'cancelled', reason: reason.trim() })} />
      <Button title="Go back" variant="quiet" disabled={busy} onPress={() => changeAction('')} />
    </Panel> : null}
  </>;
}
