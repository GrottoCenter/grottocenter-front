import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box } from '@mui/material';

import InfoPanel, {
  INFO_SECTION_DIVIDER_SX
} from '@/components/common/InfoPanel';
import NetworkDefinitionHelp from '@/components/common/NetworkDefinitionHelp';
import {
  DepthProperty,
  LengthProperty,
  DivingProperty,
  TemperatureProperty,
  OrganizationProperty
} from '../../common/CaveProperties';

export const ExploringOrganizations = ({ organizations }) => {
  const { formatMessage } = useIntl();
  if (!organizations?.length) return null;

  return (
    <InfoPanel
      framed={false}
      title={formatMessage({ id: 'Exploring organizations' })}
      titleVariant="h4">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, 1fr)',
            md: 'repeat(3, 1fr)',
            lg: 'repeat(4, 1fr)'
          }
        }}>
        {organizations.map(org => (
          <OrganizationProperty key={org.id} organization={org} />
        ))}
      </Box>
    </InfoPanel>
  );
};

ExploringOrganizations.propTypes = {
  organizations: PropTypes.arrayOf(OrganizationProperty.propTypes.organization)
};

const Properties = ({ isLoading, cave, showOrganizations = true }) => {
  const { formatMessage } = useIntl();
  if (!cave) return null;

  const hasCharacteristics = Boolean(
    cave.depth || cave.length || cave.isDiving || cave.temperature
  );
  const hasOrganizations =
    showOrganizations && cave.exploringOrganizations?.length > 0;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        '& > * + *': INFO_SECTION_DIVIDER_SX
      }}>
      <InfoPanel
        framed={false}
        title={formatMessage({ id: 'Characteristics' })}
        titleAction={<NetworkDefinitionHelp />}
        titleVariant="h4">
        {hasCharacteristics && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 0.5
            }}>
            <DepthProperty depth={cave.depth} isLoading={isLoading} />
            <LengthProperty length={cave.length} isLoading={isLoading} />
            <TemperatureProperty
              temperature={cave.temperature}
              isLoading={isLoading}
            />
            <DivingProperty isDiving={cave.isDiving} isLoading={isLoading} />
          </Box>
        )}
      </InfoPanel>
      {hasOrganizations && (
        <ExploringOrganizations organizations={cave.exploringOrganizations} />
      )}
    </Box>
  );
};

Properties.propTypes = {
  isLoading: PropTypes.bool.isRequired,
  showOrganizations: PropTypes.bool,
  cave: PropTypes.shape({
    id: PropTypes.number.isRequired,
    depth: PropTypes.number,
    length: PropTypes.number,
    temperature: PropTypes.number,
    isDiving: PropTypes.bool,
    exploringOrganizations: ExploringOrganizations.propTypes.organizations
  })
};

export default Properties;
