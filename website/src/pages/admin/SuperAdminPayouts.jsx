import { useState } from 'react';
import { Banknote, Ban } from 'lucide-react';
import { superAdminApi } from '../../api/superAdmin.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import { PageHeader, Tabs } from '../../components/common/Layout';
import { EmptyState, ErrorState, SkeletonList } from '../../components/common/states';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { SelectField, TextArea, TextField } from '../../components/common/Field';
import { formatDate, formatMoney } from '../../utils/format';

const TABS = [{ value: 'PENDING', label: 'Pending' }, { value: 'PAID', label: 'Paid' }, { value: 'REJECTED', label: 'Rejected' }];
const METHODS = [{ value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'CASH', label: 'Cash' }, { value: 'OTHER', label: 'Other' }];
const who = (p) => p.provider?.name || `Provider #${p.providerId}`;

function PayoutDecision({ payout, reject, onClose, onDone }) {
  const [method, setMethod] = useState('BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const { run, pending, error } = useSubmit();
  const submit = async (e) => {
    e?.preventDefault();
    if (reject && !note.trim()) return;
    const ok = await run(() => reject
      ? superAdminApi.rejectPayout(payout.id, { note: note.trim() })
      : superAdminApi.markPayoutPaid(payout.id, { method, reference: reference.trim() || undefined }),
    { success: reject ? 'Request rejected; earnings are available again.' : 'Payout recorded as paid.' });
    if (ok) { onDone(); onClose(); }
  };
  return <Modal open onClose={onClose} title={`${reject ? 'Reject' : 'Pay'} ${who(payout)}`} size="sm" locked={pending} footer={<><Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button><Button variant={reject ? 'danger' : 'brand'} onClick={submit} loading={pending}>{reject ? 'Reject request' : 'Record payment'}</Button></>}>
    <form onSubmit={submit} className="space-y-4">
      <p className="text-ink-600">Amount: <strong>{formatMoney(payout.amount)}</strong>{payout.gym?.name ? ` · ${payout.gym.name}` : ''}</p>
      {reject ? <TextArea label="Reason" value={note} onChange={(e) => setNote(e.target.value)} required /> : <><SelectField label="Payment method" value={method} onChange={(e) => setMethod(e.target.value)} options={METHODS} /><TextField label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} /></>}
      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}
    </form>
  </Modal>;
}

export default function SuperAdminPayouts() {
  const [status, setStatus] = useState('PENDING');
  const [decision, setDecision] = useState(null);
  const state = useAsync(() => superAdminApi.payouts({ status }), [status]);
  const rows = asList(state.data, 'payouts');
  const columns = [
    { key: 'provider', header: 'Private trainer', primary: true, render: (p) => <span className="font-medium">{who(p)}</span> },
    { key: 'gym', header: 'Booking gym', render: (p) => p.gym?.name || `Gym ${p.gymId}` },
    { key: 'amount', header: 'Amount', sortValue: (p) => Number(p.amount), render: (p) => formatMoney(p.amount) },
    { key: 'createdAt', header: 'Requested', render: (p) => formatDate(p.createdAt) },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    { key: 'actions', header: '', className: 'text-right', render: (p) => p.status === 'PENDING' ? <span className="inline-flex gap-1"><Button size="sm" icon={Banknote} onClick={() => setDecision({ payout: p, reject: false })}>Mark paid</Button><Button size="sm" variant="dangerOutline" icon={Ban} onClick={() => setDecision({ payout: p, reject: true })}>Reject</Button></span> : p.note || p.paidReference || '-' },
  ];
  return <>
    <PageHeader title="Private trainer payouts" subtitle="Review independent trainers’ ledger requests and record platform payouts." />
    <Tabs tabs={TABS} value={status} onChange={setStatus} label="Payout status" />
    {state.loading && !state.data ? <SkeletonList rows={3} /> : state.error && !state.data ? <ErrorState error={state.error} onRetry={state.reload} /> : rows.length === 0 ? <EmptyState title={`No ${status.toLowerCase()} requests`} /> : <DataTable columns={columns} rows={rows} caption="Private trainer payout requests" />}
    {decision && <PayoutDecision payout={decision.payout} reject={decision.reject} onClose={() => setDecision(null)} onDone={state.reload} />}
  </>;
}
