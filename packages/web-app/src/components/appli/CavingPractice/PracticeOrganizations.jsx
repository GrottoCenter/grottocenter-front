import { useState, useCallback } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Typography } from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import PersonRemoveIcon from '@mui/icons-material/PersonRemove';
import Alert from '@/components/common/Alert';
import EntitiesList from '@/components/common/entitiesList/EntitiesList';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import SearchOrganizationForm from '@/components/appli/Form/SearchOrganizationForm';
import { useJoinOrganization, useLeaveOrganization } from '@/hooks';
import { PersonPropTypes } from '@/types/person.type';

const PracticeOrganizations = ({
  person,
  canManage,
  isOrgSearchVisible,
  setIsOrgSearchVisible
}) => {
  const { formatMessage } = useIntl();
  const userId = person.id;
  const [pendingLeaveOrg, setPendingLeaveOrg] = useState(null);
  const joinOrganizationMutation = useJoinOrganization();
  const leaveOrganizationMutation = useLeaveOrganization();

  const handleJoinOrganization = useCallback(
    async organizations => {
      if (!userId || organizations.length === 0) return;
      try {
        await Promise.all(
          organizations.map(org =>
            joinOrganizationMutation.mutateAsync({
              caverId: userId,
              organizationId: org.id
            })
          )
        );
        setIsOrgSearchVisible(false);
      } catch {
        // join failed — leave the search form open so the user can retry
      }
    },
    [userId, joinOrganizationMutation, setIsOrgSearchVisible]
  );

  const requestLeaveOrganization = useCallback(
    organizationId => {
      const org = (person?.organizations ?? []).find(
        o => o.id === organizationId
      );
      setPendingLeaveOrg({ id: organizationId, label: org?.name });
    },
    [person?.organizations]
  );

  const handleConfirmLeaveOrg = useCallback(async () => {
    if (!pendingLeaveOrg || !userId) return;
    const { id } = pendingLeaveOrg;
    try {
      await leaveOrganizationMutation.mutateAsync({
        caverId: userId,
        organizationId: id
      });
    } catch {
      // Toast is emitted globally by mutationCache.onError — the button
      // handler is fire-and-forget so an escaping rejection would surface
      // as an unhandled promise rejection.
    } finally {
      setPendingLeaveOrg(null);
    }
  }, [userId, pendingLeaveOrg, leaveOrganizationMutation]);

  const nbOrganizations = (person?.organizations ?? []).length;

  return (
    <>
      <ScrollableContent
        anchorId="organizations"
        title={formatMessage({ id: 'Organizations' })}
        dense
        defaultExpanded={canManage || nbOrganizations > 0}
        count={nbOrganizations}
        icon={
          canManage ? (
            <SectionCreateButton
              disabled={joinOrganizationMutation.isPending}
              showLabelOnMobile
              isOpen={isOrgSearchVisible}
              onToggle={() => setIsOrgSearchVisible(!isOrgSearchVisible)}
              label={formatMessage({ id: 'Join' })}
              tooltip={formatMessage({ id: 'Join' })}
              openTooltip={formatMessage({ id: 'Cancel this search' })}
              icon={<PersonAddIcon />}
            />
          ) : null
        }
        content={
          <>
            {isOrgSearchVisible && (
              <SearchOrganizationForm onSubmit={handleJoinOrganization} />
            )}
            <EntitiesList
              type="organization"
              entities={person?.organizations}
              onItemRemove={canManage ? requestLeaveOrganization : undefined}
              toolTipTitle={formatMessage({ id: 'Leave organization' })}
              removeIcon={<PersonRemoveIcon />}
              emptyMessage={
                !isOrgSearchVisible && (
                  <Alert
                    severity="info"
                    disableMargins
                    content={formatMessage({
                      id: 'This person is not a member of any organization yet.'
                    })}
                  />
                )
              }
            />
          </>
        }
      />
      <ConfirmationDialog
        open={!!pendingLeaveOrg}
        onClose={() => setPendingLeaveOrg(null)}
        title={formatMessage({ id: 'Leave organization' })}
        isBusy={leaveOrganizationMutation.isPending}
        onConfirm={handleConfirmLeaveOrg}
        confirmLabel={formatMessage({ id: 'Leave' })}
        color="error">
        {formatMessage(
          { id: 'Are you sure you want to leave {name}?' },
          {
            name: (
              <Typography
                component="span"
                sx={{
                  fontWeight: 700
                }}>
                {pendingLeaveOrg?.label ?? '?'}
              </Typography>
            )
          }
        )}
      </ConfirmationDialog>
    </>
  );
};
PracticeOrganizations.propTypes = {
  person: PersonPropTypes.isRequired,
  canManage: PropTypes.bool.isRequired,
  isOrgSearchVisible: PropTypes.bool.isRequired,
  setIsOrgSearchVisible: PropTypes.func.isRequired
};
export default PracticeOrganizations;
