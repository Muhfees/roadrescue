import React, { useRef, useState } from 'react';
import { Button, Body } from '../ui';
import { Candidates, findProviders, Pickup } from './Discovery';
import { Symptoms, ServiceSelection } from './ServiceSelection';
import { buildRequest, dispatchOffer, idOf, initialService, pickupPoint, vehicleName } from './journey';
import { useAction } from './controls';

export default function Booking({ api, vehicle, towing, onOpen, onExit }) {
  const canPredict = vehicle.type !== 'tuk_tuk';
  const [step, setStep] = useState(canPredict && !towing ? 'symptoms' : towing ? 'pickup' : 'service');
  const [symptoms, setSymptoms] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [category, setCategory] = useState(towing ? 'towing' : '');
  const [pickup, setPickup] = useState({ latitude: '', longitude: '', radius: '25', consent: false });
  const [matches, setMatches] = useState([]);
  const attempt = useRef(null);
  const { run, busy, error, setError } = useAction();
  const point = pickupPoint(pickup.latitude, pickup.longitude);

  async function predict() {
    try {
      const result = await api('/predictions', { method: 'POST', body: { vehicleId: idOf(vehicle), symptoms } });
      const fallback = result.modelVersion?.startsWith('fallback-');
      setPrediction(fallback ? null : result);
      setUnavailable(!!fallback);
      setCategory(fallback ? '' : initialService(result));
    } catch (err) {
      if (err.status && err.status < 500 && err.status !== 422) throw err;
      setPrediction(null); setCategory(''); setUnavailable(true);
    }
    setStep('service');
  }

  async function search(service) {
    const results = await findProviders(api, idOf(vehicle), service, point, Number(pickup.radius));
    setMatches(results); setCategory(service); setStep('candidates');
  }

  async function dispatch(providerId) {
    // Keep the same key and payload if the create response is lost.
    if (!attempt.current) attempt.current = buildRequest({ vehicle, symptoms, category, point, radius: pickup.radius, prediction });
    const result = await dispatchOffer(api, attempt.current, providerId);
    onOpen(result.id, result.notice);
  }

  function back() {
    setError('');
    if (step === 'candidates') { setStep('pickup'); return; }
    if (step === 'pickup') { setStep('service'); return; }
    if (step === 'service' && canPredict && !towing) { setStep('symptoms'); return; }
    onExit();
  }

  return <>
    <Body>{vehicleName(vehicle)}</Body>
    {step === 'symptoms' ? <Symptoms symptoms={symptoms} busy={busy} error={error}
      onChange={s => setSymptoms(current => current.includes(s) ? current.filter(v => v !== s) : [...current, s])}
      onPredict={() => run(predict)} onManual={() => {
        setPrediction(null); setUnavailable(false); setCategory(''); setError(''); setStep('service');
      }} /> : null}
    {step === 'service' ? <ServiceSelection vehicle={vehicle} prediction={prediction} unavailable={unavailable}
      category={category} onChange={setCategory} onContinue={() => { setError(''); setStep('pickup'); }} /> : null}
    {step === 'pickup' ? <Pickup {...pickup} busy={busy} error={error}
      update={patch => setPickup(old => ({ ...old, ...patch }))} onSearch={() => run(() => search(category))} /> : null}
    {step === 'candidates' ? <Candidates candidates={matches} category={category} busy={busy} error={error}
      onSelect={id => run(() => dispatch(id))} onRetry={() => run(() => search(category))}
      onTow={category === 'towing' || attempt.current ? null : () => run(() => search('towing'))} /> : null}
    {attempt.current ? <Button variant="quiet" disabled={busy} title="Return to requests" onPress={() => onExit('requests')} /> :
      <Button variant="quiet" disabled={busy} title={step === 'symptoms' ? 'Back to assistance' : 'Back'} onPress={back} />}
  </>;
}
