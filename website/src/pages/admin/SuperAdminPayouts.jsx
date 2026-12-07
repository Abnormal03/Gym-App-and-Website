import { useEffect, useState } from 'react';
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
const METHODS = [{ value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'TELEBIRR', label: 'Telebirr' }, { value: 'CASH', label: 'Cash' }, { value: 'OTHER', label: 'Other' }];
const who = (p) => p.payeeType === 'GYM' ? `Gym ledger · ${p.gym?.name || `Gym ${p.gymId}`}` : p.provider?.name || `Provider #${p.providerId}`;
const destination = (p) => p.payoutMethod === 'BANK_TRANSFER'
  ? `Bank transfer · ${p.payoutBankName || 'Bank not listed'} · ${p.payoutAccountName || 'Name missing'} · ${p.payoutAccountNumber || 'Account missing'}`
  : p.payoutMethod === 'TELEBIRR'
    ? `Telebirr · ${p.payoutAccountName || 'Name missing'} · ${p.payoutAccountNumber || 'Phone missing'}`
    : 'Legacy payout request';

function PayoutDecision({ payout, reject, onClose, onDone }) {
  const [method, setMethod] = useState(payout.payoutMethod || 'BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [chapaFee, setChapaFee] = useState('0');
  const { run, pending, error } = useSubmit();
  const submit = async (e) => {
    e?.preventDefault();
    if (reject && !note.trim()) return;
    const ok = await run(() => reject
      ? superAdminApi.rejectPayout(payout.id, { note: note.trim() })
      : superAdminApi.markPayoutPaid(payout.id, { method, reference: reference.trim() || undefined, chapaFeeAmount: Number(chapaFee) }),
    { success: reject ? 'Request rejected; earnings are available again.' : 'Payout recorded as paid.' });
    if (ok) { onDone(); onClose(); }
  };
  return <Modal open onClose={onClose} title={`${reject ? 'Reject' : 'Pay'} ${who(payout)}`} size="sm" locked={pending} footer={<><Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button><Button variant={reject ? 'danger' : 'brand'} onClick={submit} loading={pending}>{reject ? 'Reject request' : 'Record payment'}</Button></>}>
    <form onSubmit={submit} className="space-y-4">
      <p className="text-ink-600">Gross ledger amount: <strong>{formatMoney(payout.amount)}</strong> · SaaS fee: {formatMoney(payout.saasFeeAmount || 0)} · Net before Chapa: {formatMoney(payout.netAmount ?? payout.amount)}{payout.gym?.name ? ` · ${payout.gym.name}` : ''}</p>
      {!reject && <div className="rounded-lg bg-ink-50 p-3 text-sm"><p className="font-medium">Requested destination</p><p>{destination(payout)}</p></div>}
      {reject ? <TextArea label="Reason" value={note} onChange={(e) => setNote(e.target.value)} required /> : <><SelectField label="Payment method" value={method} onChange={(e) => setMethod(e.target.value)} options={METHODS} /><TextField label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} /><TextField label="Actual Chapa transfer charge (ETB)" type="number" min="0" step="0.01" value={chapaFee} onChange={(e) => setChapaFee(e.target.value)} hint="Enter the charge shown by Chapa, or 0 if no Chapa fee applied." /></>}
      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}
    </form>
  </Modal>;
}

export default function SuperAdminPayouts() {
  const [status, setStatus] = useState('PENDING');
  const [decision, setDecision] = useState(null);
  const policy = useAsync(() => superAdminApi.payoutFeePolicy(), []);
  const [saasPercent, setSaasPercent] = useState('0');
  const [policyMessage, setPolicyMessage] = useState('');
  useEffect(() => { if (policy.data?.policy) setSaasPercent(String(policy.data.policy.saasPercent)); }, [policy.data]);
  const savePolicy = async (e) => { e.preventDefault(); try { await superAdminApi.updatePayoutFeePolicy(Number(saasPercent)); await policy.reload(); setPolicyMessage('SaaS fee setting saved. It applies to future requests.'); } catch (e) { setPolicyMessage(e.message || 'Could not save fee setting'); } };
  const state = useAsync(() => superAdminApi.payouts({ status }), [status]);
  const rows = asList(state.data, 'payouts');
  const columns = [
    { key: 'provider', header: 'Payee', primary: true, render: (p) => <span className="font-medium">{who(p)}</span> },
    { key: 'gym', header: 'Booking gym', render: (p) => p.gym?.name || `Gym ${p.gymId}` },
    { key: 'amount', header: 'Amount', sortValue: (p) => Number(p.amount), render: (p) => formatMoney(p.amount) },
    { key: 'netAmount', header: 'Net after fees', render: (p) => formatMoney(p.netAmount ?? p.amount) },
    { key: 'destination', header: 'Requested payout destination', render: (p) => destination(p) },
    { key: 'chapaFee', header: 'Chapa fee', render: (p) => p.chapaFeeAmount == null ? 'Recorded at payout' : formatMoney(p.chapaFeeAmount) },
    { key: 'createdAt', header: 'Requested', render: (p) => formatDate(p.createdAt) },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    { key: 'actions', header: '', className: 'text-right', render: (p) => p.status === 'PENDING' ? <span className="inline-flex gap-1"><Button size="sm" icon={Banknote} onClick={() => setDecision({ payout: p, reject: false })}>Mark paid</Button><Button size="sm" variant="dangerOutline" icon={Ban} onClick={() => setDecision({ payout: p, reject: true })}>Reject</Button></span> : p.note || p.paidReference || '-' },
  ];
  return <>
    <PageHeader title="Payout requests" subtitle="Review gym and provider ledger requests and record platform payouts." />
    <form onSubmit={savePolicy} className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-ink-100 bg-white p-4"><TextField label="SaaS payout fee (%)" type="number" min="0" max="100" step="0.01" value={saasPercent} onChange={e=>setSaasPercent(e.target.value)} /><Button type="submit">Save fee policy</Button><span className="text-sm text-ink-500">{policyMessage || 'Applies to new payout requests.'}</span></form>
    <Tabs tabs={TABS} value={status} onChange={setStatus} label="Payout status" />
    {state.loading && !state.data ? <SkeletonList rows={3} /> : state.error && !state.data ? <ErrorState error={state.error} onRetry={state.reload} /> : rows.length === 0 ? <EmptyState title={`No ${status.toLowerCase()} requests`} /> : <DataTable columns={columns} rows={rows} caption="Platform payout requests" />}
    {decision && <PayoutDecision payout={decision.payout} reject={decision.reject} onClose={() => setDecision(null)} onDone={state.reload} />}
  </>;
}
