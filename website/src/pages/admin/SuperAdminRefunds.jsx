import { useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { superAdminApi } from '../../api/superAdmin.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import { PageHeader } from '../../components/common/Layout';
import { EmptyState, ErrorState, SkeletonList } from '../../components/common/states';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { TextField } from '../../components/common/Field';
import { formatDate, formatMoney } from '../../utils/format';

function ConfirmRefund({ item, onClose, onDone }) {
  const [reference, setReference] = useState('');
  const { run, pending, error } = useSubmit();
  const submit = async (e) => {
    e?.preventDefault();
    if (await run(() => superAdminApi.confirmRefund(item.orderId, reference.trim()), { success: 'Refund recorded.' })) onDone();
  };
  return <Modal open onClose={onClose} title="Record completed refund" size="sm" locked={pending} footer={<><Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button><Button variant="brand" onClick={submit} loading={pending}>Confirm refund</Button></>}>
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Only confirm after the refund has been sent to the member. This records the refund; it does not initiate one.</div>
      <p className="text-sm text-ink-600">Order #{item.orderId} · {formatMoney(item.payment?.amount ?? item.totalAmount)} paid</p>
      <TextField label="Refund reference" value={reference} onChange={(e) => setReference(e.target.value)} hint="Optional Chapa or bank reference." />
      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}
    </form>
  </Modal>;
}

export default function SuperAdminRefunds() {
  const [selected, setSelected] = useState(null);
  const state = useAsync(() => superAdminApi.refundReviews(), []);
  const rows = asList(state.data, 'refunds');
  const columns = [
    { key: 'order', header: 'Order / member', primary: true, render: (r) => <div><strong>#{r.orderId} · {r.user?.name || 'Member'}</strong><div className="text-xs text-ink-500">{r.user?.email || ''}</div></div> },
    { key: 'gym', header: 'Gym', render: (r) => r.gym?.name || `Gym ${r.gym?.id ?? ''}` },
    { key: 'amount', header: 'Amount paid', sortValue: (r) => Number(r.payment?.amount ?? r.totalAmount), render: (r) => formatMoney(r.payment?.amount ?? r.totalAmount) },
    { key: 'items', header: 'Order items', render: (r) => <span className="max-w-xs text-xs text-ink-600">{r.items?.map((item) => `${item.label} (${formatMoney(item.amount)})`).join(' · ') || 'No line items'}</span> },
    { key: 'createdAt', header: 'Flagged', render: (r) => formatDate(r.createdAt) },
    { key: 'review', header: 'Reason', render: (r) => <span className="max-w-xs text-xs text-ink-600">{r.refundNote || 'Manual review required'}</span> },
    { key: 'actions', header: '', render: (r) => <Button size="sm" icon={RotateCcw} onClick={() => setSelected(r)}>Record refund</Button> },
  ];
  return <div className="space-y-5">
    <PageHeader title="Refund reviews" subtitle="Review captured payments that could not be fulfilled. Send refunds through the payment provider, then record the result here." />
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><p>Refund decisions belong to the super admin. Recording a refund only updates the platform ledger and payment status; it does not send money.</p></div>
    {state.loading ? <SkeletonList /> : state.error ? <ErrorState error={state.error} onRetry={state.reload} /> : rows.length ? <DataTable rows={rows} columns={columns} rowKey={(r) => r.orderId} /> : <EmptyState title="No refund reviews" description="Orders flagged for manual refund review will appear here." />}
    {selected && <ConfirmRefund item={selected} onClose={() => setSelected(null)} onDone={() => { setSelected(null); state.reload(); }} />}
  </div>;
}
