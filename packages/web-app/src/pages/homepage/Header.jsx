import { Box } from '@mui/material';
import { styled } from '@mui/material/styles';
import MapIcon from '@mui/icons-material/Map';
import SearchIcon from '@mui/icons-material/Search';
import RouteIcon from '@mui/icons-material/Route';
import { useIntl } from 'react-intl';
import AppLink from '@/components/common/AppLink';
import { withBase } from '@/utils/publicUrl';
import { fseLinks, uisLinks } from '../../conf/externalLinks';
import InternationalizedLink from '../../components/common/InternationalizedLink';
import GCLogo from '../../components/common/GCLogo';
import AttractiveButton from './AttractiveButton';

const HeaderRoot = styled(Box)({
  width: '100%',
  background: `url('${withBase('/images/caves/topo.jpg')}') center top no-repeat`,
  backgroundSize: '220%',
  '@media (min-width: 550px)': { backgroundSize: '130%' },
  '@media (min-width: 1000px)': { backgroundSize: '100%' }
});

const BrandRow = styled(Box)(({ theme }) => ({
  padding: '24px 16px 20px',
  textAlign: 'center',
  [theme.breakpoints.up('sm')]: { padding: '40px 40px 32px' }
}));

const Sitename = styled('h1')({
  fontWeight: 600,
  fontSize: 'clamp(1.25rem, 10vw, 55px)',
  lineHeight: 1.2,
  letterSpacing: '-0.03em',
  // Explicit since the global Skeleton-CSS `h1..h6 { margin-top: 0 }` is gone;
  // the UA default (0.67em) would otherwise push the brand row down.
  marginTop: 0,
  marginBottom: 2
});

const Slogan = styled('span')({
  display: 'block',
  margin: '0 auto',
  fontSize: '0.9rem',
  fontWeight: 400,
  lineHeight: 1.45,
  textShadow: '0 1px 2px rgba(255, 255, 255, 0.95)',
  // All current translations fit at this size from 480px. Below that, wrapping
  // remains preferable to shrinking the slogan or overflowing horizontally.
  '@media (min-width: 480px)': {
    whiteSpace: 'nowrap'
  }
});

const CTARow = styled(Box)(({ theme }) => ({
  display: 'flex',
  gap: 8,
  flexDirection: 'column',
  alignItems: 'center',
  marginTop: 40,
  [theme.breakpoints.up('sm')]: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16
  },
  flexWrap: 'wrap',
  // Sizing is a concern of the row (the CTAs must match); the pill shape and
  // the hover lift come from AttractiveButton.
  '& > .MuiButton-root': {
    minWidth: 220,
    padding: theme.spacing(1.25, 3.5)
  }
}));

const SupporterRow = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  fontSize: 'small',
  fontWeight: 300,
  lineHeight: '25px',
  gap: 10,
  padding: '0 16px 12px',
  '& span': { display: 'none' },
  [theme.breakpoints.up('sm')]: {
    '& span': { display: 'flex' }
  }
}));

const SupporterLogo = styled('img')({
  width: 25,
  height: 25
});

const LogoImage = styled(GCLogo)({
  '& > img': { width: 140 },
  '@media (min-width: 550px)': { '& > img': { width: 160 } }
});

const Header = () => {
  const { formatMessage } = useIntl();

  return (
    <Box component="header">
      <HeaderRoot>
        <BrandRow>
          <LogoImage />
          <Sitename>Grottocenter</Sitename>
          <Slogan>
            {formatMessage({
              id: 'Share, understand and protect the underground world.'
            })}
          </Slogan>
          <CTARow>
            <AttractiveButton
              variant="contained"
              color="secondary"
              component={AppLink}
              nativeButton={false}
              to="/ui/map"
              startIcon={<MapIcon />}
              sx={{ fontWeight: 600 }}>
              {formatMessage({ id: 'Explore the map' })}
            </AttractiveButton>
            <AttractiveButton
              color="primary"
              component={AppLink}
              nativeButton={false}
              to="/ui/entrances"
              startIcon={<SearchIcon />}
              sx={{ fontWeight: 600 }}>
              {formatMessage({ id: 'Find an entrance' })}
            </AttractiveButton>
            <AttractiveButton
              color="primary"
              variant="contained"
              component={AppLink}
              nativeButton={false}
              to="/ui/topo"
              startIcon={<RouteIcon />}
              sx={{ fontWeight: 600 }}>
              {formatMessage({ id: 'topoPoc.open' })}
            </AttractiveButton>
          </CTARow>
        </BrandRow>

        <SupporterRow>
          <InternationalizedLink links={fseLinks}>
            <SupporterLogo src={withBase('/images/FSE.svg')} alt="Logo FSE" />
          </InternationalizedLink>
          <InternationalizedLink links={uisLinks}>
            <SupporterLogo src={withBase('/images/UIS.svg')} alt="Logo UIS" />
          </InternationalizedLink>
          <span>
            {formatMessage({
              id: 'Grottocenter is supported by the FSE and the UIS'
            })}
          </span>
        </SupporterRow>
      </HeaderRoot>
    </Box>
  );
};

export default Header;
