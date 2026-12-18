import React, { lazy, Suspense, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useParams } from 'react-router-dom';
import Skeleton from '@mui/material/Skeleton';
import { Box, Card, CircularProgress, useMediaQuery } from '@mui/material';
import { Download } from '@mui/icons-material';
import CreateIcon from '@mui/icons-material/Create';
import DeleteIcon from '@mui/icons-material/Delete';
import ShareIcon from '@mui/icons-material/Share';
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined';
import PermMediaOutlinedIcon from '@mui/icons-material/PermMediaOutlined';
import BiotechIcon from '@mui/icons-material/Biotech';
import { usePostDeletion } from '@/hooks/usePostDeletion';
import PageBreadcrumbs, {
  BREADCRUMB_ROW_SX
} from '@/components/common/Layouts/PageBreadcrumbs';
import { INFO_SECTION_DIVIDER_SX } from '@/components/common/InfoPanel';
import { useUserProperties } from '@/hooks/useUserProperties';
import AppLink from '../../common/AppLink';

import {
  useDeleteCave,
  useRestoreCave,
  usePermissions,
  useSharePage
} from '../../../hooks';
import PageContainer from '../../common/Layouts/PageContainer';
import PageHeader from '../../common/Layouts/PageHeader';
import PageTabs from '../../common/Layouts/PageTabs';
import SectionStack from '../../common/Layouts/SectionStack';
import ResponsiveActions from '../../common/Layouts/ResponsiveActions';
import ScrollableContent from '../../common/Layouts/Fixed/ScrollableContent';
import CustomIcon from '../../common/CustomIcon';
import GuidelinesGrouped from '../Guidelines/GuidelinesGrouped';
import EntrancesMap from './EntrancesMap';
import Properties, { ExploringOrganizations } from './Properties';
import Science from '../Science';
import { NetworkForm } from '../EntitiesForm';
import StandardDialog from '../../common/StandardDialog';
import ContributionMetadata from '../../common/Contribution/ContributionMetadata';
import FetchErrorState from '../../common/FetchErrorState';
import Documents from './Documents';
import EntrancesList from './EntrancesList';
import Descriptions from '../Descriptions';
import { CavePropTypes } from '../../../types/cave.type';
import {
  DeletedCard,
  DeleteConfirmationDialog,
  DELETED_ENTITIES
} from '../../common/card/Deleted';

const PdfExport = lazy(() => import('@/components/appli/PdfExport'));

export const Network = ({
  isLoading,
  error,
  isPaused = false,
  onRetry = null,
  cave,
  isPreview = false
}) => {
  const { formatMessage } = useIntl();
  const isCompact = useMediaQuery(theme => theme.breakpoints.down('sm'));
  const { caveId: routeCaveId } = useParams();
  const caveId = routeCaveId ?? cave?.id;
  const { isAuth, isAdmin, isModerator } = usePermissions();
  const deleteMutation = useDeleteCave();
  const restoreMutation = useRestoreCave();
  const [isPdfExportOpen, setIsPdfExportOpen] = useState(false);
  const [hasOpenedPdfExport, setHasOpenedPdfExport] = useState(false);
  const userId = useUserProperties()?.id ?? null;
  const [isEditing, setEditing] = useState(false);
  const [selectedEntrancesId, setSelectedEntrancesId] = useState([]);
  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] =
    useState(false);
  const [isDeleteConfirmationPermanent, setIsDeleteConfirmationPermanent] =
    useState(false);
  const { onDeleted } = usePostDeletion({
    entityType: DELETED_ENTITIES.network
  });
  const onDeletePress = async (entityId, isPermanent) => {
    await deleteMutation.mutateAsync({ id: caveId, entityId, isPermanent });
    onDeleted(entityId, isPermanent);
  };
  const handleShare = useSharePage();

  const isActionLoading = deleteMutation.isPending || restoreMutation.isPending;
  const country = cave?.entrances?.[0]?.country;

  let onDelete = null;
  if (!cave?.isDeleted && isAuth && (isModerator || isAdmin)) {
    onDelete = () => {
      setIsDeleteConfirmationPermanent(false);
      setIsDeleteConfirmationOpen(true);
    };
  }

  const onRestorePress = () => {
    restoreMutation.mutate({ id: caveId });
  };

  const handleToggleSelection = id => {
    setSelectedEntrancesId(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const canEdit = !isPreview && isAuth && cave && !cave.isDeleted;

  const entrancesMap = (
    <EntrancesMap
      key="map"
      isLoading={isLoading}
      entrances={cave?.entrances ?? []}
      selectedEntrancesId={selectedEntrancesId}
    />
  );
  const overviewProperties = (
    <Properties
      key="properties"
      isLoading={isLoading}
      cave={cave}
      showOrganizations={!isCompact}
    />
  );

  const actions = cave ? (
    <ResponsiveActions
      items={[
        {
          key: 'pdf',
          icon: <Download />,
          label: formatMessage({ id: 'pdf.download' }),
          onClick: () => {
            setHasOpenedPdfExport(true);
            setIsPdfExportOpen(true);
          }
        },
        {
          key: 'share',
          icon: <ShareIcon />,
          label: formatMessage({ id: 'Copy link' }),
          onClick: handleShare
        },
        {
          key: 'edit',
          icon: <CreateIcon />,
          label: formatMessage({ id: 'Edit properties' }),
          onClick: () => setEditing(true),
          hidden: !canEdit
        },
        {
          key: 'delete',
          icon: <DeleteIcon />,
          label: formatMessage({ id: 'Delete' }),
          onClick: onDelete,
          hidden: !onDelete,
          destructive: true
        }
      ]}
    />
  ) : null;

  const breadcrumb =
    country || (cave?.massifs?.length ?? 0) > 0 ? (
      <PageBreadcrumbs>
        {country && (
          <AppLink
            to={`/ui/countries/${country}`}
            underline="hover"
            color="inherit"
            sx={BREADCRUMB_ROW_SX}>
            <CustomIcon type="country" size={16} />
            {country}
          </AppLink>
        )}
        {(cave?.massifs?.length ?? 0) > 0 && (
          <Box sx={BREADCRUMB_ROW_SX}>
            {cave.massifs.map((massif, index) => (
              <React.Fragment key={massif.id}>
                {index > 0 && <span>·</span>}
                <AppLink
                  to={`/ui/massifs/${massif.id}`}
                  underline="hover"
                  color="inherit"
                  sx={BREADCRUMB_ROW_SX}>
                  <CustomIcon type="massif" size={16} />
                  {massif.name}
                </AppLink>
              </React.Fragment>
            ))}
          </Box>
        )}
      </PageBreadcrumbs>
    ) : null;

  const tabs = [
    {
      id: 'information',
      label: formatMessage({ id: 'Information' }),
      icon: <ExploreOutlinedIcon fontSize="small" />
    },
    {
      id: 'documents',
      label: formatMessage({ id: 'Documents' }),
      icon: <PermMediaOutlinedIcon fontSize="small" />,
      count: cave?.documents?.length,
      disabled: !!cave && !isAuth && !cave.documents?.length
    },
    // FIXME: 'science' tab is admin-only until the Science API is available.
    // Remove the isAdmin filter once the API is integrated.
    ...(isAdmin
      ? [
          {
            id: 'science',
            label: formatMessage({ id: 'Science' }),
            icon: <BiotechIcon fontSize="small" />
          }
        ]
      : [])
  ];

  return (
    <PageContainer>
      <div>
        <PageHeader
          title={cave?.name ?? (isLoading ? undefined : '')}
          icon={<CustomIcon type="network" />}
          subheader={breadcrumb}
          actions={isPreview ? null : actions}
        />

        <PageTabs tabs={isPreview ? [] : tabs}>
          {/* Tab 0 — Information */}
          <div>
            {isLoading && (
              <SectionStack>
                <Card sx={{ p: 2 }}>
                  <Skeleton height={300} />
                  <Skeleton height={100} />
                  <Skeleton height={100} />
                  <Skeleton height={100} />
                </Card>
              </SectionStack>
            )}
            {(error || isPaused) && (
              <SectionStack>
                <Card sx={{ p: 2 }}>
                  <FetchErrorState
                    error={error}
                    isPaused={isPaused}
                    onRetry={onRetry}
                    messageId="Error, the network data you are looking for is not available."
                  />
                </Card>
              </SectionStack>
            )}
            {cave && (
              <SectionStack>
                {cave.isDeleted && (
                  <DeletedCard
                    entityType={DELETED_ENTITIES.network}
                    entity={cave}
                    isLoading={isActionLoading}
                    error={restoreMutation.error}
                    onRestorePress={
                      !isPreview && isAuth && (isAdmin || isModerator)
                        ? onRestorePress
                        : null
                    }
                    onPermanentDeletePress={
                      !isPreview && isAuth && isAdmin
                        ? () => {
                            setIsDeleteConfirmationPermanent(true);
                            setIsDeleteConfirmationOpen(true);
                          }
                        : null
                    }
                  />
                )}
                <DeleteConfirmationDialog
                  entityType={DELETED_ENTITIES.network}
                  entityId={cave.id}
                  entityName={cave.name}
                  existingRedirectId={cave.isDeleted ? cave.redirectTo : null}
                  isOpen={isDeleteConfirmationOpen}
                  isLoading={isActionLoading}
                  error={deleteMutation.error}
                  isPermanent={isDeleteConfirmationPermanent}
                  isSearchMandatory={
                    isDeleteConfirmationPermanent &&
                    (cave?.entrances ?? []).length > 0
                  }
                  onClose={() => {
                    setIsDeleteConfirmationOpen(false);
                    deleteMutation.reset();
                  }}
                  onConfirmation={entity =>
                    onDeletePress(entity?.id, isDeleteConfirmationPermanent)
                  }
                />
                <ScrollableContent
                  content={
                    <>
                      <Box
                        sx={theme => ({
                          display: 'flex',
                          flexDirection: { xs: 'column', sm: 'row' },
                          gap: { xs: 1.5, sm: 3 },
                          [theme.breakpoints.down('sm')]: {
                            '& > :not(:empty) + *': INFO_SECTION_DIVIDER_SX
                          }
                        })}>
                        <Box
                          sx={{
                            flex: 1,
                            minWidth: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1.5,
                            '&:empty': { display: { xs: 'none', sm: 'flex' } },
                            '& > * + *': INFO_SECTION_DIVIDER_SX
                          }}>
                          {isCompact
                            ? [overviewProperties, entrancesMap]
                            : [entrancesMap, overviewProperties]}
                        </Box>
                        <Box sx={{ flex: 1, overflow: 'auto' }}>
                          <EntrancesList
                            inline
                            isLoading={isLoading}
                            entrances={cave?.entrances ?? []}
                            selectedEntrancesId={selectedEntrancesId}
                            onToggleSelection={handleToggleSelection}
                          />
                        </Box>
                        {isCompact && (
                          <ExploringOrganizations
                            organizations={cave.exploringOrganizations}
                          />
                        )}
                      </Box>
                      <ContributionMetadata
                        createdBy={cave.author}
                        createdAt={cave.dateInscription}
                        updatedBy={cave.reviewer}
                        updatedAt={cave.dateReviewed}
                        language={cave.language}
                      />
                    </>
                  }
                />
                {cave.guidelines && (
                  <GuidelinesGrouped guidelines={cave.guidelines} />
                )}
                <Descriptions
                  descriptions={cave.descriptions}
                  entityType="cave"
                  entityId={cave.id}
                  isEditAllowed={!isPreview && !cave.isDeleted}
                />
                {!isPreview && isAuth && (
                  <StandardDialog
                    fullScreenOnMobile
                    maxWidth="md"
                    open={isEditing}
                    onClose={() => setEditing(false)}
                    title={formatMessage({ id: 'Network edition' })}>
                    <NetworkForm networkValues={{ ...cave }} />
                  </StandardDialog>
                )}
              </SectionStack>
            )}
          </div>
          {!isPreview && (
            <SectionStack>
              {isLoading && <Skeleton height={160} />}
              {(error || isPaused) && (
                <FetchErrorState
                  error={error}
                  isPaused={isPaused}
                  onRetry={onRetry}
                />
              )}
              {cave && <Documents cave={cave} />}
            </SectionStack>
          )}
          {/* FIXME: Science panel is admin-only until the Science API is available. */}
          {/* WARNING: this must stay in sync with the 'science' entry in the tabs array above.
            PageTabs matches children to tabs by position. React.Children.toArray strips `false`,
            so `{isAdmin && <Science />}` works — but returning null or wrapping in a div would
            silently shift all subsequent tab panels. */}
          {!isPreview && isAdmin && (
            <SectionStack>
              <Science caveId={caveId} />
            </SectionStack>
          )}
        </PageTabs>
        {hasOpenedPdfExport && cave && (
          <Suspense
            fallback={
              <CircularProgress
                aria-label={formatMessage({ id: 'Loading ...' })}
              />
            }>
            <PdfExport
              key={`${cave.id}-${userId}-${isAdmin}`}
              entity={cave}
              entityType="network"
              isAdmin={isAdmin}
              open={isPdfExportOpen}
              onClose={() => setIsPdfExportOpen(false)}
            />
          </Suspense>
        )}
      </div>
    </PageContainer>
  );
};

Network.propTypes = {
  isLoading: PropTypes.bool.isRequired,
  error: PropTypes.shape({}),
  isPaused: PropTypes.bool,
  onRetry: PropTypes.func,
  cave: CavePropTypes,
  isPreview: PropTypes.bool
};

export default Network;
