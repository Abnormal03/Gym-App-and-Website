import { useState } from 'react';
import { Banknote } from 'lucide-react';
import { meApi } from '../../api/me.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import { useAuth } from '../../contexts/AuthContext';
import { AsyncView, EmptyState, ErrorState, SkeletonList } from '../../components/common/states';
import { Card, PageHeader, StatCard } from '../../components/common/Layout';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { SelectField, TextField } from '../../components/common/Field';
import { formatDate, formatMoney } from '../../utils/format';
import { normalizeEarnings } from './earningsShape';

const payoutDestinationLabel = (p) => p.payoutMethod === 'BANK_TRANSFER'
  ? `Bank transfer · ${p.payoutBankName || 'bank'} · ${p.payoutAccountName || 'account holder'} · ••••${(p.payoutAccountNumber || '').slice(-4)}`
  : p.payoutMethod === 'TELEBIRR'
    ? `Telebirr · ${p.payoutAccountName || 'account holder'} · ••••${(p.payoutAccountNumber || '').slice(-4)}`
    : '-';

function PayoutModal({ gyms, defaultGymId, saasPercent = 0, onClose, onDone }) {
  const [gymId, setGymId] = useState(defaultGymId ?? gyms[0]?.gymId ?? '');
  const [payoutMethod, setPayoutMethod] = useState('BANK_TRANSFER');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [formError, setFormError] = useState('');
  const { run, pending, error } = useSubmit();
  const gym = gyms.find((g) => String(g.gymId) === String(gymId));
  const saasFee = Math.round((Number(gym?.available || 0) * Number(saasPercent) / 100 + Number.EPSILON) * 100) / 100;
  const estimatedNet = Math.max(0, Number(gym?.available || 0) - saasFee);

  const submit = async (e) => {
    e?.preventDefault();
    if (!gymId || !gym || gym.available <= 0) return;
    if (accountName.trim().length < 2 || accountNumber.trim().length < 4 || (payoutMethod === 'BANK_TRANSFER' && bankName.trim().length < 2)) {
      setFormError('Enter the payout account details before submitting.');
      return;
    }
    setFormError('');
    const ok = await run(() => meApi.requestPayout({
      gymId,
      payoutMethod,
      payoutAccountName: accountName.trim(),
      payoutAccountNumber: accountNumber.trim(),
      ...(payoutMethod === 'BANK_TRANSFER' ? { payoutBankName: bankName.trim() } : {}),
    }), { success: 'Payout requested. The super admin will review it.' });
    if (ok) { onDone(); onClose(); }
  };
  return (
    <Modal open onClose={onClose} title="Request a payout" size="sm" locked={pending} footer={<><Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button><Button onClick={submit} loading={pending} disabled={!gymId || !gym || gym.available <= 0}>Request available balance</Button></>}>
      <form onSubmit={submit} className="space-y-4">
        {gyms.length > 1 || !defaultGymId ? <SelectField label="Booking gym" value={gymId} onChange={(e) => setGymId(e.target.value)} options={gyms.map((g) => ({ value: g.gymId, label: `${g.gymName} (${formatMoney(g.available)} available)` }))} hint="All available ledger entries for this gym are included." /> : <p className="text-ink-600">Requesting the full available balance for {gym?.gymName || 'your gym'}.</p>}
        <SelectField label="Payout method" value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value)} options={[{ value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'TELEBIRR', label: 'Telebirr' }]} />
        <TextField label="Account holder name" value={accountName} onChange={(e) => setAccountName(e.target.value)} maxLength={120} required autoComplete="name" />
        {payoutMethod === 'BANK_TRANSFER' && <TextField label="Bank name" value={bankName} onChange={(e) => setBankName(e.target.value)} maxLength={120} required />}
        <TextField label={payoutMethod === 'TELEBIRR' ? 'Telebirr phone number' : 'Bank account number'} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} maxLength={80} required inputMode={payoutMethod === 'TELEBIRR' ? 'tel' : 'text'} />
        <p className="text-sm text-ink-600">Gross available: <strong>{formatMoney(gym?.available || 0)}</strong>. SaaS fee ({saasPercent}%): {formatMoney(saasFee)}. Estimated payout before Chapa transfer charges: <strong>{formatMoney(estimatedNet)}</strong>. Chapa's actual charge is recorded when the super admin settles the request. The super admin reviews every payout request.</p>
        {(formError || error) && <p role="alert" className="text-sm text-red-600">{formError || error.message}</p>}
      </form>
    </Modal>
  );
}

/** Balance cards, ledger, payout request and history. Consultants (perGym) see balances per gym. */
export default function Earnings() {
  const { user, role } = useAuth();
  const earnings = useAsync(() => meApi.earnings(), []);
  const payouts = useAsync(() => meApi.payouts(), []);
  const [open, setOpen] = useState(false);
  const consultant = role === 'NUTRITION_CONSULTANT';

  const view = earnings.data ? normalizeEarnings(earnings.data) : null;
  // Coaches belong to one gym; their balance is a single bucket.
  const gyms = view ? (view.perGym.length ? view.perGym : [{ gymId: user.gymId, gymName: 'Your gym', ...view.balance }]) : [];
  const history = asList(payouts.data, 'payouts');

  const ledgerCols = [
    { key: 'createdAt', header: 'Date', primary: true, render: (l) => formatDate(l.createdAt) },
    { key: 'description', header: 'Entry', render: (l) => l.description || l.source || l.type || 'Earning' },
    { key: 'amount', header: 'Amount', render: (l) => formatMoney(l.amount) },
    { key: 'status', header: 'Status', render: (l) => <StatusBadge status={l.status} /> },
  ];
  const payoutCols = [
    { key: 'createdAt', header: 'Requested', primary: true, render: (p) => formatDate(p.createdAt) },
    { key: 'amount', header: 'Gross · net', render: (p) => <span>{formatMoney(p.amount)}<span className="block text-xs text-ink-500">Net {formatMoney(p.netAmount ?? p.amount)} · SaaS {formatMoney(p.saasFeeAmount || 0)}{p.chapaFeeAmount != null ? ` · Chapa ${formatMoney(p.chapaFeeAmount)}` : ''}</span></span> },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    { key: 'detail', header: 'Detail', render: (p) => p.status === 'PAID' ? `${(p.paidMethod || '').replace('_', ' ').toLowerCase()} ${p.paidReference || ''}` : p.note || payoutDestinationLabel(p) },
  ];

  return (
    <>
      <PageHeader title="Earnings and payouts" subtitle=" " actions={view && <Button icon={Banknote} onClick={() => setOpen(true)} disabled={view.balance.available <= 0 && !gyms.some((g) => g.available > 0)}>Request payout</Button>} />
      {earnings.loading && !earnings.data ? <SkeletonList rows={2} /> : earnings.error && !earnings.data ? <ErrorState error={earnings.error} onRetry={earnings.reload} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Available" value={formatMoney(view.balance.available)} />
            <StatCard label="Requested" value={formatMoney(view.balance.requested)} hint="Waiting for payout review" />
            <StatCard label="Paid" value={formatMoney(view.balance.paid)} />
          </div>
          {consultant && view.perGym.length > 0 && (
            <Card title="By gym" className="mt-6">
              <ul className="divide-y divide-ink-100">
                {view.perGym.map((g) => <li key={g.gymId} className="flex flex-wrap justify-between gap-2 py-2"><span className="font-medium">{g.gymName}</span><span className="text-sm text-ink-600">Available {formatMoney(g.available)} · Requested {formatMoney(g.requested)} · Paid {formatMoney(g.paid)}</span></li>)}
              </ul>
            </Card>
          )}
          <h2 className="mb-3 mt-8 text-2xl">Ledger</h2>
          {view.ledger.length === 0 ? <EmptyState title="No earnings yet" message="Earnings are credited per completed session." /> : <DataTable columns={ledgerCols} rows={view.ledger} caption="Earnings ledger" />}
        </>
      )}
      <h2 className="mb-3 mt-8 text-2xl">Payout history</h2>
      <AsyncView state={payouts} skeleton={<SkeletonList rows={2} />} isEmpty={() => history.length === 0} empty={<EmptyState title="No payout requests yet" />}>
        {() => <DataTable columns={payoutCols} rows={history} caption="Payout history" />}
      </AsyncView>
    {open && view && <PayoutModal gyms={gyms} defaultGymId={user.gymId ?? undefined} saasPercent={view.payoutFeePolicy.saasPercent} onClose={() => setOpen(false)} onDone={() => { earnings.reload(); payouts.reload(); }} />}
    </>
  );
}
