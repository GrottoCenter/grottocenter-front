import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useIntl } from 'react-intl';
import {
  useEntrance,
  useLinkDocumentToEntrance,
  usePoint,
  useLinkDocumentsToPoint
} from '@/hooks';

const getTargetId = param => {
  const id = Number(param);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const useDocumentAssociations = ({ enabled, createdDocument }) => {
  const [searchParams] = useSearchParams();
  const { formatMessage } = useIntl();
  const [skippedLinks, setSkippedLinks] = useState([]);
  const getParam = type =>
    enabled && !skippedLinks.includes(type) && searchParams.get(`${type}Id`);
  const entranceParam = getParam('entrance');
  const pointParam = getParam('point');
  const entranceId = getTargetId(entranceParam);
  const pointId = getTargetId(pointParam);
  const entranceQuery = useEntrance(entranceId);
  const pointQuery = usePoint(pointId);
  const linkEntranceMutation = useLinkDocumentToEntrance();
  const linkPointMutation = useLinkDocumentsToPoint({
    errorPresentation: 'inline'
  });
  const targets = [
    {
      type: 'entrance',
      param: entranceParam,
      id: entranceId,
      query: entranceQuery,
      mutation: linkEntranceMutation,
      link: saved =>
        linkEntranceMutation.mutate({ entranceId, document: saved }),
      loading: 'Loading the entrance data...',
      unavailable: 'documentForm.entranceUnavailable',
      linking: 'documentForm.linkingEntrance',
      failed: 'documentForm.entranceLinkFailed'
    },
    {
      type: 'point',
      param: pointParam,
      id: pointId,
      query: pointQuery,
      mutation: linkPointMutation,
      link: saved => linkPointMutation.mutate({ pointId, documents: [saved] }),
      loading: 'Loading ...',
      unavailable: 'documentForm.pointUnavailable',
      linking: 'documentForm.linkingPoint',
      failed: 'documentForm.pointLinkFailed'
    }
  ].filter(target => target.param);
  const unresolved = targets.find(
    ({ query, id }) => !id || !query.data?.id || query.data.isDeleted
  );
  const isLoadingTarget =
    unresolved?.id && unresolved.query.isPending && !unresolved.query.isPaused;

  const pending = targets.find(target => target.mutation.isPending);
  const failed = targets.find(
    target => !createdDocument?.id || target.mutation.isError
  );

  return {
    linkedEntrance:
      entranceId && !entranceQuery.data?.isDeleted ? entranceQuery.data : null,
    linkedPointName:
      pointId && !pointQuery.data?.isDeleted ? pointQuery.data?.label : null,
    notice: unresolved && {
      isLoading: isLoadingTarget,
      message: formatMessage({
        id: isLoadingTarget ? unresolved.loading : unresolved.unavailable
      }),
      retry: unresolved.id ? () => unresolved.query.refetch() : undefined,
      skip: () => setSkippedLinks(previous => [...previous, unresolved.type])
    },
    isLinking: Boolean(pending),
    linkingMessage: pending && formatMessage({ id: pending.linking }),
    linkError: failed && formatMessage({ id: failed.failed }),
    linkDocument: saved => {
      if (saved?.id) targets.forEach(target => target.link(saved));
    },
    // A retry must reuse the saved document and leave successful links alone.
    retryLink:
      failed && createdDocument?.id
        ? () => failed.link(createdDocument)
        : undefined,
    resetLinks: () => {
      linkEntranceMutation.reset();
      linkPointMutation.reset();
      setSkippedLinks([]);
    }
  };
};

export default useDocumentAssociations;
