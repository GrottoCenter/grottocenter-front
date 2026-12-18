import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Divider, Typography } from '@mui/material';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import PermMediaOutlinedIcon from '@mui/icons-material/PermMediaOutlined';

import { PersonPropTypes } from '@/types/person.type';
import PageTabs from '@/components/common/Layouts/PageTabs';
import SectionStack from '@/components/common/Layouts/SectionStack';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import DocumentReferences, {
  DocumentReferencesSubheader
} from '@/components/common/DocumentsList/OrganizationDocumentReferences';
import { HelmetIcon } from '@/components/appli/CavingPractice/PracticeIcons';
import CavingPracticeContent from '@/components/appli/CavingPractice';
import PersonProperties from '@/components/common/Person/PersonProperties';
import ProfileAvatar from '@/components/common/ProfileAvatar';
import InfoSection from '@/components/common/InfoSection';

const CaverBody = ({ person, isOwner }) => {
  const { formatMessage } = useIntl();
  const nbOrganizations = (person.organizations ?? []).length;
  const totalActivities =
    nbOrganizations +
    (person.exploredEntrances?.length ?? 0) +
    (person.goalEntrances?.length ?? 0);
  const nbDocuments = person.authoredCount ?? 0;

  const tabs = [
    {
      id: 'profil',
      label: formatMessage({ id: 'Profile' }),
      icon: <AccountCircleOutlinedIcon fontSize="small" />
    },
    {
      id: 'activities',
      label: formatMessage({ id: 'Caving practice' }),
      icon: <HelmetIcon fontSize="small" />,
      lazy: true,
      count: totalActivities,
      disabled: !isOwner && totalActivities === 0
    },
    {
      id: 'documents',
      label: formatMessage({ id: 'Documents' }),
      icon: <PermMediaOutlinedIcon fontSize="small" />,
      count: nbDocuments,
      disabled: nbDocuments === 0
    }
  ];

  return (
    <PageTabs tabs={tabs}>
      {/* Tab Profil */}
      <div>
        <SectionStack>
          <ScrollableContent
            content={
              <Box data-testid="caver-profile">
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'minmax(0, 1fr)',
                      sm: 'auto minmax(0, 1fr)'
                    },
                    gap: { xs: 2, sm: 3 },
                    alignItems: 'start'
                  }}>
                  <ProfileAvatar
                    avatarUrl={person.avatarUrl}
                    name={person.nickname}
                    size={96}
                  />
                  <PersonProperties person={person} showId={false} />
                </Box>
                {person.customMessage && (
                  <>
                    <Divider sx={{ my: 3 }} />
                    <InfoSection
                      component="h2"
                      title={formatMessage({ id: 'profile.about' })}>
                      <Typography
                        sx={{
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'anywhere',
                          maxWidth: '75ch'
                        }}>
                        {person.customMessage}
                      </Typography>
                    </InfoSection>
                  </>
                )}
              </Box>
            }
          />
        </SectionStack>
      </div>

      <div>
        <CavingPracticeContent person={person} isOwner={isOwner} />
      </div>

      {/* Tab Documents */}
      <div>
        <SectionStack>
          <ScrollableContent
            dense
            collapsible={false}
            title={formatMessage({ id: 'Documents' })}
            count={nbDocuments}
            subheader={
              <DocumentReferencesSubheader
                visibleCount={person.documents?.length ?? 0}
                totalCount={nbDocuments}
              />
            }
            content={
              <DocumentReferences
                documents={person.documents}
                totalCount={nbDocuments}
                searchFilter={{
                  'authors.nickname': person.nickname ?? ''
                }}
              />
            }
          />
        </SectionStack>
      </div>
    </PageTabs>
  );
};

CaverBody.propTypes = {
  person: PersonPropTypes.isRequired,
  isOwner: PropTypes.bool.isRequired
};

export default CaverBody;
