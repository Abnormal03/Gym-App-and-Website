import { useState } from 'react';
import { EyeOff, ShieldAlert, Trash2 } from 'lucide-react';
import { superAdminApi } from '../../api/superAdmin.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import { PageHeader, Tabs } from '../../components/common/Layout';
import { EmptyState, ErrorState, SkeletonList } from '../../components/common/states';
import DataTable from '../../components/common/DataTable';
import Modal, { ConfirmDialog } from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { TextArea } from '../../components/common/Field';
import { formatDate } from '../../utils/format';

const TABS = [{ value: 'PENDING', label: 'Pending' }, { value: 'ACTIONED', label: 'Actioned' }, { value: 'DISMISSED', label: 'Dismissed' }, { value: 'ALL', label: 'All' }];

function Review({ report, onClose, onDone }) {
  const [note, setNote] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { run, pending, error } = useSubmit();
  async function resolve(action) {
    if (await run(() => superAdminApi.resolveCommunityReport(report.id, { action, ...(note.trim() ? { note: note.trim() } : {}) }), { success: action === 'DISMISS' ? 'Report dismissed.' : 'Community content moderated.' })) onDone();
  }
  const target = report.post || report.comment;
  const post = report.post || report.comment?.post;
  const removeAction = report.postId ? 'REMOVE_POST' : 'REMOVE_COMMENT';
  const targetLabel = report.postId ? 'post' : 'comment';
  return <>
    <Modal open onClose={onClose} title="Review community report" size="md" locked={pending} footer={<>
    <Button variant="secondary" disabled={pending} onClick={() => resolve('DISMISS')}>Dismiss</Button>
    <Button variant="secondary" icon={EyeOff} disabled={pending} onClick={() => resolve(report.postId ? 'HIDE_POST' : 'HIDE_COMMENT')}>Hide content</Button>
    <Button variant="danger" icon={Trash2} disabled={pending} onClick={() => setConfirmRemove(true)}>Remove content</Button>
  </>}>
    <div className="space-y-4">
      <p><strong>{report.postId ? 'Post' : 'Comment'} by {target?.author?.name || 'Member'}</strong></p>
      {report.commentId && post?.text && <div className="rounded-lg bg-ink-50 p-3 text-sm"><strong>Parent post</strong><p className="mt-1 whitespace-pre-wrap">{post.text}</p></div>}
      <p className="whitespace-pre-wrap rounded-lg border border-ink-200 p-3 text-sm">{target?.text || 'Content unavailable'}</p>
      {target?.images?.length > 0 && <div className="flex flex-wrap gap-2">{target.images.map((image) => <a key={image.url} href={image.url} target="_blank" rel="noreferrer"><img src={image.url} alt="Reported community post" className="h-24 w-24 rounded-lg object-cover" /></a>)}</div>}
      <p className="text-sm text-ink-600">{report.reason} · Reported {formatDate(report.createdAt)}</p>
      {report.details && <p className="rounded-lg bg-ink-50 p-3 text-sm">{report.details}</p>}
      <TextArea label="Resolution note (optional)" rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
      {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}
    </div>
    </Modal>
    <ConfirmDialog
      open={confirmRemove}
      title={`Remove reported ${targetLabel}?`}
      message={report.postId
        ? 'This will remove the post from the community and soft-delete its comments. This action preserves the moderation history.'
        : 'This will remove the comment from the community while preserving the moderation history.'}
      confirmLabel={`Remove ${targetLabel}`}
      danger
      loading={pending}
      onClose={() => setConfirmRemove(false)}
      onConfirm={() => resolve(removeAction)}
    />
  </>;
}

export default function SuperAdminCommunityReports() {
  const [status, setStatus] = useState('PENDING');
  const [selected, setSelected] = useState(null);
  const state = useAsync(() => superAdminApi.communityReports({ status }), [status]);
  const rows = asList(state.data, 'reports');
  const columns = [
    { key: 'target', header: 'Reported content', primary: true, render: (report) => { const target = report.post || report.comment; return <div><strong>{report.postId ? 'Post' : 'Comment'} by {target?.author?.name || 'Member'}</strong><p className="max-w-sm whitespace-normal text-xs text-ink-500">{target?.text || 'Content unavailable'}</p></div>; } },
    { key: 'reason', header: 'Reason', render: (report) => <div><strong>{report.reason}</strong><div className="max-w-xs whitespace-normal text-xs text-ink-500">{report.details || 'No details supplied'}</div></div> },
    { key: 'reported', header: 'Reported', render: (report) => formatDate(report.createdAt) },
    { key: 'status', header: 'Status', render: (report) => report.status },
    { key: 'action', header: '', render: (report) => report.status === 'PENDING' ? <Button size="sm" icon={ShieldAlert} onClick={() => setSelected(report)}>Review</Button> : report.resolutionAction || 'Reviewed' },
  ];
  return <div className="space-y-5">
    <PageHeader title="Community reports" subtitle="Review member posts and comments reported by the community." />
    <Tabs tabs={TABS} value={status} onChange={setStatus} label="Report status" />
    {state.loading && !state.data ? <SkeletonList /> : state.error && !state.data ? <ErrorState error={state.error} onRetry={state.reload} /> : rows.length ? <DataTable rows={rows} columns={columns} rowKey={(report) => report.id} /> : <EmptyState title={`No ${status.toLowerCase()} community reports`} description="Reports submitted by members appear here for review." />}
    {selected && <Review report={selected} onClose={() => setSelected(null)} onDone={() => { setSelected(null); state.reload(); }} />}
  </div>;
}
