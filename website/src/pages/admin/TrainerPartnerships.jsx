import { useEffect, useState } from 'react';
import { adminApi } from '../../api/admin.api';
import { Card, PageHeader } from '../../components/common/Layout';
import Button from '../../components/common/Button';
import { useAsync } from '../../hooks/useAsync';
import { ErrorState, SkeletonList } from '../../components/common/states';

export default function TrainerPartnerships() {
  const gymsState = useAsync(() => adminApi.gyms(), []);
  const [gymId, setGymId] = useState('');
  const [fee, setFee] = useState('0');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { if (!gymId && gymsState.data?.length) setGymId(String(gymsState.data[0].id)); }, [gymId, gymsState.data]);
  const reload = async () => { if (!gymId) return; try { const p = await adminApi.trainerPartnerships(gymId); setRows(p); const gym = gymsState.data?.find(x => String(x.id) === String(gymId)); setFee(String(gym?.independentTrainerSessionFee ?? 0)); } catch (e) { setError(e.message); } };
  useEffect(() => { reload(); }, [gymId]);
  const saveFee = async () => { try { await adminApi.setIndependentTrainerFee(gymId, Number(fee)); await gymsState.reload(); await reload(); } catch (e) { setError(e.message); } };
  const decide = async (id, approved) => { try { await adminApi.decideTrainerPartnership(id, approved); await reload(); } catch (e) { setError(e.message); } };
  const proposeFee = async (id) => { const value = window.prompt('Propose a new fee per completed session (ETB):'); if (value == null) return; try { await adminApi.proposeTrainerPartnershipFee(id, Number(value)); await reload(); } catch (e) { setError(e.message); } };
  const acceptFee = async (id) => { try { await adminApi.acceptTrainerPartnershipFee(id); await reload(); } catch (e) { setError(e.message); } };
  if (gymsState.loading && !gymsState.data) return <SkeletonList rows={3}/>;
  if (gymsState.error) return <ErrorState error={gymsState.error} onRetry={gymsState.reload}/>;
  return <>
    <PageHeader title="Independent trainer partnerships" subtitle="Set a per-completed-session gym fee and review trainer access requests." />
    {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
    <Card title="Gym access fee"><div className="flex flex-wrap items-end gap-3"><label className="grid gap-1 text-sm">Gym<select className="field" value={gymId} onChange={e=>setGymId(e.target.value)}>{gymsState.data?.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label><label className="grid gap-1 text-sm">ETB per completed session<input className="field" type="number" min="0" step="0.01" value={fee} onChange={e=>setFee(e.target.value)}/></label><Button onClick={saveFee} disabled={!gymId}>Save fee for new requests</Button></div><p className="mt-2 text-xs text-ink-500">Approved partnerships keep their agreed fee when this gym default changes.</p></Card>
    <Card title="Trainer requests" className="mt-5"><div className="divide-y divide-ink-100">{rows.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{p.provider.name}</p><p className="text-sm text-ink-500">{p.provider.email} · ETB {Number(p.agreedSessionFee).toFixed(2)} per session · {p.status}</p>{p.proposedSessionFee != null&&<p className="mt-1 text-sm text-amber-700">Fee proposal: ETB {Number(p.proposedSessionFee).toFixed(2)} {p.proposedByProvider ? '(trainer proposed)' : '(gym proposed)'}</p>}</div><div className="flex gap-2">{p.status==='PENDING'&&<><Button onClick={()=>decide(p.id,true)}>Approve</Button><Button variant="secondary" onClick={()=>decide(p.id,false)}>Reject</Button></>}{p.status==='ACTIVE'&&<><Button variant="secondary" onClick={()=>proposeFee(p.id)}>Propose fee</Button>{p.proposedSessionFee != null&&p.proposedByProvider&&<Button onClick={()=>acceptFee(p.id)}>Accept trainer fee</Button>}</>}</div></div>)}{!rows.length&&<p className="py-4 text-sm text-ink-500">No trainer partnership requests for this gym.</p>}</div></Card>
  </>;
}
