import { useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Button, LinearProgress } from '@mui/material';
import Alert from '@/components/common/Alert';
import AppLink from '@/components/common/AppLink';
import SectionStack from '@/components/common/Layouts/SectionStack';
import PracticeEntrancesMap from '@/components/common/Maps/MapClusters/PracticeEntrancesMap';
import { useUpdateEntrancePractice } from '@/hooks/mutations/useUpdateEntrancePractice';
import { organizationQueryOptions } from '@/hooks/queries/useOrganization';
import { resetAdvancedSearch } from '@/hooks/queries/useAdvancedSearch';
import {
  filterPractice,
  GOAL,
  VISITED,
  hasPracticeCoordinates
} from '@/utils/entrancePractice';
import { PersonPropTypes } from '@/types/person.type';
import PracticeOrganizations from './PracticeOrganizations';
import PracticeEntrancesSection from './PracticeEntrancesSection';

// Profiles only include a membership summary. Share the detail cache with
// organization pages and keep a missing or deleted club off the map.
const combineOrganizations = results => ({
  points: results
    .map(result => result.data)
    .filter(
      item =>
        item &&
        !item.isDeleted &&
        !item.redirectTo &&
        hasPracticeCoordinates(item)
    ),
  isLoading: results.some(result => result.isLoading)
});

const CavingPracticeContent = ({
  person,
  canManage = false,
  isOwner = false
}) => {
  const { formatMessage } = useIntl();
  // SearchCaveForm and SearchOrganizationForm share a single advanced search.
  const [activeSearch, setSearch] = useState(null);
  const setActiveSearch = next => {
    resetAdvancedSearch();
    setSearch(next);
  };
  const [goalSearch, setGoalSearch] = useState('');
  const [visitedSearch, setVisitedSearch] = useState('');
  const { updateStatus, savingIds } = useUpdateEntrancePractice(person.id);
  const goals = useMemo(
    () => filterPractice(person.goalEntrances ?? [], goalSearch),
    [person.goalEntrances, goalSearch]
  );
  const visited = useMemo(
    () => filterPractice(person.exploredEntrances ?? [], visitedSearch),
    [person.exploredEntrances, visitedSearch]
  );
  const totalGoals = person.goalEntrances?.length ?? 0;
  const totalVisited = person.exploredEntrances?.length ?? 0;

  const memberships = (person.organizations ?? []).filter(
    org => !org.isDeleted && !org.redirectTo
  );
  const { points: organizations, isLoading } = useQueries({
    queries: memberships.map(org => organizationQueryOptions(org.id)),
    combine: combineOrganizations
  });
  const hasCoordinates =
    organizations.length > 0 ||
    person.goalEntrances?.some(hasPracticeCoordinates) ||
    person.exploredEntrances?.some(hasPracticeCoordinates);
  return (
    <SectionStack>
      {isOwner && !canManage && (
        <Button component={AppLink} to="/ui/caving-practice" variant="outlined">
          {formatMessage({ id: 'practice.manage' })}
        </Button>
      )}
      {isLoading && !hasCoordinates && (
        <LinearProgress aria-label={formatMessage({ id: 'Organizations' })} />
      )}
      {!isLoading &&
        !hasCoordinates &&
        totalGoals + totalVisited + memberships.length > 0 && (
          <Alert
            severity="info"
            content={formatMessage({ id: 'practice.noCoordinates' })}
          />
        )}
      {hasCoordinates && (
        <PracticeEntrancesMap
          goals={goals}
          visited={visited}
          organizations={organizations}
          isLoadingOrganizations={isLoading}
        />
      )}
      <PracticeOrganizations
        person={person}
        canManage={canManage}
        isOrgSearchVisible={activeSearch === 'organizations'}
        setIsOrgSearchVisible={open =>
          setActiveSearch(open ? 'organizations' : null)
        }
      />
      {[GOAL, VISITED].map(status => (
        <PracticeEntrancesSection
          key={status}
          status={status}
          entrances={status === GOAL ? goals : visited}
          total={status === GOAL ? totalGoals : totalVisited}
          search={status === GOAL ? goalSearch : visitedSearch}
          onSearch={status === GOAL ? setGoalSearch : setVisitedSearch}
          updateStatus={canManage ? updateStatus : undefined}
          savingIds={savingIds}
          isAdding={activeSearch === status}
          onToggleAdd={open => setActiveSearch(open ? status : null)}
        />
      ))}
    </SectionStack>
  );
};

CavingPracticeContent.propTypes = {
  person: PersonPropTypes.isRequired,
  canManage: PropTypes.bool,
  isOwner: PropTypes.bool
};
export default CavingPracticeContent;
