import { useState } from 'react';
import { Check, X } from 'lucide-react';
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
import { TextArea } from '../../components/common/Field';
import { formatDate } from '../../utils/format';

const TABS = [{ value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }];

function RejectModal({ application, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const { run, pending, error } = useSubmit();
  async function submit(event) {
    event.preventDefault();
    const result = await run(() => superAdminApi.rejectTrainer(application.id, reason.trim()), { success: 'Trainer application rejected.' });
    if (result) { onDone(); onClose(); }
  }
  return <Modal open onClose={onClose} title={`Reject ${application.name}`} size="sm" locked={pending} footer={<><Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button><Button variant="danger" onClick={submit} loading={pending}>Reject application</Button></>}>
    <form onSubmit={submit} className="space-y-4"><p className="text-sm text-ink-600">The applicant will remain unpublished and will not be able to sign in.</p><TextArea label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} required /><>{error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}</></form>
  </Modal>;
}

export default function SuperAdminTrainerApplications() {
  const [status, setStatus] = useState('PENDING');
  const [rejecting, setRejecting] = useState(null);
  const { run, pending } = useSubmit();
  const state = useAsync(() => superAdminApi.trainerApplications({ status }), [status]);
  const rows = asList(state.data, 'applications');
  async function approve(application) {
    const result = await run(() => superAdminApi.approveTrainer(application.id), { success: `${application.name} approved. They can now sign in and publish.` });
    if (result) state.reload();
  }
  const columns = [
    { key: 'name', header: 'Applicant profile', primary: true, render: (item) => <div className="min-w-48"><div className="font-semibold">{item.name}</div><div className="text-xs text-ink-500">{item.email}{item.phone ? ` · ${item.phone}` : ''}</div>{item.bio && <p className="mt-1 max-w-sm whitespace-normal text-xs text-ink-600">{item.bio}</p>}</div> },
    { key: 'experience', header: 'Experience', render: (item) => `${item.experienceYears ?? 0} years` },
    { key: 'specializations', header: 'Specializations', render: (item) => item.specializations?.join(', ') || '—' },
    { key: 'certifications', header: 'Certificates', render: (item) => item.certifications?.length ? <div className="flex gap-2">{item.certifications.map((url, index) => /^https:\/\//i.test(url) ? <a key={url} href={url} target="_blank" rel="noreferrer" aria-label={`Open ${item.name}'s certificate ${index + 1}`}><img src={url} alt={`${item.name} certificate ${index + 1}`} className="h-12 w-12 rounded border border-ink-200 object-cover" loading="lazy" /></a> : <span key={url}>{url}</span>)}</div> : '—' },
    { key: 'submitted', header: 'Submitted', render: (item) => formatDate(item.submittedAt || item.createdAt) },
    { key: 'status', header: 'Status', render: (item) => <StatusBadge status={item.approvalStatus} /> },
    { key: 'actions', header: '', className: 'text-right', render: (item) => item.approvalStatus === 'PENDING' ? <span className="inline-flex gap-2"><Button size="sm" icon={Check} disabled={pending} onClick={() => approve(item)}>Approve</Button><Button size="sm" variant="dangerOutline" icon={X} onClick={() => setRejecting(item)}>Reject</Button></span> : item.rejectionReason || item.approvalAudits?.[0]?.superAdmin?.name || '—' },
  ];
  return <>
    <PageHeader title="Trainer applications" subtitle="Review independent trainer profiles before they can sign in or publish services." />
    <Tabs tabs={TABS} value={status} onChange={setStatus} label="Application status" />
    {state.loading && !state.data ? <SkeletonList rows={3} /> : state.error && !state.data ? <ErrorState error={state.error} onRetry={state.reload} /> : rows.length === 0 ? <EmptyState title={`No ${status.toLowerCase()} trainer applications`} /> : <DataTable columns={columns} rows={rows} caption="Independent trainer applications" />}
    {rejecting && <RejectModal application={rejecting} onClose={() => setRejecting(null)} onDone={state.reload} />}
  </>;
}
