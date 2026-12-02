import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Divider } from '@mui/material';

import SectionCreateButton from '@/components/common/SectionCreateButton';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';
import ScrollableContent from '../../common/Layouts/Fixed/ScrollableContent';
import Alert from '../../common/Alert';

const ScienceSection = ({ caveId }) => {
  const { formatMessage } = useIntl();

  return (
    <ScrollableContent
      dense
      anchorId="science"
      defaultExpanded
      title={formatMessage({ id: 'Science' })}
      icon={
        <SectionCreateButton
          to={`/ui/observations/import?caveId=${caveId}&locked=true`}
          label={formatMessage({ id: 'New' })}
          tooltip={formatMessage({ id: 'Import observations' })}
          icon={<EntityIcon iconType="scientific_observation" size={20} />}
        />
      }
      content={
        <>
          <Divider aria-hidden sx={{ mb: 1 }} />
          <Alert
            severity="info"
            content={formatMessage({
              id: 'Science data integration in progress.'
            })}
          />
        </>
      }
    />
  );
};

ScienceSection.propTypes = {
  caveId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired
};

export default ScienceSection;
