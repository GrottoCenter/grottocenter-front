import { useParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import Person from '../../components/appli/Person/Person';
import { usePerson } from '../../hooks';

const PersonPage = () => {
  const { personId } = useParams();
  const {
    data: person,
    error,
    isPending,
    isPaused,
    refetch
  } = usePerson(personId);

  let title = person?.nickname ?? '';
  if (person?.name && person?.surname)
    title = `${person.name} ${person.surname}`;
  usePageTitle({ title: error || person?.isDeleted ? null : title });

  return (
    <Person
      key={personId}
      isLoading={isPending}
      person={person}
      title={title}
      error={error}
      isPaused={isPaused}
      onRetry={refetch}
    />
  );
};
export default PersonPage;
