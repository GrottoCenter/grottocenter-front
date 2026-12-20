import { useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { LinearProgress, Stack } from '@mui/material';
import SearchCaveForm from '@/components/appli/Form/SearchCaveForm';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import EntitiesList from '@/components/common/entitiesList/EntitiesList';
import Alert from '@/components/common/Alert';
import SearchInput from '@/components/common/SearchInput';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { PracticeEntrancePropTypes } from '@/types/person.type';
import { GOAL, VISITED } from '@/utils/entrancePractice';
import EntrancePracticeButton from './EntrancePracticeButton';

const PracticeEntrancesSection = ({
  status,
  entrances,
  total,
  search,
  onSearch,
  updateStatus,
  savingIds,
  isAdding,
  onToggleAdd
}) => {
  const { formatMessage } = useIntl();
  const section = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isGoal = status === GOAL;
  const title = formatMessage({
    id: isGoal ? 'practice.goals' : 'Visited entrances'
  });
  const addLabel = formatMessage({
    id: isGoal ? 'practice.addGoal' : 'practice.addVisitedEntrance'
  });
  const emptyLabel = isGoal
    ? 'practice.emptyGoals'
    : 'No visited entrances yet';
  const focusSection = () => section.current?.focus({ preventScroll: true });
  // Keep the original anchor for existing links to the visited entrances.
  const anchorId = isGoal ? 'goals' : 'related-caves';

  const addEntrances = async selected => {
    setIsSubmitting(true);
    onToggleAdd(false);
    focusSection();
    const entrancesToAdd = selected.map(item => ({
      id: item.id ?? item['@id'],
      name: item.name
    }));
    try {
      await updateStatus(entrancesToAdd, status);
    } catch {
      // Each failed change is reported by the mutation.
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderAction = entrance => (
    <EntrancePracticeButton
      entrance={entrance}
      status={status}
      isSaving={savingIds.includes(String(entrance.id))}
      updateStatus={updateStatus}
      onMoved={focusSection}
    />
  );

  return (
    <ScrollableContent
      anchorId={anchorId}
      title={title}
      dense
      defaultExpanded={Boolean(updateStatus) || total > 0}
      count={
        search
          ? formatMessage(
              { id: 'practice.filtered' },
              { count: entrances.length, total }
            )
          : total
      }
      icon={
        updateStatus && (
          <SectionCreateButton
            isOpen={isAdding}
            onToggle={() => onToggleAdd(!isAdding)}
            label={formatMessage({ id: 'Add' })}
            aria-label={addLabel}
            tooltip={addLabel}
            openTooltip={formatMessage({ id: 'Cancel' })}
            showLabelOnMobile
            testId={isGoal ? 'add-goal' : 'add-visited-entrance'}
            disabled={isSubmitting || savingIds.length > 0}
          />
        )
      }>
      <Stack
        ref={section}
        tabIndex={-1}
        role="region"
        aria-label={title}
        spacing={1.5}>
        {isSubmitting && <LinearProgress aria-label={addLabel} />}
        {isAdding && (
          <SearchCaveForm
            onSubmit={addEntrances}
            submitLabel={formatMessage({
              id: isGoal ? 'practice.markGoal' : 'entrance.markAsVisited'
            })}
          />
        )}
        {(total > 0 || search) && (
          <SearchInput
            value={search}
            onChange={onSearch}
            placeholder={formatMessage({ id: 'practice.search' })}
            clearable
          />
        )}
        {entrances.length === 0 && !isAdding && !isSubmitting && (
          <Alert
            disableMargins
            severity="info"
            content={formatMessage({
              id: total > 0 ? 'No results' : emptyLabel
            })}
          />
        )}
        <EntitiesList
          type="entrance"
          entities={entrances}
          renderAction={updateStatus && renderAction}
        />
      </Stack>
    </ScrollableContent>
  );
};

PracticeEntrancesSection.propTypes = {
  status: PropTypes.oneOf([GOAL, VISITED]).isRequired,
  entrances: PropTypes.arrayOf(PracticeEntrancePropTypes).isRequired,
  total: PropTypes.number.isRequired,
  search: PropTypes.string.isRequired,
  onSearch: PropTypes.func.isRequired,
  updateStatus: PropTypes.func,
  savingIds: PropTypes.arrayOf(PropTypes.string).isRequired,
  isAdding: PropTypes.bool.isRequired,
  onToggleAdd: PropTypes.func.isRequired
};
export default PracticeEntrancesSection;
