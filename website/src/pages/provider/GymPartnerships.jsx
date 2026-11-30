import { useEffect, useState } from 'react';
import { Card, PageHeader } from '../../components/common/Layout';
import Button from '../../components/common/Button';
import { gymsApi } from '../../api/gyms.api';
import { providersApi } from '../../api/providers.api';
import { formatMoney } from '../../utils/format';
import { useAsync } from '../../hooks/useAsync';
import { AsyncView, EmptyState, ErrorState, SkeletonList } from '../../components/common/states';

export default function GymPartnerships() {
  const partnerships = useAsync(() => providersApi.myGymPartnerships(), []);
  const [gyms, setGyms] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { gymsApi.list().then(setGyms).catch(e => setError(e.message || 'Could not load gyms')); }, []);
  const linked = new Map((partnerships.data || []).map(p => [p.gymId, p.status]));
  const request = async id => { setError(''); try { await providersApi.requestGymAccess(id); await partnerships.reload(); } catch (e) { setError(e.message || 'Request failed'); } };
  const proposeFee = async id => { const value = window.prompt('Propose a new fee per completed session (ETB):'); if (value == null) return; try { await providersApi.proposePartnershipFee(id, Number(value)); await partnerships.reload(); } catch (e) { setError(e.message || 'Fee proposal failed'); } };
  const acceptFee = async id => { try { await providersApi.acceptPartnershipFee(id); await partnerships.reload(); } catch (e) { setError(e.message || 'Fee acceptance failed'); } };
  return <>
    <PageHeader title="Gym partnerships" subtitle="Request access to train at a gym. The gym reviews your request and sets the fixed fee per completed session." />
    {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
    {partnerships.loading && !partnerships.data ? <SkeletonList rows={3} /> : partnerships.error ? <ErrorState error={partnerships.error} onRetry={partnerships.reload} /> : <Card title="Your requests">
      {(partnerships.data || []).length ? <ul className="divide-y divide-ink-100">{partnerships.data.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-medium">{p.gym?.name || `Gym ${p.gymId}`}</p><p className="text-sm">{p.status} · {formatMoney(p.agreedSessionFee)} per completed session</p>{p.proposedSessionFee != null&&<p className="text-sm text-amber-700">Fee proposal: {formatMoney(p.proposedSessionFee)} {p.proposedByProvider ? '(your proposal)' : '(gym proposal)'}</p>}</div>{p.status==='ACTIVE'&&<div className="flex gap-2"><Button variant="secondary" onClick={()=>proposeFee(p.id)}>Propose fee</Button>{p.proposedSessionFee != null&&p.proposedByProvider===false&&<Button onClick={()=>acceptFee(p.id)}>Accept gym fee</Button>}</div>}</li>)}</ul> : <p className="text-sm text-ink-500">You have not requested access to a gym.</p>}
    </Card>}
    <Card title="Available gyms" className="mt-5"><AsyncView state={{loading: !gyms.length && !error, error: null, data: gyms}} skeleton={<SkeletonList rows={3}/>} isEmpty={x => !x?.length} empty={<EmptyState title="No gyms available"/>}>{() => <ul className="divide-y divide-ink-100">{gyms.map(g => { const status = linked.get(g.id); const locked = status === 'ACTIVE' || status === 'PENDING'; return <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><b>{g.name}</b><span className="ml-2 text-sm text-ink-500">{g.address}</span></span><Button variant="secondary" disabled={locked} onClick={() => request(g.id)}>{status === 'ACTIVE' ? 'Approved' : status === 'PENDING' ? 'Request sent' : status ? 'Request again' : 'Request access'}</Button></li>; })}</ul>}</AsyncView></Card>
  </>;
}
