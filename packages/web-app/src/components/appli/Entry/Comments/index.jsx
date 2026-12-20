import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { Box, Divider, List } from '@mui/material';

import { INFO_SECTION_DIVIDER_SX } from '@/components/common/InfoPanel';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { createRetryAction } from '@/components/common/snackbarActions';
import { useNotification } from '@/hooks/useNotification';
import { useEntrancePractice } from '@/hooks/useEntrancePractice';
import { VISITED, GOAL, NONE } from '@/utils/entrancePractice';
import ScrollableContent from '../../../common/Layouts/Fixed/ScrollableContent';
import { CommentPropTypes } from '../../../../types/entrance.type';
import Comment from './Comment';
import CreateCommentForm from '../../EntitiesForm/Comment';
import {
  useCreateComment,
  useMoveCommentRelevance,
  usePermissions,
  useUserProperties
} from '../../../../hooks';
import { useMoveRelevanceWithUndo } from '../../../../hooks/useMoveRelevanceWithUndo';
import { sortByRelevance } from '../../../../helpers/sortByRelevance';
import Alert from '../../../common/Alert';

const Comments = ({
  entranceId,
  comments,
  isEditAllowed,
  openFormRequest,
  onFormRequestHandled
}) => {
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const { onSuccess, onWarning, onClose } = useNotification();
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [handledOpenRequest, setHandledOpenRequest] = useState(null);
  const formContainerRef = useRef(null);
  const canComment = permissions.isAuth && isEditAllowed;
  if (canComment && openFormRequest && openFormRequest !== handledOpenRequest) {
    setHandledOpenRequest(openFormRequest);
    setIsFormVisible(true);
  }
  useEffect(() => {
    if (!openFormRequest) return undefined;
    // Let PageTabs reveal the panel and finish its scroll first.
    const frame = requestAnimationFrame(() => {
      const container = formContainerRef.current;
      container?.scrollIntoView({ block: 'start' });
      container?.focus({ preventScroll: true });
      onFormRequestHandled?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [openFormRequest, onFormRequestHandled]);
  const createMutation = useCreateComment({ isInline: true });
  const userId = useUserProperties()?.id;
  const { status, updateStatus, isSaving } = useEntrancePractice({
    entranceId,
    userId,
    isInline: true
  });
  const isVisited = status === VISITED;
  const visitSnackbarKey = `comment-visit-${userId}-${entranceId}`;
  useEffect(() => {
    if (isVisited) onClose(visitSnackbarKey);
  }, [isVisited, visitSnackbarKey, onClose]);
  const moveMutation = useMoveCommentRelevance();
  const { movingId, handleMove } = useMoveRelevanceWithUndo(moveMutation);

  const handleMarkVisited = messageId =>
    updateStatus({ id: entranceId }, VISITED, { messageId });

  const onSubmitForm = async data => {
    await createMutation.mutateAsync({
      entrance: entranceId,
      title: data.title,
      body: data.body,
      aestheticism: data.aestheticism,
      caving: data.caving,
      approach: data.approach,
      eTTrail: data.eTTrail,
      eTUnderground: data.eTUnderground,
      language: data.language
    });
    setIsFormVisible(false);
    if (data.shouldMarkVisited && (status === NONE || status === GOAL)) {
      try {
        const updated = await handleMarkVisited('practice.commentPublished');
        if (!updated) onSuccess(<FormattedMessage id="Comment published." />);
        onClose(visitSnackbarKey);
        return;
      } catch (error) {
        onWarning(
          <>
            <FormattedMessage id="Comment published, but the entrance could not be marked as visited." />
            {error?.status === 429 && (
              <>
                {' '}
                <FormattedMessage id="Too many requests" />
              </>
            )}
          </>,
          {
            key: visitSnackbarKey,
            persist: true,
            preventDuplicate: true,
            action: createRetryAction({
              onRetry: () => handleMarkVisited(),
              onClose,
              labelId: 'Retry status change'
            })
          }
        );
        return;
      }
    }
    onSuccess(<FormattedMessage id="Comment published." />);
  };

  const handleToggleForm = () => {
    if (createMutation.isPending || isSaving) return;
    createMutation.reset();
    setIsFormVisible(!isFormVisible);
  };

  return (
    <ScrollableContent
      collapsible={false}
      dense
      anchorId="comments"
      title={formatMessage({ id: 'Comments' })}
      icon={
        canComment && (
          <SectionCreateButton
            testId="create-comment"
            isOpen={isFormVisible}
            onToggle={handleToggleForm}
            disabled={createMutation.isPending || isSaving}
            label={formatMessage({ id: 'New' })}
            tooltip={formatMessage({ id: 'Add a new comment' })}
            openTooltip={formatMessage({ id: 'Cancel adding a new comment' })}
          />
        )
      }
      content={
        <>
          {comments.length > 0 && <Divider aria-hidden sx={{ mb: 1 }} />}
          {canComment && isFormVisible && (
            <>
              <Box
                ref={formContainerRef}
                tabIndex={-1}
                role="region"
                aria-label={formatMessage({ id: 'Comment and rate' })}
                sx={{
                  scrollMarginTop: theme => ({
                    xs: `calc(${theme.appBarHeight}px + ${theme.spacing(1)})`,
                    sm: `calc(${theme.appBarHeight}px + ${theme.spacing(7)})`
                  })
                }}>
                <CreateCommentForm
                  isNewComment
                  onSubmit={onSubmitForm}
                  closeForm={handleToggleForm}
                  error={createMutation.error}
                  practiceStatus={status}
                />
              </Box>
              <Divider sx={{ mb: 2 }} />
            </>
          )}

          {comments.length > 0 ? (
            <List
              disablePadding
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
                '& > li + li': INFO_SECTION_DIVIDER_SX
              }}>
              {(() => {
                const sorted = sortByRelevance(comments);
                const activeIds = sorted
                  .filter(c => !c.isDeleted)
                  .map(c => c.id);
                return sorted.map(comment => (
                  <Comment
                    key={comment.id}
                    comment={comment}
                    entranceId={entranceId}
                    isEditAllowed={isEditAllowed}
                    isMoving={movingId === comment.id}
                    onMoveUp={() => handleMove(comment.id, -1)}
                    onMoveDown={() => handleMove(comment.id, 1)}
                    isFirst={comment.id === activeIds[0]}
                    isLast={comment.id === activeIds[activeIds.length - 1]}
                  />
                ));
              })()}
            </List>
          ) : (
            <Alert
              severity="info"
              content={formatMessage({
                id: 'There is currently no comment for this entrance.'
              })}
            />
          )}
        </>
      }
    />
  );
};

Comments.propTypes = {
  entranceId: PropTypes.number.isRequired,
  comments: PropTypes.arrayOf(CommentPropTypes),
  isEditAllowed: PropTypes.bool,
  openFormRequest: PropTypes.string,
  onFormRequestHandled: PropTypes.func
};

export default Comments;
