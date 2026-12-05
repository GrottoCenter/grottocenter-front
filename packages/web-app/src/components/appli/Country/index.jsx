import { lazy, Suspense, useMemo, useState } from 'react';
import { isEmpty } from 'ramda';
import Skeleton from '@mui/material/Skeleton';
import { useIntl } from 'react-intl';
import { Marker } from 'react-leaflet';
import { Box, Button, Card, CircularProgress } from '@mui/material';
import { Download } from '@mui/icons-material';
import ShareIcon from '@mui/icons-material/Share';
import { useNavigate } from 'react-router-dom';
import { isMobile } from 'react-device-detect';
import { useUserProperties } from '@/hooks/useUserProperties';
import { useSubscriptionAction } from '@/hooks/useSubscriptionAction';
import AppLink from '@/components/common/AppLink';
import PageBreadcrumbs from '@/components/common/Layouts/PageBreadcrumbs';
import PageTabs from '@/components/common/Layouts/PageTabs';
import RecentChangesSection from '@/components/appli/RecentChanges/Section';
import { useRecentChangesTabs } from '@/hooks/useRecentChangesTabs';
import ScrollableContent from '../../common/Layouts/Fixed/ScrollableContent';
import StatisticsDataDashboard from '../StatisticsDataDashboard';
import CustomMapContainer from '../../common/Maps/common/MapContainer';
import PageContainer from '../../common/Layouts/PageContainer';
import PageHeader from '../../common/Layouts/PageHeader';
import SectionStack from '../../common/Layouts/SectionStack';
import ResponsiveActions from '../../common/Layouts/ResponsiveActions';
import FetchErrorState from '../../common/FetchErrorState';
import { CoordinatesMarker } from '../../common/Maps/common/Markers/Components';
import CountryPropTypes from './propTypes';
import {
  usePermissions,
  useStatisticsCountry,
  useSubscriptions,
  useSharePage
} from '../../../hooks';
import getLocalizedCountryName from '../../../helpers/countryName';
import CustomIcon from '../../common/CustomIcon';
import Guidelines from '../Guidelines';
import RegionsList from './RegionsList';
import AssociationSection from '../OrganizationAssociation';

const PdfExport = lazy(() => import('@/components/appli/PdfExport'));

const Country = ({
  canSubscribe,
  country,
  error,
  isPaused = false,
  isFetching = false,
  onRetry = null,
  onSubscribe,
  onUnsubscribe
}) => {
  const { formatMessage, locale } = useIntl();
  const navigate = useNavigate();
  const [isPdfExportOpen, setIsPdfExportOpen] = useState(false);
  const [hasOpenedPdfExport, setHasOpenedPdfExport] = useState(false);
  const userId = useUserProperties()?.id ?? null;
  const isLoading = isFetching && !country;
  const permissions = usePermissions();
  const handleShare = useSharePage();

  const {
    isSubscribed: isSubscribedMethod,
    isCountryLoading: isSubscribeLoading
  } = useSubscriptions();
  const isSubscribed = country ? isSubscribedMethod(country.id) : false;

  const { data: dataCountry, isPending: isStatisticsPending } =
    useStatisticsCountry(country?.id);

  const position =
    country?.latitude && country?.longitude
      ? [country.latitude, country.longitude]
      : [];

  const handleChangeSubscribe = () => {
    if (!isSubscribed) onSubscribe();
    else onUnsubscribe();
  };

  let title = '';
  if (isLoading) title = undefined;
  if (country) {
    title = getLocalizedCountryName(country.id, locale, country.nativeName);
  }

  const pdfEntity = useMemo(
    () => (country ? { ...country, name: title } : null),
    [country, title]
  );

  const subscriptionAction = useSubscriptionAction({
    isSubscribed,
    isLoading: isSubscribeLoading,
    canSubscribe,
    onClick: handleChangeSubscribe
  });

  const actions = country ? (
    <ResponsiveActions
      items={[
        subscriptionAction,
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
        }
      ]}
    />
  ) : null;

  const breadcrumb = (
    <PageBreadcrumbs>
      <AppLink to="/ui/countries" underline="hover" color="inherit">
        {formatMessage({ id: 'Countries' })}
      </AppLink>
    </PageBreadcrumbs>
  );

  const tabs = useRecentChangesTabs();

  return (
    <PageContainer>
      <div>
        <PageHeader
          title={title}
          icon={<CustomIcon type="country" />}
          subheader={breadcrumb}
          actions={actions}
        />
        {isLoading && (
          <SectionStack>
            <Card sx={{ p: 2 }}>
              <Skeleton height={300} />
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
                messageId="Error, the country data you are looking for is not available."
              />
            </Card>
          </SectionStack>
        )}
        {country && (
          <PageTabs tabs={tabs}>
            <SectionStack>
              {!isEmpty(position) && (
                <ScrollableContent
                  content={
                    <Box sx={{ minHeight: 200 }}>
                      <CustomMapContainer
                        center={position}
                        dragging={!isMobile}
                        forceCentering
                        scrollWheelZoom={false}
                        wholePage={false}
                        rounded
                        shouldChangeControlInFullscreen={false}
                        zoom={4}>
                        <Marker icon={CoordinatesMarker} position={position} />
                      </CustomMapContainer>
                    </Box>
                  }
                />
              )}
              <Button
                fullWidth
                variant="contained"
                color="primary"
                size="large"
                startIcon={<CustomIcon type="entrance" size={24} />}
                onClick={() =>
                  navigate(`/ui/countries/${country.id}/entrances`)
                }>
                {formatMessage({ id: 'Entrances list' })}
                {Number.isFinite(dataCountry?.nb_entrances)
                  ? ` (${dataCountry.nb_entrances})`
                  : ''}
              </Button>
              <StatisticsDataDashboard
                countryId={country.id}
                description={formatMessage({
                  id: 'Discover the numbers about this country and its massifs and caves.'
                })}
              />
              {(country.guidelines?.length > 0 || permissions.isAuth) && (
                <Guidelines
                  entityType="countries"
                  entityId={country.id}
                  entityName={title}
                  guidelines={country.guidelines}
                />
              )}
              <AssociationSection
                organizations={country?.organizations}
                entityType="country"
                entityId={country?.id}
                isLoading={isLoading}
              />
              <ScrollableContent
                anchorId="regions"
                title={formatMessage({ id: 'Regions' })}
                content={<RegionsList countryId={country.id} />}
              />
            </SectionStack>
            <RecentChangesSection scopeType="country" scopeId={country.id} />
          </PageTabs>
        )}
        {hasOpenedPdfExport && pdfEntity && (
          <Suspense
            fallback={
              <CircularProgress
                aria-label={formatMessage({ id: 'Loading ...' })}
              />
            }>
            <PdfExport
              key={`${country.id}-${userId}-${permissions.isAdmin}`}
              entity={pdfEntity}
              entityType="country"
              statistics={dataCountry}
              isStatisticsPending={isStatisticsPending}
              isAdmin={permissions.isAdmin}
              open={isPdfExportOpen}
              onClose={() => setIsPdfExportOpen(false)}
            />
          </Suspense>
        )}
      </div>
    </PageContainer>
  );
};

Country.propTypes = CountryPropTypes;

export default Country;
