import { useState } from 'react';
import { ExternalLink, ShieldAlert, Trash2 } from 'lucide-react';
import { superAdminApi } from '../../api/superAdmin.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import { PageHeader } from '../../components/common/Layout';
import { EmptyState, ErrorState, SkeletonList } from '../../components/common/states';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { TextArea } from '../../components/common/Field';
import { formatDate } from '../../utils/format';

function Review({ report, onClose, onDone }) {
  const [note, setNote] = useState('');
  const { run, pending, error } = useSubmit();
  const resolve = async (action) => {
    if (await run(() => superAdminApi.resolveVideoReport(report.id, { action, ...(note.trim() ? { note: note.trim() } : {}) }), { success: action === 'DISMISS' ? 'Report dismissed.' : 'Video removed from the app.' })) onDone();
  };
  return <Modal open onClose={onClose} title="Review video report" size="md" locked={pending} footer={<><Button variant="secondary" disabled={pending} onClick={() => resolve('DISMISS')}>Dismiss report</Button><Button variant="danger" icon={Trash2} loading={pending} onClick={() => resolve('REMOVE_VIDEO')}>Remove video</Button></>}>
    <div className="space-y-4">
      <p><strong>{report.targetLabelSnapshot || (report.targetType === 'CHAT_MESSAGE' ? `Chat message #${report.messageId}` : `Provider #${report.providerId}`)}</strong></p>
      <p className="text-sm text-ink-600">{report.reason}{report.targetBodySnapshot ? ` · “${report.targetBodySnapshot}”` : ''}</p>
      {report.details && <p className="rounded-lg bg-ink-50 p-3 text-sm">{report.details}</p>}
      <a className="inline-flex items-center gap-2 text-brand underline" href={report.videoUrlSnapshot} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4"/>Open reported YouTube link</a>
      <TextArea label="Resolution note (optional)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}
    </div>
  </Modal>;
}

export default function SuperAdminVideoReports() {
  const [selected, setSelected] = useState(null);
  const state = useAsync(() => superAdminApi.videoReports({ status: 'PENDING' }), []);
  const rows = asList(state.data, 'reports');
  const columns = [
    { key: 'target', header: 'Reported video', primary: true, render: (r) => <div><strong>{r.targetLabelSnapshot || r.targetType}</strong><div className="text-xs text-ink-500">{r.targetType === 'CHAT_MESSAGE' ? `Thread ${r.message?.threadId ?? '—'}` : r.provider?.name || 'Provider intro'}</div></div> },
    { key: 'reason', header: 'Reason', render: (r) => <div><strong>{r.reason}</strong><div className="max-w-xs text-xs text-ink-500">{r.details || 'No details supplied'}</div></div> },
    { key: 'reported', header: 'Reported', render: (r) => formatDate(r.createdAt) },
    { key: 'link', header: 'Link', render: (r) => <a className="text-brand underline" href={r.videoUrlSnapshot} target="_blank" rel="noreferrer">Open video</a> },
    { key: 'action', header: '', render: (r) => <Button size="sm" icon={ShieldAlert} onClick={() => setSelected(r)}>Review</Button> },
  ];
  return <div className="space-y-5">
    <PageHeader title="Video reports" subtitle="Review reported provider intro videos and chat shares." />
    {state.loading ? <SkeletonList/> : state.error ? <ErrorState error={state.error} onRetry={state.reload}/> : rows.length ? <DataTable rows={rows} columns={columns} rowKey={(r) => r.id}/> : <EmptyState title="No pending video reports" description="New member and provider reports will appear here."/>}
    {selected && <Review report={selected} onClose={() => setSelected(null)} onDone={() => { setSelected(null); state.reload(); }}/ >}
  </div>;
}
