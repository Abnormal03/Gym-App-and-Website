import { useEffect, useState } from 'react';
import { adminApi } from '../../api/admin.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Card } from '../../components/common/Layout';
import { EmptyState, ErrorState, SkeletonList } from '../../components/common/states';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import { formatDate, formatMoney } from '../../utils/format';

export default function AdminPayouts() {
  const gyms = useAsync(() => adminApi.gyms(), []);
  const [gymId, setGymId] = useState('');
  const ledger = useAsync(() => gymId ? adminApi.gymLedger(gymId) : Promise.resolve(null), [gymId], { enabled: Boolean(gymId) });
  const payouts = useAsync(() => gymId ? adminApi.payouts(undefined, gymId) : Promise.resolve([]), [gymId], { enabled: Boolean(gymId) });
  const [error, setError] = useState('');
  useEffect(() => { if (!gymId && gyms.data?.length) setGymId(String(gyms.data[0].id)); }, [gymId, gyms.data]);
  const request = async () => { setError(''); try { await adminApi.requestGymPayout(gymId); await Promise.all([ledger.reload(), payouts.reload()]); } catch(e) { setError(e.message || 'Payout request failed'); } };
  const data = ledger.data;
  const payoutRows = asList(payouts.data, 'payouts');
  const columns = [
    { key: 'createdAt', header: 'Date', primary: true, render: x => formatDate(x.createdAt) },
    { key: 'source', header: 'Source', render: x => x.orderItem?.label || (x.entryType === 'SESSION' && x.session?.startsAt ? `Trainer session · ${formatDate(x.session.startsAt)}` : x.entryType === 'CONSULTATION' ? 'Consultation' : `Order item ${x.orderItemId}`) },
    { key: 'amount', header: 'Amount', render: x => formatMoney(x.amount) },
    { key: 'status', header: 'Status', render: x => <StatusBadge status={x.status}/> },
  ];
  const payoutColumns = [
    { key: 'createdAt', header: 'Requested', primary: true, render: x => formatDate(x.createdAt) },
    { key: 'amount', header: 'Gross amount', render: x => formatMoney(x.amount) },
    { key: 'saasFeeAmount', header: 'SaaS fee', render: x => formatMoney(x.saasFeeAmount) },
    { key: 'netAmount', header: 'Net amount', render: x => formatMoney(x.netAmount) },
    { key: 'status', header: 'Status', render: x => <StatusBadge status={x.status}/> },
  ];
  if (gyms.loading && !gyms.data) return <SkeletonList rows={3}/>;
  if (gyms.error) return <ErrorState error={gyms.error} onRetry={gyms.reload}/>;
  return <>
    <PageHeader title="Gym ledger and payouts" subtitle="Your gym ledger is separate from provider balances. Payout requests are reviewed by the super admin." />
    {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
    <label className="mb-4 block text-sm">Gym<select className="field ml-2" value={gymId} onChange={e=>setGymId(e.target.value)}>{gyms.data?.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
    {ledger.loading && !data ? <SkeletonList rows={3}/> : ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.reload}/> : data && <>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">{Object.entries(data.summary || {}).map(([key,value])=><Card key={key}><p className="text-sm capitalize text-ink-500">{key}</p><p className="text-xl font-semibold">{formatMoney(value)}</p></Card>)}</div>
      <p className="mb-4 text-sm text-ink-600">Payout requests deduct the configured SaaS fee ({data.payoutFeePolicy?.saasPercent ?? 0}%). The super admin records Chapa's actual transfer charge when marking a request paid.</p>
      <div className="mb-5 flex justify-end"><Button onClick={request} disabled={Number(data.summary?.available || 0) <= 0}>Request available balance</Button></div>
      {data.entries?.length ? <DataTable columns={columns} rows={data.entries} caption="Gym earnings ledger"/> : <EmptyState title="No gym earnings yet" message="Gym booking amounts are credited after successful payment. Provider-related gym shares are posted when sessions are completed."/>}
      <h2 className="mb-3 mt-8 text-lg font-semibold">Payout request history</h2>
      {payouts.loading && !payouts.data ? <SkeletonList rows={2}/> : payouts.error ? <ErrorState error={payouts.error} onRetry={payouts.reload}/> : payoutRows.length ? <DataTable columns={payoutColumns} rows={payoutRows} caption="Gym payout requests"/> : <EmptyState title="No payout requests yet" message="Payout requests for this gym will appear here and are reviewed by the super admin."/>}
    </>}
  </>;
}
