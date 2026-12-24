import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { useIntl } from 'react-intl';
import { useNavigate, useParams } from 'react-router-dom';

import PointOverview from '@/components/appli/Point/PointOverview';
import PointDocuments from '@/components/appli/Point/PointDocuments';
import PointObservations from '@/components/appli/Point/PointObservations';
import CustomIcon from '@/components/common/CustomIcon';
import {
  DeleteConfirmationDialog,
  Deleted,
  DeletedCard,
  DELETED_ENTITIES
} from '@/components/common/card/Deleted';
import PageContainer from '@/components/common/Layouts/PageContainer';
import PageHeader from '@/components/common/Layouts/PageHeader';
import EntityPageTabs from '@/components/common/Layouts/EntityPageTabs';
import ResponsiveActions from '@/components/common/Layouts/ResponsiveActions';
import SectionStack from '@/components/common/Layouts/SectionStack';
import { usePageTitle } from '@/hooks/usePageTitle';
import {
  useDeletePoint,
  useRestorePoint,
  usePoint,
  usePermissions,
  useOnlineStatus
} from '@/hooks';

const Point = () => {
  const { pointId } = useParams();
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const isOnline = useOnlineStatus();
  const query = usePoint(pointId);
  const point = query.data;
  const deleteMutation = useDeletePoint();
  const restoreMutation = useRestorePoint();
  const [isPrinting, setPrinting] = useState(false);
  // Print preview snapshots the DOM synchronously. Mount unvisited documents
  // with the point's embedded list before the browser takes that snapshot.
  useEffect(() => {
    const beforePrint = () => flushSync(() => setPrinting(true));
    const afterPrint = () => setPrinting(false);
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, []);

  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const [isDeletePermanent, setDeletePermanent] = useState(false);
  const isDeleted = Boolean(point?.isDeleted);
  const canModerate = permissions.isModerator || permissions.isAdmin;
  const hasError = query.error || query.isPaused;
  const isActionLoading = deleteMutation.isPending || restoreMutation.isPending;

  usePageTitle({ title: hasError || isDeleted ? null : point?.label });

  const handleDelete = async () => {
    await deleteMutation.mutateAsync({
      id: pointId,
      isPermanent: isDeletePermanent
    });
    if (isDeletePermanent) navigate('/ui/points', { replace: true });
  };

  const handleRestore = () => restoreMutation.mutate({ id: pointId });

  if (isDeleted && !canModerate) {
    return <Deleted entityType={DELETED_ENTITIES.point} entity={point} />;
  }

  return (
    <PageContainer>
      <PageHeader
        title={point?.label ?? (hasError ? '' : undefined)}
        icon={<CustomIcon type="point" />}
        actions={
          point ? (
            <ResponsiveActions
              loading={isActionLoading}
              loadingLabel={formatMessage({ id: 'Loading ...' })}
              items={[
                {
                  key: 'edit',
                  icon: <EditIcon />,
                  label: formatMessage({ id: 'Edit' }),
                  href: `/ui/points/${pointId}/edit`,
                  hidden: !permissions.isAuth || isDeleted,
                  disabled: !isOnline
                },
                {
                  key: 'delete',
                  icon: <DeleteIcon />,
                  label: formatMessage({ id: 'Delete' }),
                  onClick: () => {
                    setDeletePermanent(false);
                    setDeleteOpen(true);
                  },
                  destructive: true,
                  hidden: !permissions.isAuth || !canModerate || isDeleted,
                  disabled: !isOnline
                }
              ]}
            />
          ) : null
        }
      />
      <EntityPageTabs
        key={pointId}
        isLoading={query.isPending}
        error={query.error}
        isPaused={query.isPaused}
        onRetry={query.refetch}
        errorMessageId={
          query.error?.status === 404 ? 'points.notFound' : 'points.fetchError'
        }
        tabs={[
          {
            id: 'information'
          },
          ...(permissions.isAdmin
            ? [
                {
                  id: 'science',
                  count: point?.observationCount ?? point?.observations?.length
                }
              ]
            : []),
          {
            id: 'documents',
            lazy: !isPrinting,
            count: point?.documents?.length,
            disabled:
              Boolean(point) &&
              !permissions.isAuth &&
              (point.documents?.length ?? 0) === 0
          }
        ]}
        panels={{
          information: point && (
            <SectionStack>
              {isDeleted && (
                <DeletedCard
                  entityType={DELETED_ENTITIES.point}
                  entity={point}
                  isLoading={isActionLoading}
                  error={restoreMutation.error}
                  onRestorePress={canModerate ? handleRestore : null}
                  onPermanentDeletePress={
                    permissions.isAdmin
                      ? () => {
                          setDeletePermanent(true);
                          setDeleteOpen(true);
                        }
                      : null
                  }
                />
              )}
              <PointOverview point={point} />
            </SectionStack>
          ),
          science: permissions.isAdmin && point && (
            <PointObservations
              observations={point.observations}
              total={point.observationCount}
            />
          ),
          documents: point && (
            <PointDocuments
              isPrinting={isPrinting}
              pointId={point.id}
              documents={point.documents ?? []}
              isDeleted={isDeleted}
            />
          )
        }}
      />
      {!hasError && point && (
        <DeleteConfirmationDialog
          entityType={DELETED_ENTITIES.point}
          entityId={point.id}
          entityName={point.label}
          isOpen={isDeleteOpen}
          isLoading={deleteMutation.isPending}
          error={deleteMutation.error}
          isPermanent={isDeletePermanent}
          onClose={() => {
            setDeleteOpen(false);
            setDeletePermanent(false);
            deleteMutation.reset();
          }}
          onConfirmation={handleDelete}
        />
      )}
    </PageContainer>
  );
};

export default Point;
