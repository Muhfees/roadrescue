import React, { useCallback, useEffect, useRef, useState } from 'react';
import { idOf } from '../traveler/journey';
import Dispatch from './Dispatch';
import JobDetail from './JobDetail';
import ProfileForm from './ProfileForm';

export default function Provider({ api, user, refreshKey, socket }) {
  const [queue, setQueue] = useState({ profile: undefined, offers: [], jobs: [] });
  const [editing, setEditing] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const locked = useRef(false);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    const current = ++revision.current;
    setLoading(true);
    try {
      const profile = await api('/providers/me').catch(err => {
        if (err.status === 404) return null;
        throw err;
      });
      const [offers, jobs] = profile
        ? await Promise.all([api('/providers/me/offers'), api('/requests')])
        : [[], []];
      if (mounted.current && current === revision.current) {
        setQueue({ profile, offers, jobs });
        setLoadError('');
      }
    } catch (err) {
      if (mounted.current && current === revision.current) {
        setLoadError(`Dispatch could not refresh. ${err.message}`);
      }
    } finally {
      if (mounted.current && current === revision.current) setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      revision.current += 1;
    };
  }, []);
  useEffect(() => { refresh(); }, [refresh, refreshKey]);

  async function mutate(write, onSuccess) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setActionError('');
    try {
      const result = await write();
      if (mounted.current) onSuccess?.(result);
    } catch (err) {
      if (mounted.current) setActionError(err.message);
    } finally {
      // A timeout may follow a successful write. Always reload the server's state.
      if (mounted.current) await refresh();
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function back() {
    setEditing(false);
    setJobId(null);
    setActionError('');
  }
  const error = [actionError, loadError].filter(Boolean).join(' ');
  if (editing) {
    return <ProfileForm profile={queue.profile} user={user} onBack={back} busy={busy} error={error}
      onSave={body => mutate(() => api('/providers/me', { method: 'PUT', body }), back)} />;
  }
  const job = jobId && queue.jobs.find(item => idOf(item) === jobId);
  if (job) {
    return <JobDetail key={jobId} job={job} api={api} socket={socket} error={error} busy={busy}
      mutate={mutate} onBack={back} onRefresh={refresh} />;
  }
  return <Dispatch {...queue} error={error} busy={busy} loading={loading} onRefresh={refresh}
    onEdit={() => { setActionError(''); setEditing(true); }}
    onOpen={id => { setActionError(''); setJobId(id); }}
    onStatus={status => mutate(() => api('/providers/me/status', { method: 'PUT', body: { status } }))}
    onConsent={serviceLocationConsent => mutate(() => api('/providers/me/location-consent', {
      method: 'PUT', body: { serviceLocationConsent },
    }))}
    onDecision={(offer, action) => mutate(() => api(`/requests/${idOf(offer.requestId)}/offers/${idOf(offer)}`, {
      method: 'PUT', body: { action },
    }), () => {
      if (action === 'accept') setJobId(idOf(offer.requestId));
    })} />;
}
