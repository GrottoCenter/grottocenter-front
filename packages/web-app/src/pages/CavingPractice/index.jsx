import { Skeleton } from '@mui/material';
import { usePageTitle } from '@/hooks/usePageTitle';
import CavingPracticeContent from '@/components/appli/CavingPractice';
import { HelmetIcon } from '@/components/appli/CavingPractice/PracticeIcons';
import FetchErrorState from '@/components/common/FetchErrorState';
import PageContainer from '@/components/common/Layouts/PageContainer';
import PageHeader from '@/components/common/Layouts/PageHeader';
import { usePerson, useRefetchOnReconnect, useUserProperties } from '@/hooks';

const CavingPracticePage = () => {
  const pageTitle = usePageTitle({ messageId: 'My caving practice' });
  const userId = useUserProperties()?.id;
  const { data: person, error, isPaused, refetch } = usePerson(userId);
  useRefetchOnReconnect(refetch, !person && Boolean(error));
  const hasLoadError = !person && (Boolean(error) || isPaused);
  return (
    <PageContainer>
      <PageHeader
        title={pageTitle}
        icon={
          <HelmetIcon
            fontSize="inherit"
            color="secondary"
            sx={{ marginInlineEnd: 1 }}
          />
        }
      />
      {hasLoadError && (
        <FetchErrorState
          error={error}
          isPaused={isPaused}
          messageId="genericError"
          onRetry={refetch}
        />
      )}
      {!person && !hasLoadError && <Skeleton variant="rounded" height={240} />}
      {person && String(person.id) === String(userId) && (
        <CavingPracticeContent key={userId} person={person} canManage isOwner />
      )}
    </PageContainer>
  );
};
export default CavingPracticePage;
