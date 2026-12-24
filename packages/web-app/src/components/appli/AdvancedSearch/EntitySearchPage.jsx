import { Children, cloneElement, isValidElement } from 'react';
import PropTypes from 'prop-types';
import { Divider } from '@mui/material';
import useAdvancedSearchNavigation from '@/hooks/useAdvancedSearchNavigation';
import FixedContent from '../../common/Layouts/Fixed/FixedContent';
import CustomIcon from '../../common/CustomIcon';
import SearchResults from './SearchResults';

const ENTITY_ICON_TYPE = {
  entrances: 'entrance',
  documents: 'bibliography',
  massifs: 'massif',
  organizations: 'organization',
  persons: 'person'
};
const EMPTY_FILTER = {};
const EMPTY_LOCKED_FILTER = [];

const EntitySearchPage = ({
  title,
  icon,
  subheader,
  actions,
  entityType,
  children,
  initialFilter = EMPTY_FILTER
}) => {
  const iconType = ENTITY_ICON_TYPE[entityType] ?? 'entrance';
  const form = Children.toArray(children).find(isValidElement);
  const lockedFilter = form?.props.lockedFilter ?? EMPTY_LOCKED_FILTER;
  const { initialSearch, viewMode, onViewModeChange, scrollRestorationKey } =
    useAdvancedSearchNavigation(entityType, initialFilter, lockedFilter);
  const formKey = JSON.stringify([
    initialSearch.query,
    initialSearch.filter,
    initialSearch.matchAllFields
  ]);

  return (
    <FixedContent
      icon={icon ?? <CustomIcon type={iconType} />}
      title={title}
      subheader={subheader}
      action={actions}
      scrollRestorationKey={scrollRestorationKey}
      content={
        <>
          {Children.map(children, child =>
            isValidElement(child)
              ? cloneElement(child, { initialSearch, key: formKey })
              : child
          )}
          <Divider sx={{ my: 1 }} />
          <SearchResults
            entityType={entityType}
            viewMode={viewMode}
            onViewModeChange={onViewModeChange}
          />
        </>
      }
    />
  );
};

EntitySearchPage.propTypes = {
  title: PropTypes.oneOfType([PropTypes.string, PropTypes.node]).isRequired,
  icon: PropTypes.node,
  subheader: PropTypes.node,
  actions: PropTypes.node,
  entityType: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
  initialFilter: PropTypes.shape({})
};

export default EntitySearchPage;
