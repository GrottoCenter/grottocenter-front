import { useSearchParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import { DEFAULT_PERSON_TYPE, isPersonType } from '@/utils/personTypes';
import EntitySearchPage from '../components/appli/AdvancedSearch/EntitySearchPage';
import PersonSearch from '../components/appli/AdvancedSearch/PersonSearch';

const PersonsSearchPage = () => {
  const title = usePageTitle({ messageId: 'Persons' });
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('type');
  const initialType = isPersonType(requestedType)
    ? requestedType
    : DEFAULT_PERSON_TYPE;
  return (
    <EntitySearchPage
      key={initialType}
      title={title}
      entityType="persons"
      initialFilter={{ type: initialType }}>
      <PersonSearch initialType={initialType} />
    </EntitySearchPage>
  );
};

export default PersonsSearchPage;
