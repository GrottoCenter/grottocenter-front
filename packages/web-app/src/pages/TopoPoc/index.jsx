import { useState } from 'react';
import { useIntl } from 'react-intl';
import { useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Box,
  Button,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import RestartAlt from '@mui/icons-material/RestartAlt';
import StandardDialog from '@/components/common/StandardDialog';
import TopographyViewer from '@/components/common/Maps/TopographyViewer';
import { TopoPocContext } from './context';
import { createDemo, sheet } from './data';

const createSession = (open, revision = 0) => ({
  revision,
  // Keep the mock records out of the application's cache. Reopening the
  // search dialog must also reflect the latest local associations.
  client: new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } }
  }),
  views: new Map(),
  api: {
    ...createDemo(),
    isLocalLink: url =>
      typeof url === 'string' &&
      url !== `/ui/documents/${sheet.documentId}` &&
      /^\/ui\/(points\/|documents\/|entity\/add\/document)/.test(url),
    open
  }
});

const TopoPoc = () => {
  const { formatMessage: t } = useIntl();
  const navigate = useNavigate();
  const [link, setLink] = useState(null);
  const [session, setSession] = useState(() => createSession(setLink));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const { api, client, views } = session;
  const url = link && new URL(link, window.location.origin);
  const pointId = Number(url?.searchParams.get('pointId'));
  const id = Number(url?.pathname.split('/').pop());
  const item = url?.pathname.includes('/points/')
    ? api.point(id)
    : api.document(id);
  const close = () => {
    setLink(null);
    setTitle('');
    setDescription('');
  };
  const save = () => {
    api.addDocument(pointId, null, title.trim(), description.trim());
    client.invalidateQueries();
    close();
  };
  const notice = (
    <Stack
      data-testid="topo-poc-notice"
      direction="row"
      sx={{
        gridColumn: { xs: '1 / -1', lg: 2 },
        gridRow: 1,
        maxWidth: { lg: '48vw' },
        alignItems: 'center',
        justifySelf: 'center',
        gap: 1,
        pl: 1,
        pr: 0.5,
        borderRadius: 2,
        bgcolor: 'primary.main',
        color: 'primary.contrastText',
        boxShadow: 2,
        pointerEvents: 'auto'
      }}>
      <Typography
        component="span"
        variant="h6"
        sx={{
          flexShrink: 0,
          whiteSpace: 'nowrap',
          px: 0.75,
          py: 0.25,
          borderRadius: 1,
          bgcolor: 'secondary.main',
          color: 'secondary.contrastText'
        }}>
        POC
      </Typography>
      <Typography variant="body2">{t({ id: 'topoPoc.notice' })}</Typography>
      <Tooltip title={t({ id: 'Reset' })}>
        <IconButton
          color="inherit"
          aria-label={t({ id: 'Reset' })}
          onClick={() =>
            setSession(createSession(setLink, session.revision + 1))
          }>
          <RestartAlt />
        </IconButton>
      </Tooltip>
    </Stack>
  );

  return (
    <TopoPocContext.Provider value={api}>
      <QueryClientProvider client={client}>
        <TopographyViewer
          key={session.revision}
          sheets={[sheet]}
          initialIndex={0}
          views={views}
          notice={notice}
          onClose={() => navigate('/')}
        />
        {link && (
          <StandardDialog
            open
            maxWidth="sm"
            onClose={close}
            title={
              item?.label || item?.title || t({ id: 'Create a new document' })
            }
            actions={
              <>
                <Button variant="outlined" onClick={close}>
                  {t({ id: pointId ? 'Cancel' : 'Close' })}
                </Button>
                {Boolean(pointId) && (
                  <Button
                    variant="contained"
                    disabled={!title.trim()}
                    onClick={save}>
                    {t({ id: 'Associate' })}
                  </Button>
                )}
              </>
            }>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Typography variant="body2" color="text.secondary">
                POC · {t({ id: 'topoPoc.notice' })}
              </Typography>
              {pointId ? (
                <>
                  <TextField
                    autoFocus
                    required
                    label={t({ id: 'Title' })}
                    value={title}
                    onChange={event => setTitle(event.target.value)}
                  />
                  <TextField
                    multiline
                    minRows={3}
                    label={t({ id: 'Description' })}
                    value={description}
                    onChange={event => setDescription(event.target.value)}
                  />
                </>
              ) : (
                <>
                  {item?.files?.[0] && (
                    <Box
                      component="img"
                      src={item.files[0].completePath}
                      alt={item.title}
                    />
                  )}
                  <Typography>{item?.description}</Typography>
                </>
              )}
            </Stack>
          </StandardDialog>
        )}
      </QueryClientProvider>
    </TopoPocContext.Provider>
  );
};

export default TopoPoc;
