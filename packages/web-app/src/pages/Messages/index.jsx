import { useLayoutEffect, useState } from 'react';
import { useIntl, FormattedDate } from 'react-intl';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Box,
  Tabs,
  Tab,
  Fab,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Typography,
  Pagination,
  CircularProgress,
  Button,
  Badge,
  IconButton,
  Tooltip,
  Card,
  CardContent
} from '@mui/material';

import RateReviewIcon from '@mui/icons-material/RateReview';
import ArchiveIcon from '@mui/icons-material/Archive';
import UnarchiveIcon from '@mui/icons-material/Unarchive';
import { styled } from '@mui/material/styles';

import { usePageTitle } from '@/hooks/usePageTitle';
import PageContainer from '@/components/common/Layouts/PageContainer';
import UserAvatar from '@/components/common/UserAvatar';
import FetchErrorState from '@/components/common/FetchErrorState';
import OfflineDisabled from '@/components/common/OfflineDisabled';
import {
  useArchiveConversation,
  useConversations,
  useIsDesktopLayout,
  useOnlineStatus,
  useUnarchiveConversation
} from '@/hooks';
import AuthChecker from '../../components/appli/AuthChecker';
import ConversationDetail from './ConversationDetail';
import RecipientSearchDialog from './RecipientSearchDialog';

const PAGE_SIZE = 20;

// $-prefixed props are an emotion convention, not a MUI one: styled() forwards
// every prop to ListItem, which spreads it onto the DOM. Filter them out.
const StyledListItem = styled(ListItem, {
  shouldForwardProp: prop => !prop.startsWith('$')
})(({ theme, $isUnread }) => ({
  cursor: 'pointer',
  '&:hover': {
    backgroundColor: theme.palette.action.hover
  },
  ...($isUnread && {
    '& .MuiListItemText-primary': {
      fontWeight: 'bold'
    }
  })
}));

const EmptyStateContainer = styled(Box)(({ theme }) => ({
  padding: theme.spacing(3),
  textAlign: 'center',
  color: theme.palette.text.secondary
}));

// Master-detail inbox: no card chrome and full-screen on mobile (like any mail
// client), standard page card on desktop.
//
// The height fills the viewport minus everything around the card. The page is
// rendered inside <PageContainer fullHeight>, which adds no padding of its own,
// so the only chrome to subtract is the card's own margin: none on xs (the card
// is edge to edge), and spacing(1) top + bottom on md and up.
const StyledCard = styled(Card, {
  shouldForwardProp: prop => prop !== '$fitVisualViewport'
})(({ theme, $fitVisualViewport }) => {
  const chromeMd = `${theme.spacing(1)} * 2`; // top + bottom margins
  return `
  display: flex;
  flex-direction: column;
  margin: 0;
  border-radius: 0;
  box-shadow: none;
  height: calc(100vh - ${theme.appBarHeight}px);
  height: calc(100dvh - ${theme.appBarHeight}px);

  ${
    $fitVisualViewport
      ? `
  position: fixed;
  inset-inline: 0;
  top: calc(var(--messages-viewport-top, 0px) + ${theme.appBarHeight}px);
  height: max(0px, calc(var(--messages-viewport-height, 100vh) - ${theme.appBarHeight}px));
  height: max(0px, calc(var(--messages-viewport-height, 100dvh) - ${theme.appBarHeight}px));`
      : ''
  }

  ${theme.breakpoints.up('md')} {
    margin: ${theme.spacing(1)};
    border-radius: ${theme.shape.borderRadius};
    box-shadow: ${theme.shadows[1]};
    height: calc(100vh - ${theme.appBarHeight}px - (${chromeMd}));
    height: calc(100dvh - ${theme.appBarHeight}px - (${chromeMd}));
  }
`;
});

const StyledCardContent = styled(CardContent)({
  flexGrow: 1,
  minHeight: 0,
  overflowY: 'auto',
  scrollBehavior: 'smooth',
  padding: 0,
  '&:last-child': {
    paddingBottom: 0
  }
});

const MessagesPage = () => {
  usePageTitle({ messageId: 'My messages' });
  const { formatMessage } = useIntl();
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();
  const isDesktop = useIsDesktopLayout();
  const [searchParams] = useSearchParams();

  const { conversationId } = useParams();
  const [tabValue, setTabValue] = useState(0); // 0 = Active, 1 = Archived
  const [page, setPage] = useState(1);
  const [isRecipientSearchOpen, setRecipientSearchOpen] = useState(false);

  const composeTo = searchParams.get('composeTo');
  const hasOpenThread = Boolean(conversationId || composeTo);
  const fitVisualViewport = hasOpenThread && !isDesktop;

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!fitVisualViewport || !viewport) return undefined;

    // The global app bar and this pane share the same visible viewport origin.
    const { style } = document.documentElement;
    const resetViewport = () => {
      style.removeProperty('--messages-viewport-top');
      style.removeProperty('--messages-viewport-height');
    };
    const updateViewport = () => {
      if (viewport.scale !== 1) {
        resetViewport();
        return;
      }
      style.setProperty('--messages-viewport-top', `${viewport.offsetTop}px`);
      style.setProperty('--messages-viewport-height', `${viewport.height}px`);
    };

    updateViewport();
    viewport.addEventListener('resize', updateViewport);
    viewport.addEventListener('scroll', updateViewport);
    return () => {
      viewport.removeEventListener('resize', updateViewport);
      viewport.removeEventListener('scroll', updateViewport);
      resetViewport();
    };
  }, [fitVisualViewport]);

  const handleSelectRecipient = id => {
    setRecipientSearchOpen(false);
    navigate(`/ui/messages?composeTo=${id}`, {
      replace: Boolean(composeTo)
    });
  };

  const isArchived = tabValue === 1;

  const { data, isFetching, isPending, isSuccess, error, refetch } =
    useConversations({ isArchived, page, pageSize: PAGE_SIZE });
  const conversations = data?.items ?? [];
  const listedParticipant = conversations.find(
    conversation => String(conversation.id) === conversationId
  )?.otherParticipant;
  const totalCount = data?.totalCount ?? 0;

  const archiveMutation = useArchiveConversation();
  const unarchiveMutation = useUnarchiveConversation();

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
    setPage(1); // Reset to page 1 on tab switch
  };

  const handlePageChange = (event, value) => {
    setPage(value);
  };

  const renderContent = () => {
    if (isPending || (isFetching && conversations.length === 0)) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
          <CircularProgress />
        </Box>
      );
    }

    if (error) {
      // Deliberately NOT `error.message`: makeErrorMessage() is called as
      // makeErrorMessage(error.message, 'Fetching user conversations'), whose
      // signature is (type, message) — so `message` holds the untranslated
      // debug label, not the failure. FetchErrorState reads the shape properly
      // and downgrades a network failure to an "unavailable offline" notice.
      return (
        <FetchErrorState
          error={error}
          onRetry={refetch}
          messageId="An error occurred while fetching conversations."
        />
      );
    }

    if (isSuccess && conversations.length === 0) {
      return (
        <EmptyStateContainer>
          <Typography variant="body1">
            {formatMessage({ id: 'No conversations found.' })}
          </Typography>
        </EmptyStateContainer>
      );
    }

    // Unread conversations at the top, then sorted by most recent
    const sortedConversations = [...conversations].sort((a, b) => {
      if (a.unreadCount > 0 && b.unreadCount === 0) return -1;
      if (a.unreadCount === 0 && b.unreadCount > 0) return 1;

      const dateA = a.lastMessage
        ? new Date(a.lastMessage.dateSent)
        : new Date(a.dateInscription);
      const dateB = b.lastMessage
        ? new Date(b.lastMessage.dateSent)
        : new Date(b.dateInscription);
      return dateB - dateA;
    });

    return (
      <List sx={{ width: '100%', bgcolor: 'background.paper' }}>
        {sortedConversations.map(conv => {
          const isUnread = conv.unreadCount > 0;
          return (
            <StyledListItem
              key={conv.id}
              $isUnread={isUnread}
              divider
              onClick={() => navigate(`/ui/messages/${conv.id}`)}
              secondaryAction={
                // (Un)archiving is a PUT — blank the inner tooltip offline so
                // OfflineDisabled's explanation is the one that shows, as a
                // disabled button emits no hover of its own.
                <OfflineDisabled>
                  <Tooltip
                    title={
                      isOnline
                        ? formatMessage({
                            id: isArchived ? 'Unarchive' : 'Archive'
                          })
                        : ''
                    }>
                    <IconButton
                      edge="end"
                      disabled={!isOnline}
                      aria-label={isArchived ? 'unarchive' : 'archive'}
                      onClick={e => {
                        e.stopPropagation();
                        const mutation = isArchived
                          ? unarchiveMutation
                          : archiveMutation;
                        mutation.mutate(conv.id);
                        if (conversationId === String(conv.id)) {
                          navigate('/ui/messages');
                        }
                      }}>
                      {isArchived ? <UnarchiveIcon /> : <ArchiveIcon />}
                    </IconButton>
                  </Tooltip>
                </OfflineDisabled>
              }>
              <ListItemAvatar>
                <Badge
                  color="secondary"
                  badgeContent={conv.unreadCount}
                  invisible={!isUnread}>
                  <UserAvatar
                    username={conv.otherParticipant?.nickname}
                    src={conv.otherParticipant?.avatarUrl ?? undefined}
                    color="primary"
                    size={40}
                  />
                </Badge>
              </ListItemAvatar>
              <ListItemText
                primary={
                  conv.otherParticipant?.nickname ||
                  formatMessage({ id: 'Unknown' })
                }
                secondary={
                  conv.lastMessage && (
                    <Typography
                      variant="body2"
                      sx={{
                        fontSize: { xs: '0.6875rem', sm: '0.75rem' },
                        opacity: 0.8
                      }}>
                      <FormattedDate
                        value={conv.lastMessage.dateSent}
                        year="numeric"
                        month="long"
                        day="2-digit"
                        hour="2-digit"
                        minute="2-digit"
                      />
                    </Typography>
                  )
                }
              />
            </StyledListItem>
          );
        })}
      </List>
    );
  };

  return (
    <PageContainer fullHeight>
      <StyledCard $fitVisualViewport={fitVisualViewport}>
        <StyledCardContent
          sx={fitVisualViewport && { overscrollBehaviorY: 'contain' }}>
          <AuthChecker
            componentToDisplay={
              <Box sx={{ display: 'flex', height: '100%', width: '100%' }}>
                {/* Left Pane: Conversation List */}
                <Box
                  sx={{
                    width: { xs: '100%', md: '350px' },
                    flexShrink: 0,
                    borderRight: 1,
                    borderColor: 'divider',
                    display: {
                      xs: hasOpenThread ? 'none' : 'flex',
                      md: 'flex'
                    },
                    flexDirection: 'column',
                    bgcolor: 'background.paper',
                    position: 'relative'
                  }}>
                  <Box
                    sx={{
                      p: 1,
                      display: 'flex',
                      justifyContent: { xs: 'center', md: 'space-between' },
                      alignItems: 'center',
                      borderBottom: 1,
                      borderColor: 'divider'
                    }}>
                    <Typography variant="h3" component="h1">
                      {formatMessage({
                        id: 'Conversations',
                        defaultMessage: 'Conversations'
                      })}
                    </Typography>
                    {/* Composing ends in a POST, so it is a dead end offline —
                        block it at the door rather than at the send button,
                        once a message has been typed out. */}
                    <OfflineDisabled>
                      <Button
                        variant="outlined"
                        color="secondary"
                        disabled={!isOnline}
                        startIcon={<RateReviewIcon />}
                        onClick={() => setRecipientSearchOpen(true)}
                        sx={{ display: { xs: 'none', md: 'inline-flex' } }}>
                        {formatMessage({ id: 'New Message' })}
                      </Button>
                    </OfflineDisabled>
                  </Box>

                  <Tabs
                    value={tabValue}
                    onChange={handleTabChange}
                    indicatorColor="primary"
                    textColor="primary"
                    variant="fullWidth"
                    sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <Tab label={formatMessage({ id: 'Active' })} />
                    <Tab label={formatMessage({ id: 'Archived' })} />
                  </Tabs>

                  <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
                    {renderContent()}

                    {totalCount > PAGE_SIZE && (
                      <Box
                        sx={{
                          display: 'flex',
                          justifyContent: 'center',
                          py: 1
                        }}>
                        <Pagination
                          count={Math.ceil(totalCount / PAGE_SIZE)}
                          page={page}
                          onChange={handlePageChange}
                          color="primary"
                          size="small"
                        />
                      </Box>
                    )}
                  </Box>
                  {/* Mobile twin of the New Message button above — same POST,
                      same block. The Fab stays absolutely positioned against
                      the relative parent: OfflineDisabled's span is
                      inline-flex with no `position`, so it never becomes the
                      containing block. Load-bearing — giving that span a
                      position (or any other containing-block trigger) would
                      re-anchor the Fab to it and park it off-corner. */}
                  <OfflineDisabled>
                    <Fab
                      aria-label={formatMessage({ id: 'New Message' })}
                      disabled={!isOnline}
                      onClick={() => setRecipientSearchOpen(true)}
                      sx={{
                        display: { xs: 'inline-flex', md: 'none' },
                        position: 'absolute',
                        right: 20,
                        bottom: `max(30px, calc(env(safe-area-inset-bottom) + 16px))`,
                        bgcolor: 'secondary.main',
                        color: '#fff',
                        '&:hover': { bgcolor: 'secondary.dark' },
                        '&.Mui-disabled': {
                          bgcolor: 'action.disabledBackground'
                        }
                      }}>
                      <RateReviewIcon />
                    </Fab>
                  </OfflineDisabled>
                </Box>

                {/* Right Pane: Conversation Details */}
                <Box
                  sx={{
                    flexGrow: 1,
                    minWidth: 0,
                    display: {
                      xs: hasOpenThread ? 'block' : 'none',
                      md: 'block'
                    },
                    height: '100%',
                    bgcolor: 'background.default'
                  }}>
                  <ConversationDetail
                    key={conversationId ?? `compose:${composeTo ?? ''}`}
                    listedParticipant={listedParticipant}
                    recipientId={conversationId ? null : composeTo}
                  />
                </Box>

                {isRecipientSearchOpen && (
                  <RecipientSearchDialog
                    onClose={() => setRecipientSearchOpen(false)}
                    onSelect={handleSelectRecipient}
                  />
                )}
              </Box>
            }
          />
        </StyledCardContent>
      </StyledCard>
    </PageContainer>
  );
};

export default MessagesPage;
