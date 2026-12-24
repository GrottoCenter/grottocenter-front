import { useEffect, useId } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Box,
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  CircularProgress,
  Typography
} from '@mui/material';
import CallMergeIcon from '@mui/icons-material/CallMerge';
import GradingIcon from '@mui/icons-material/Grading';
import PeopleIcon from '@mui/icons-material/People';
import DocumentListIcon from '@mui/icons-material/PlaylistAddCheck';
import PublishIcon from '@mui/icons-material/Publish';
import ArchiveIcon from '@mui/icons-material/Archive';
import BusinessIcon from '@mui/icons-material/Business';
import PermMediaIcon from '@mui/icons-material/PermMedia';
import DeleteIcon from '@mui/icons-material/Delete';
import { styled } from '@mui/material/styles';
import { usePageTitle } from '@/hooks/usePageTitle';
import AuthorIcon from '@/components/common/AuthorIcon';
import RoleChip from '@/components/common/RoleChip';

import {
  useDbExport,
  useDuplicatesCount,
  usePendingDocumentsCount,
  usePermissions
} from '../hooks';
import Layout from '../components/common/Layouts/Fixed/FixedContent';
import ImpersonationLauncher from '../components/appli/ImpersonationLauncher';
import AppLink from '../components/common/AppLink';

const Section = styled(Box)(({ theme }) => ({
  '& + &': {
    marginTop: theme.spacing(3)
  }
}));

const SectionTitle = styled(Typography)(({ theme }) => ({
  display: 'block',
  marginBottom: theme.spacing(1),
  color: theme.palette.text.secondary,
  fontWeight: 600,
  letterSpacing: 1
}));

const ToolGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 340px))',
  justifyContent: 'start',
  alignItems: 'start',
  gap: theme.spacing(2),
  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr'
  }
}));

const badgeContent = (count, isLoading, isError) => {
  if (isLoading) return <CircularProgress size={10} color="inherit" />;
  if (isError) return '!';
  return count;
};

const ToolCard = ({
  icon,
  title,
  description,
  roleIds,
  count,
  isLoading = false,
  isError = false,
  to
}) => {
  const { formatMessage } = useIntl();
  const descriptionId = useId();
  const roleLabel = roleIds.map(id => formatMessage({ id })).join(' / ');
  const hasCounter = typeof count === 'number';
  const showBadge = hasCounter && (isLoading || isError || count > 0);

  const iconNode = (
    <Box
      sx={{
        color: 'primary.main',
        display: 'flex',
        alignItems: 'center',
        lineHeight: 0,
        '& svg': { fontSize: 36 }
      }}>
      {icon}
    </Box>
  );

  return (
    <Card variant="outlined">
      <CardActionArea
        component={AppLink}
        nativeButton={false}
        to={to}
        aria-label={`${title} — ${roleLabel}`}
        aria-describedby={descriptionId}>
        <CardContent sx={{ position: 'relative', p: 2, pt: 3 }}>
          <Box
            sx={{
              mb: 0.5,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1
            }}>
            {showBadge ? (
              <Badge
                overlap="rectangular"
                color={isError ? 'error' : 'secondary'}
                badgeContent={badgeContent(count, isLoading, isError)}
                max={99}>
                {iconNode}
              </Badge>
            ) : (
              iconNode
            )}
            <Box
              sx={{
                display: 'flex',
                flex: 1,
                minWidth: 0,
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
                gap: 0.5
              }}>
              {roleIds.map(role => (
                <RoleChip key={role} roleName={role} />
              ))}
            </Box>
          </Box>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: 600
            }}>
            {title}
          </Typography>
          <Typography
            id={descriptionId}
            variant="body2"
            sx={{
              color: 'text.secondary'
            }}>
            {description}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

ToolCard.propTypes = {
  icon: PropTypes.node.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  roleIds: PropTypes.arrayOf(
    PropTypes.oneOf(['Administrator', 'Moderator', 'Leader'])
  ).isRequired,
  count: PropTypes.number,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  to: PropTypes.string.isRequired
};

const DBExportCard = ({ dbExport = null, isLoading = false }) => {
  const { formatMessage } = useIntl();
  const lastUpdate = dbExport?.lastUpdate
    ? dbExport.lastUpdate.split('T')[0]
    : null;
  const sizeMo = dbExport?.size
    ? Math.round((dbExport.size * 10) / (1024 * 1024)) / 10
    : null;
  const url = dbExport?.url;

  return (
    <Card variant="outlined">
      <CardContent sx={{ position: 'relative', p: 2, pt: 3 }}>
        <RoleChip
          roleName="Leader"
          sx={theme => ({
            position: 'absolute',
            top: theme.spacing(1),
            right: theme.spacing(1)
          })}
        />
        <Box
          sx={{
            mb: 0.5,
            color: 'primary.main',
            display: 'flex',
            lineHeight: 0,
            '& svg': { fontSize: 36 }
          }}>
          <ArchiveIcon />
        </Box>
        <Typography
          variant="subtitle1"
          sx={{
            fontWeight: 600
          }}>
          {formatMessage({ id: 'Database export' })}
        </Typography>
        {isLoading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
            <CircularProgress size={14} />
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary'
              }}>
              {formatMessage({ id: 'Loading ...' })}
            </Typography>
          </Box>
        )}
        {!isLoading && url && (
          <Box sx={{ mt: 1 }}>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary'
              }}>
              {formatMessage({ id: 'Last update' })} : {lastUpdate}
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary'
              }}>
              {formatMessage({ id: 'Size' })} : {sizeMo} Mo
            </Typography>
          </Box>
        )}
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2, pt: 0 }}>
        <Button
          variant="outlined"
          size="small"
          disabled={!url}
          onClick={() => window.open(url, '_blank')}
          startIcon={<ArchiveIcon />}>
          {formatMessage({ id: 'Download' })} —{' '}
          {formatMessage({ id: 'License: CC-BY-SA' })}
        </Button>
      </CardActions>
    </Card>
  );
};

DBExportCard.propTypes = {
  dbExport: PropTypes.shape({
    url: PropTypes.string,
    lastUpdate: PropTypes.string,
    size: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
  }),
  isLoading: PropTypes.bool
};

const Dashboard = () => {
  const pageTitle = usePageTitle({ messageId: 'Management tools' });
  const { formatMessage } = useIntl();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const { data: dbExport, isPending: isDbExportLoading } = useDbExport({
    enabled: permissions.isLeader
  });
  const pendingDocumentsQuery = usePendingDocumentsCount({
    enabled: permissions.isModerator
  });
  const duplicatesQuery = useDuplicatesCount({
    enabled: permissions.isModerator
  });

  useEffect(() => {
    const hasDashboardAccess =
      (permissions.isRealAdmin && !permissions.isTokenExpired) ||
      (permissions.isAuth &&
        (permissions.isAdmin ||
          permissions.isModerator ||
          permissions.isLeader));
    if (!hasDashboardAccess) {
      navigate('/');
    }
  }, [permissions, navigate]);

  const showDataSection = permissions.isModerator || permissions.isLeader;

  return (
    <Layout
      title={pageTitle}
      subheader={
        <Typography
          variant="body2"
          sx={{
            color: 'text.secondary'
          }}>
          {formatMessage({ id: 'Management tools access restricted' })}
        </Typography>
      }
      content={
        <>
          {(permissions.isModerator ||
            permissions.canManageDeletedEntities) && (
            <Section>
              <SectionTitle variant="overline">
                {formatMessage({ id: 'Content' })}
              </SectionTitle>
              <ToolGrid>
                {permissions.isModerator && (
                  <>
                    <ToolCard
                      icon={<DocumentListIcon />}
                      title={formatMessage({ id: 'Document validation' })}
                      description={formatMessage({
                        id: 'Document validation description'
                      })}
                      roleIds={['Moderator']}
                      count={pendingDocumentsQuery.data ?? 0}
                      isLoading={pendingDocumentsQuery.isPending}
                      isError={pendingDocumentsQuery.isError}
                      to="/ui/documents/validation"
                    />
                    <ToolCard
                      icon={<CallMergeIcon />}
                      title={formatMessage({ id: 'Duplicates Tool' })}
                      description={formatMessage({
                        id: 'Duplicates tool description'
                      })}
                      roleIds={['Moderator']}
                      count={duplicatesQuery.data ?? 0}
                      isLoading={duplicatesQuery.isPending}
                      isError={duplicatesQuery.isError}
                      to="/ui/duplicates"
                    />
                    <ToolCard
                      icon={<GradingIcon />}
                      title={formatMessage({ id: 'Guidelines' })}
                      description={formatMessage({
                        id: 'guidelines.dashboard.description'
                      })}
                      roleIds={['Moderator']}
                      to="/ui/guidelines"
                    />
                    <ToolCard
                      icon={<BusinessIcon />}
                      title={formatMessage({ id: 'Organizations' })}
                      description={formatMessage({
                        id: 'duplicates.heading'
                      })}
                      roleIds={['Moderator']}
                      to="/ui/organizations/management"
                    />
                    <ToolCard
                      icon={<AuthorIcon />}
                      title={formatMessage({ id: 'Authors' })}
                      description={formatMessage({
                        id: 'authorDuplicates.title'
                      })}
                      roleIds={['Moderator']}
                      to="/ui/persons/management"
                    />
                    <ToolCard
                      icon={<PermMediaIcon />}
                      title={formatMessage({ id: 'Documents' })}
                      description={formatMessage({
                        id: 'Document management description'
                      })}
                      roleIds={['Moderator']}
                      to="/ui/documents/management"
                    />
                  </>
                )}
                {permissions.canManageDeletedEntities && (
                  <ToolCard
                    icon={<DeleteIcon />}
                    title={formatMessage({ id: 'deletedEntities.heading' })}
                    description={formatMessage({
                      id: 'deletedEntities.description'
                    })}
                    roleIds={['Administrator', 'Moderator']}
                    to="/ui/deleted-entities"
                  />
                )}
              </ToolGrid>
            </Section>
          )}
          {showDataSection && (
            <Section>
              <SectionTitle variant="overline">
                {formatMessage({ id: 'Data' })}
              </SectionTitle>
              <ToolGrid>
                {permissions.isModerator && (
                  <ToolCard
                    icon={<PublishIcon />}
                    title={formatMessage({ id: 'CSV Import' })}
                    description={formatMessage({
                      id: 'CSV Import description'
                    })}
                    roleIds={['Moderator']}
                    to="/ui/import-csv"
                  />
                )}
                {permissions.isLeader && (
                  <DBExportCard
                    dbExport={dbExport}
                    isLoading={isDbExportLoading}
                  />
                )}
              </ToolGrid>
            </Section>
          )}
          {permissions.isRealAdmin && (
            <Section>
              <SectionTitle variant="overline">
                {formatMessage({ id: 'Users' })}
              </SectionTitle>
              <ToolGrid>
                {permissions.isAdmin && (
                  <ToolCard
                    icon={<PeopleIcon />}
                    title={formatMessage({ id: 'Manage users' })}
                    description={formatMessage({
                      id: 'Manage users description'
                    })}
                    roleIds={['Administrator']}
                    to="/ui/admin/users"
                  />
                )}
                <ImpersonationLauncher />
              </ToolGrid>
            </Section>
          )}
        </>
      }
    />
  );
};

export default Dashboard;
