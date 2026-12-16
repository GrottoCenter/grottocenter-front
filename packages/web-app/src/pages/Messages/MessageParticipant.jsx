import PropTypes from 'prop-types';
import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import { useIntl } from 'react-intl';

import AppLink from '@/components/common/AppLink';
import RoleChip from '@/components/common/RoleChip';
import UserAvatar from '@/components/common/UserAvatar';
import { getPublicRoleNames } from '@/utils/getPublicRoleNames';
import { languageIdToLocale } from '@/utils/languageMapping';

export const messageParticipantType = PropTypes.shape({
  id: PropTypes.number.isRequired,
  nickname: PropTypes.string,
  avatarUrl: PropTypes.string,
  language: PropTypes.string,
  groups: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string }))
});

const MessageParticipant = ({ participant, heading }) => {
  const { formatDisplayName, formatMessage } = useIntl();
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('sm'));
  const { id, nickname, avatarUrl, language, groups } = participant;
  const roleNames = getPublicRoleNames(groups);
  const languageName = /^[a-z]{2,3}$/i.test(language ?? '')
    ? formatDisplayName(languageIdToLocale(language) ?? language, {
        type: 'language',
        fallback: 'none'
      })
    : undefined;
  const name = nickname || formatMessage({ id: 'Unknown' });

  return (
    <Box
      data-testid="message-participant"
      sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, minWidth: 0 }}>
      <UserAvatar
        username={nickname}
        src={avatarUrl ?? undefined}
        size={40}
        color="primary"
        sx={{ flexShrink: 0 }}
      />
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 1,
            rowGap: 0.5
          }}>
          <Typography component={heading} variant="h2" sx={{ minWidth: 0 }}>
            <AppLink
              to={`/ui/persons/${id}`}
              sx={{ color: 'inherit', textDecoration: 'underline' }}>
              {name}
            </AppLink>
          </Typography>
          {roleNames.length > 0 && (
            <Box
              role="group"
              aria-label={formatMessage({ id: 'Roles' })}
              sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {roleNames.map(roleName => (
                <RoleChip
                  key={roleName}
                  roleName={roleName}
                  compact={compact}
                />
              ))}
            </Box>
          )}
        </Box>
        <Typography variant="body2" color="text.secondary">
          {languageName
            ? formatMessage(
                { id: 'messages.preferredLanguage' },
                { language: languageName }
              )
            : formatMessage({ id: 'messages.preferredLanguageUnset' })}
        </Typography>
      </Box>
    </Box>
  );
};

MessageParticipant.propTypes = {
  participant: messageParticipantType.isRequired,
  heading: PropTypes.oneOf(['h1', 'h2']).isRequired
};

export default MessageParticipant;
