import { useParams } from 'react-router-dom';
import { gymsApi } from '../../api/gyms.api';
import { useAsync } from '../../hooks/useAsync';
import { ErrorState, SkeletonList } from '../../components/common/states';
import GymWebsiteTemplate from './GymWebsiteTemplate';

export default function PublicGymWebsite() {
  const { id } = useParams();
  const state = useAsync(() => gymsApi.publicWebsite(id), [id]);
  if (state.loading && !state.data) return <main className="mx-auto max-w-6xl px-4 py-12"><SkeletonList rows={4} /></main>;
  if (state.error) return <main className="mx-auto max-w-3xl px-4 py-16"><ErrorState error={state.error} onRetry={state.reload} title="This gym page is unavailable" /></main>;
  if (!state.data?.gym) return null;
  return <GymWebsiteTemplate gym={state.data.gym} website={state.data.website} packages={state.data.gym.packages || []} bookingHref={`/app/gyms/${state.data.gym.id}/book`} />;
}
