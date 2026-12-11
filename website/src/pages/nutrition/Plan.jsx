import { useEffect, useState } from 'react';
import { meApi } from '../../api/me.api';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import { AsyncView, SkeletonList } from '../../components/common/states';
import { Card, PageHeader } from '../../components/common/Layout';
import { TextField } from '../../components/common/Field';
import Button from '../../components/common/Button';
import { collect, numberInRange } from '../../utils/validators';

function PlanForm({ plan, onSaved }) {
  const [v, setV] = useState({ consultationPrice: plan?.consultationPrice ?? '', chatDays: plan?.chatDays ?? 30 });
  const [errors, setErrors] = useState({});
  const { run, pending, fieldErrors } = useSubmit();
  const err = (k) => errors[k] || fieldErrors[k];

  useEffect(() => {
    setV({ consultationPrice: plan?.consultationPrice ?? '', chatDays: plan?.chatDays ?? 30 });
  }, [plan]);

  const submit = async (e) => {
    e.preventDefault();
    const found = collect({
      consultationPrice: () => numberInRange(v.consultationPrice, { min: 0, label: 'Price' }),
      chatDays: () => numberInRange(v.chatDays, { min: 1, max: 365, integer: true, label: 'Chat duration' }),
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    const ok = await run(() => meApi.updateConsultationPlan({ consultationPrice: Number(v.consultationPrice), chatDays: Number(v.chatDays) }), { success: 'Plan saved' });
    if (ok) onSaved();
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-4">
      <TextField label="Price (ETB)" type="number" min="0" step="any" value={v.consultationPrice} onChange={(e) => setV((x) => ({ ...x, consultationPrice: e.target.value }))} error={err('consultationPrice')} hint="Charged once when a member adds you at checkout." required />
      <TextField label="Chat access (days)" type="number" min="1" value={v.chatDays} onChange={(e) => setV((x) => ({ ...x, chatDays: e.target.value }))} error={err('chatDays')} hint="After this period the conversation becomes read-only." required />
      <Button type="submit" loading={pending}>Save plan</Button>
    </form>
  );
}

export default function Plan() {
  const state = useAsync(() => meApi.consultationPlan(), []);
  return (
    <>
      <PageHeader title="Consultation plan" subtitle=" " />
      <Card><AsyncView state={state} skeleton={<SkeletonList rows={2} />}>{(d) => <PlanForm plan={d} onSaved={state.reload} />}</AsyncView></Card>
    </>
  );
}
