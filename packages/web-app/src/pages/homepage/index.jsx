import { useEffect, Suspense, lazy } from 'react';
import { Box } from '@mui/material';
import { useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { styled } from '@mui/material/styles';

import { usePageTitle } from '@/hooks/usePageTitle';
import { displayLoginDialog } from '../../actions/Login';
import { usePermissions } from '../../hooks';

import Header from './Header';
import HeroStats from './HeroStats';
import AppPromoBanner from './AppPromoBanner';
import IosInstallPrompt from './IosInstallPrompt';
import Welcome from './Welcome';
import JoinCommunity from './JoinCommunity';
import Footer from './Footer';
import FeedbackButton from '../../components/common/FeedbackButton';

const RandomEntry = lazy(() => import('./RandomEntry'));
const RecentChanges = lazy(() => import('./RecentChanges'));
const LatestBlogNewsSection = lazy(() => import('./LatestBlogNewsSection'));
const Association = lazy(() => import('./Association'));
const PartnersSection = lazy(() => import('./PartnersSection'));

const HomepageWrapper = styled('div')(({ theme }) => ({
  fontFamily: theme.typography.fontFamily
}));

const HomePage = () => {
  const location = useLocation();
  const isLogin =
    location.pathname === '/ui/login' || location.pathname === '/ui/login/';
  usePageTitle({ messageId: isLogin ? 'Log in' : null });
  const dispatch = useDispatch();
  const permissions = usePermissions();

  useEffect(() => {
    if (!permissions.isAuth && isLogin) {
      dispatch(displayLoginDialog());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <HomepageWrapper>
      <Header />
      <Box component="main">
        <HeroStats />
        <AppPromoBanner />
        <Welcome />
        <JoinCommunity />
        <Suspense fallback={<Box sx={{ minHeight: 200 }} />}>
          <RandomEntry />
          <RecentChanges />
          <LatestBlogNewsSection />
          <Association />
          <PartnersSection />
        </Suspense>
      </Box>
      <Footer />
      <FeedbackButton />
      {/* PWAPrompt renders a fixed overlay outside the main landmark. */}
      <IosInstallPrompt />
    </HomepageWrapper>
  );
};

export default HomePage;
