import { useIntl } from 'react-intl';
import { Alert, Button, Skeleton } from '@mui/material';
import CavingPracticeContent from '@/components/appli/CavingPractice';
import { HelmetIcon } from '@/components/appli/CavingPractice/PracticeIcons';
import PageContainer from '@/components/common/Layouts/PageContainer';
import PageHeader from '@/components/common/Layouts/PageHeader';
import { usePerson, useUserProperties } from '@/hooks';

const CavingPracticePage = () => {
  const { formatMessage } = useIntl();
  const userId = useUserProperties()?.id;
  const { data: person, isError, isPaused, refetch } = usePerson(userId);
  return (
    <PageContainer>
      <PageHeader
        title={formatMessage({ id: 'My caving practice' })}
        icon={
          <HelmetIcon
            fontSize="inherit"
            color="secondary"
            sx={{ marginInlineEnd: 1 }}
          />
        }
      />
      {(isError || isPaused) && (
        <Alert
          severity="error"
          action={
            <Button onClick={() => refetch()}>
              {formatMessage({ id: 'Retry' })}
            </Button>
          }>
          {formatMessage({ id: 'genericError' })}
        </Alert>
      )}
      {!person && !isError && !isPaused && (
        <Skeleton variant="rounded" height={240} />
      )}
      {person && String(person.id) === String(userId) && (
        <CavingPracticeContent key={userId} person={person} canManage isOwner />
      )}
    </PageContainer>
  );
};
export default CavingPracticePage;
