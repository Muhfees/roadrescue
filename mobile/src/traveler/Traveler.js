import React, { useCallback, useEffect, useState } from 'react';
import { Body, Button, Heading, Notice, Panel, Tabs } from '../ui';
import { Options, SectionLabel } from './controls';
import { idOf, isTerminal, services, states, vehicleName, vehicleTypes } from './journey';
import Garage from './Garage';
import Booking from './Booking';
import RequestDetail from './RequestDetail';

const tabs = [
  { key: 'assist', label: 'Assistance' }, { key: 'requests', label: 'Requests' }, { key: 'garage', label: 'Garage' },
];

function RequestCard({ request, open }) {
  return <Panel>
    <SectionLabel>{services[request.selectedCategory] || 'Roadside assistance'}</SectionLabel>
    <Body>{states[request.state]} · {new Date(request.createdAt).toLocaleDateString()}</Body>
    <Button title="View request" variant="secondary" onPress={() => open(idOf(request))} />
  </Panel>;
}

export default function Traveler({ api, refreshKey, socket }) {
  const [tab, setTab] = useState('assist');
  const [vehicles, setVehicles] = useState(null);
  const [requests, setRequests] = useState(null);
  const [vehicleId, selectVehicle] = useState(null);
  const [booking, setBooking] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');
  const refresh = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    let current = true;
    Promise.all([api('/vehicles'), api('/requests')]).then(([garage, jobs]) => {
      if (!current) return;
      setVehicles(garage); setRequests(jobs); setError('');
    }).catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [api, refreshKey, revision]);

  useEffect(() => {
    if (!detailId) return;
    let current = true;
    api('/requests/' + detailId).then(result => {
      if (!current) return;
      setDetail(result); setDetailError('');
    }).catch(err => { if (current) setDetailError(err.message); });
    return () => { current = false; };
  }, [api, detailId, refreshKey, revision]);

  function go(destination = 'assist') {
    setBooking(null); setDetailId(null); setDetail(null); setDetailError(''); setNotice(''); setTab(destination);
    refresh();
  }
  function open(id, message = '') {
    setBooking(null); setTab('requests'); setNotice(message); setDetailId(id); setDetail(null); setDetailError('');
    refresh();
  }
  const selected = vehicles?.find(v => idOf(v) === vehicleId) || vehicles?.[0];
  const activeRequests = (requests || []).filter(r => !isTerminal(r.state));
  const cached = requests?.find(r => idOf(r) === detailId);
  const shown = detail && idOf(detail) === detailId && (!cached || detail.version >= cached.version) ? detail : cached;
  function start(vehicle, towing = false) {
    selectVehicle(idOf(vehicle)); setBooking({ vehicle, towing }); setTab('assist');
  }
  return <>
    <Tabs items={tabs} value={tab} onChange={go} />
    {error || detailError ? <Panel>
      <Notice error>{detailError || error}</Notice>
      <Button title="Try again" variant="secondary" onPress={refresh} />
    </Panel> : null}
    {tab === 'assist' && !booking ? <>
      <Heading>Roadside assistance</Heading>
      {activeRequests.length ? <>
        <SectionLabel>In progress</SectionLabel>
        {activeRequests.map(r => <RequestCard key={idOf(r)} request={r} open={open} />)}
      </> : null}
      {vehicles === null ? !error && <Body>Loading your vehicles…</Body> : selected ? <Panel>
        <SectionLabel>Which vehicle needs help?</SectionLabel>
        <Options options={Object.fromEntries(vehicles.map(v => [idOf(v), vehicleName(v)]))} value={idOf(selected)} onChange={selectVehicle} />
        <Body>{vehicleTypes[selected.type]} · {selected.type === 'tuk_tuk' ? 'Choose a service or towing.' : 'Describe a symptom or choose a service.'}</Body>
        <Button title="Get roadside help" onPress={() => start(selected)} />
        <Button title="Request towing" variant="secondary" onPress={() => start(selected, true)} />
      </Panel> : <Panel>
        <SectionLabel>Add your first vehicle</SectionLabel>
        <Body>Choose your car, motorcycle or tuk-tuk so we can find a provider who works on it.</Body>
        <Button title="Open my garage" onPress={() => go('garage')} />
      </Panel>}
    </> : null}
    {tab === 'assist' && booking ? <Booking api={api} {...booking} onOpen={open} onExit={go} /> : null}
    {tab === 'garage' && vehicles !== null ? <Garage api={api} vehicles={vehicles} onUse={start}
      onSaved={v => {
        setVehicles(current => [v, ...current.filter(other => idOf(other) !== idOf(v))]);
        selectVehicle(idOf(v)); refresh();
      }}
      onRemoved={id => { setVehicles(current => current.filter(v => idOf(v) !== id)); refresh(); }} /> : null}
    {tab === 'garage' && vehicles === null && !error ? <Body>Loading your garage…</Body> : null}
    {tab === 'requests' && !detailId ? <>
      <Heading>My requests</Heading>
      {requests === null ? !error && <Body>Loading requests…</Body> :
        requests.length ? requests.map(r => <RequestCard key={idOf(r)} request={r} open={open} />) :
          <Panel>
            <SectionLabel>No requests yet</SectionLabel>
            <Body>Requests for roadside help and towing will appear here.</Body>
            <Button title="Get assistance" onPress={() => go('assist')} />
          </Panel>}
    </> : null}
    {tab === 'requests' && detailId ? shown ? <RequestDetail key={detailId} request={shown} requests={requests || []}
      api={api} socket={socket} onRefresh={refresh} onOpen={open} onBack={() => go('requests')} notice={notice} /> :
      <>
        {!detailError && <Body>Loading request…</Body>}
        <Button title="Back to requests" variant="quiet" onPress={() => go('requests')} />
      </> : null}
  </>;
}
