import { useCallback, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { Box, Divider, Skeleton, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import CreateIcon from '@mui/icons-material/Create';
import DeleteIcon from '@mui/icons-material/Delete';
import ManageHistoryIcon from '@mui/icons-material/ManageHistory';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import ShareIcon from '@mui/icons-material/Share';
import EntityId from '@/components/common/EntityId';
import { usePostDeletion } from '@/hooks/usePostDeletion';
import {
  useLinkDocumentsToPoint,
  useUnlinkDocumentFromPoint,
  useDocument,
  useDocumentChildren,
  useDeleteDocument,
  useRestoreDocument,
  useLinkDocumentsToCave,
  useUnlinkDocumentToCave,
  useLinkDocumentToEntrances,
  useUnlinkDocumentToEntrance,
  useLinkDocumentToMassif,
  useUnlinkDocumentToMassif,
  useLanguages,
  useLicenses,
  findLicenseByName,
  usePermissions,
  useSharePage
} from '@/hooks';
import DocumentAuthorLabel from '@/components/common/DocumentAuthorLabel';
import PageBreadcrumbs, {
  BREADCRUMB_ROW_SX
} from '@/components/common/Layouts/PageBreadcrumbs';
import { PAGE_TITLE_STACK_SX } from '@/components/common/Layouts/PageTitle';
import OrganizationIcon from '@/components/common/OrganizationIcon';
import { LicenseBadge } from '@/components/common/LicenseTag';
import { DEFAULT_DOCUMENT_LICENSE } from '@/components/common/LicenseTag/helpers';
import {
  DEFAULT_COLLECTION_SORT_ORDER,
  DOCUMENT_SORT_ORDERS,
  sortDocuments
} from '@/utils/documentSort';
import { getIssuesYearRange } from '@/utils/documentChildrenLabel';
import { formatDocumentReference } from '@/utils/documentReference';
import {
  findDocumentPdfUrl,
  getIssuePdfFile,
  withPdfPage
} from '@/utils/pdfUrl';
import {
  getDocumentPageRanges,
  isDocumentPageCount
} from '@/utils/documentPages';
import LinkedEntityCards from '@/components/common/entitiesList/LinkedEntityCards';
import SearchEntranceForm from '@/components/appli/SearchEntranceForm';
import PointAssociationForm from '@/components/appli/Point/PointAssociationForm';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import AssociationButton from './AssociationButton';
import LocationAssociationForm from './LocationAssociationForm';
import AppLink from '../../components/common/AppLink';
import BibliographicReference from './BibliographicReference';
import DocumentModerationNotice from './DocumentModerationNotice';

import useOpenLink from '../../hooks/useOpenLink';
import CustomIcon from '../../components/common/CustomIcon';
import DocumentTypeChip from '../../components/common/DocumentTypeChip';
import {
  DOCUMENT_TYPE_ICONS,
  DOCUMENT_TYPE_FALLBACK_ICON,
  DocumentTypes,
  documentTypeHelpers,
  getDocumentTypeIcon,
  hasSameDocumentId
} from '../../utils/documentTypeHelpers';
import {
  DetailItem,
  DetailsList,
  EmptySection,
  EventDateSection,
  FilesSection,
  SummaryText
} from './Section';
import DocumentChildrenList, {
  ChildrenControls,
  ChildrenAvailabilityLegend,
  ChildrenSectionHeader,
  DocumentChildrenTiles
} from './DocumentChildrenList';
import PageContainer from '../../components/common/Layouts/PageContainer';
import PageHeader from '../../components/common/Layouts/PageHeader';
import SectionStack from '../../components/common/Layouts/SectionStack';
import ResponsiveActions from '../../components/common/Layouts/ResponsiveActions';
import ScrollableContent, {
  CountBadge
} from '../../components/common/Layouts/Fixed/ScrollableContent';
import Alert from '../../components/common/Alert';
import FetchErrorState from '../../components/common/FetchErrorState';
import {
  DeleteConfirmationDialog,
  Deleted,
  DELETED_ENTITIES,
  DeletedCard
} from '../../components/common/card/Deleted';
import ContributionMetadata from '../../components/common/Contribution/ContributionMetadata';
import {
  DocumentChildPropTypes,
  DocumentPropTypes
} from '../../types/document.type';

// An authorization document is by definition of the "Authorization To Publish"
// type, so its icon is fixed: the simple shape the API returns here carries no
// `type` field to look it up from.
const AuthorizationIcon =
  DOCUMENT_TYPE_ICONS[DocumentTypes.AUTHORIZATION_TO_PUBLISH];

const getDocumentMetadataLicense = (document, files = document?.files) =>
  files?.length || documentTypeHelpers.isAuthorizationToPublish(document?.type)
    ? document?.license
    : undefined;

const getCollectionAncestor = (issue, articleId) => {
  const collection = issue?.parent;
  return documentTypeHelpers.isCollection(collection?.type) &&
    collection.id &&
    collection.title?.trim() &&
    !collection.isDeleted &&
    !hasSameDocumentId(collection.id, issue.id) &&
    !hasSameDocumentId(collection.id, articleId)
    ? collection
    : null;
};

const InternalTextLink = ({ value, url, icon }) => (
  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>
    {icon && <Box sx={{ display: 'inline-flex', mr: 0.25 }}>{icon}</Box>}
    <AppLink to={url}>{value}</AppLink>
  </Box>
);

InternalTextLink.propTypes = {
  value: PropTypes.node.isRequired,
  url: PropTypes.string.isRequired,
  icon: PropTypes.node
};

const HalfSplitContainer = styled('div')`
  display: grid;
  grid-template-areas:
    'summary'
    'body'
    'metadata';
  gap: ${({ theme }) => theme.spacing(1)};

  ${({ theme }) => theme.breakpoints.up('md')} {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    grid-template-areas:
      'summary metadata'
      'body metadata';
    align-items: flex-start;
    column-gap: ${({ theme }) => theme.spacing(2)};
  }
`;

const MainSummary = styled('div')`
  grid-area: summary;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(1)};
`;

const MainBody = styled('div')`
  grid-area: body;
  min-width: 0;
`;

const SideColumn = styled('aside')`
  grid-area: metadata;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(1)};
`;

// The preview supplies its own section card. Flatten only this page's outer
// cards; metadata and file panels keep their own presentation and stack spacing.
const PreviewSections = styled(SectionStack)`
  & > .MuiCard-root {
    box-shadow: none;
    border-radius: 0;
  }
  & > .MuiCard-root .MuiCardContent-root {
    padding: 0;
  }
  & > .MuiCard-root > .MuiCardHeader-root {
    padding-inline: 0;
  }
`;

const Document = ({
  isLoading = true,
  error,
  isPaused = false,
  onRetry = null,
  documentData,
  documentChildren,
  hideActions = false,
  isPreview = false
}) => {
  const { formatMessage } = useIntl();
  const openLink = useOpenLink();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const deleteMutation = useDeleteDocument();
  const restoreMutation = useRestoreDocument();
  const linkCaveMutation = useLinkDocumentsToCave();
  const unlinkCaveMutation = useUnlinkDocumentToCave();
  const linkEntranceMutation = useLinkDocumentToEntrances();
  const unlinkEntranceMutation = useUnlinkDocumentToEntrance();
  const linkMassifMutation = useLinkDocumentToMassif();
  const unlinkMassifMutation = useUnlinkDocumentToMassif();
  const unlinkPointMutation = useUnlinkDocumentFromPoint();
  const linkPointMutation = useLinkDocumentsToPoint({
    errorPresentation: 'inline'
  });
  const [associationSearch, setAssociationSearch] = useState(null);
  const { data: languages = [] } = useLanguages();
  const { locale } = useSelector(state => state.intl);
  const { data: licenses } = useLicenses();
  const [issuesSortOrder, setIssuesSortOrder] = useState(
    DEFAULT_COLLECTION_SORT_ORDER
  );
  // Articles inside a collection rarely carry their own publication date, so
  // the alphabetical order is the one that actually helps here.
  const [articlesSortOrder, setArticlesSortOrder] = useState(
    DOCUMENT_SORT_ORDERS.TITLE
  );
  const [otherSortOrder, setOtherSortOrder] = useState(
    DEFAULT_COLLECTION_SORT_ORDER
  );
  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] =
    useState(false);
  const [isDeleteConfirmationPermanent, setIsDeleteConfirmationPermanent] =
    useState(false);
  const { onDeleted } = usePostDeletion({
    entityType: DELETED_ENTITIES.document
  });
  const onDeletePress = async (entityId, isPermanent) => {
    await deleteMutation.mutateAsync({
      id: documentData.id,
      entityId,
      isPermanent
    });
    onDeleted(entityId, isPermanent);
  };
  const handleShare = useSharePage();

  const canAssociate =
    permissions.isAuth &&
    !!documentData &&
    !documentData.isDeleted &&
    !deleteMutation.isPending &&
    !hideActions;
  const canUnlinkLinkedEntities = permissions.isModerator && canAssociate;
  const caveTarget = documentData?.attachedTo ?? documentData?.cave;
  const canAssociateNetwork = canAssociate && !caveTarget;
  const isNetworkSearchOpen =
    canAssociateNetwork && associationSearch === 'network';
  const canAssociatePoint = canAssociate && !documentData.point;
  const isEntranceSearchOpen = canAssociate && associationSearch === 'entrance';
  const isMassifSearchOpen = canAssociate && associationSearch === 'massif';
  const isPointSearchOpen = canAssociatePoint && associationSearch === 'point';
  const isSearchOpen =
    isEntranceSearchOpen ||
    isNetworkSearchOpen ||
    isMassifSearchOpen ||
    isPointSearchOpen;
  const isAssociating =
    linkEntranceMutation.isPending ||
    linkCaveMutation.isPending ||
    linkMassifMutation.isPending ||
    linkPointMutation.isPending;

  let onEdit = null;
  let onDelete = null;
  if (permissions.isAuth && !documentData?.isDeleted) {
    if (documentData?.isValidated) {
      onEdit = () => {
        navigate(`/ui/documents/${documentData.id}/edit`);
      };
    }
    if (permissions.isModerator || permissions.isAdmin) {
      onDelete = () => {
        setIsDeleteConfirmationPermanent(false);
        setIsDeleteConfirmationOpen(true);
      };
    }
  }

  const onRestorePress = () => {
    restoreMutation.mutate({ id: documentData.id });
  };

  const mainLanguage =
    documentData?.mainLanguage === '000' ? null : documentData?.mainLanguage;

  // This label-independent pre-check keeps DetailsList from rendering an empty
  // heading; BibliographicReference formats the text with localized labels.
  const documentReference = useMemo(
    () => formatDocumentReference(documentData),
    [documentData]
  );

  const allAuthors = useMemo(() => {
    if (!documentData) return null;
    const items = [
      ...(documentData.authors ?? []).map(a => ({
        id: `caver-${a.id}`,
        author: a,
        entityType: 'persons',
        url: `/ui/persons/${a.id}`
      })),
      ...(documentData.authorsOrganization ?? []).map(a => ({
        id: `org-${a.id}`,
        author: a,
        entityType: 'organizations',
        url: `/ui/organizations/${a.id}`
      }))
    ];
    if (items.length === 0) return null;
    return items.flatMap((a, i) => {
      const entry = (
        <InternalTextLink
          key={a.id}
          value={
            <DocumentAuthorLabel author={a.author} entityType={a.entityType} />
          }
          url={a.url}
        />
      );
      return i < items.length - 1 ? [entry, ' · '] : [entry];
    });
  }, [documentData]);

  const pageRanges = useMemo(
    () => getDocumentPageRanges(documentData?.pages).filter(Boolean),
    [documentData?.pages]
  );

  const pageFiles = useMemo(() => {
    if (!documentData?.parent?.files?.length) return [];
    const file = getIssuePdfFile(documentData);
    if (!file) return [];
    // Without usable article pages, still prefer a hosted parent PDF.
    if (pageRanges.length === 0) return [file];
    const parentExt = file.fileName?.match(/\.[^.]+$/)?.[0] ?? '';
    return pageRanges.map(({ start, end }) => {
      const completePath = withPdfPage(
        file.completePath,
        start,
        file.pdfPageOffset
      );
      const label = formatMessage(
        {
          id: end ? 'Pages {start}-{end} of {title}' : 'Page {start} of {title}'
        },
        { start, end, title: documentData.parent.title }
      );
      return { fileName: `${label}${parentExt}`, completePath };
    });
  }, [documentData, formatMessage, pageRanges]);

  const allFiles = useMemo(
    () => [...(documentData?.files ?? []), ...pageFiles],
    [documentData, pageFiles]
  );

  const isArticle = documentTypeHelpers.isArticle(documentData?.type);
  const parent = documentData?.parent;
  const ownPdfUrl = findDocumentPdfUrl(documentData);
  const parentPdfUrl = findDocumentPdfUrl(parent);
  const parentPdfOffset =
    parent?.identifierType === 'url' && parentPdfUrl === parent.identifier
      ? parent.identifierPdfPageOffset
      : null;
  const externalPdfUrl =
    ownPdfUrl ??
    withPdfPage(parentPdfUrl, pageRanges[0]?.start, parentPdfOffset);
  const hasArticleFiles = isArticle && !!documentData.files?.length;
  const documentLicense = documentData?.license;
  // The API also fills in CC BY-SA for file-free references saved without a license.
  const hasArticleLicense =
    isArticle &&
    !!documentLicense &&
    (hasArticleFiles ||
      !!documentData.option ||
      !!documentData.authorizationDocument?.id ||
      documentLicense !== DEFAULT_DOCUMENT_LICENSE);
  const showsIssuePdf =
    pageFiles.length > 0 ||
    (!!parentPdfUrl && !ownPdfUrl && allFiles.length === 0);
  const needsIssueLicense = isArticle && !hasArticleLicense && showsIssuePdf;
  const hasIssueParent =
    isArticle &&
    documentTypeHelpers.isIssue(parent?.type) &&
    !!parent.id &&
    !parent.isDeleted &&
    !hasSameDocumentId(parent.id, documentData.id);
  const embeddedCollection = hasIssueParent
    ? getCollectionAncestor(parent, documentData.id)
    : null;
  const needsIssueForBreadcrumb = hasIssueParent && !embeddedCollection;
  const issueId =
    needsIssueLicense || needsIssueForBreadcrumb ? parent?.id : null;
  // The issue detail supplies the collection and, when needed, the PDF license.
  const { data: issue } = useDocument(issueId, {
    skipErrorNotification: needsIssueForBreadcrumb && !needsIssueLicense
  });
  const isMatchingIssue = hasSameDocumentId(issueId, issue?.id);
  const issueLicense =
    needsIssueLicense && isMatchingIssue
      ? getDocumentMetadataLicense(issue)
      : undefined;
  const collection =
    embeddedCollection ??
    (needsIssueForBreadcrumb &&
    isMatchingIssue &&
    !issue.isDeleted &&
    documentTypeHelpers.isIssue(issue.type)
      ? getCollectionAncestor(issue, documentData.id)
      : null);

  const childIssues = useMemo(
    () => (documentChildren ?? []).filter(d => d.type === 'Issue'),
    [documentChildren]
  );
  const sortedChildIssues = useMemo(
    () => sortDocuments(childIssues, issuesSortOrder, locale),
    [childIssues, issuesSortOrder, locale]
  );
  const childArticles = useMemo(
    () => (documentChildren ?? []).filter(d => d.type === 'Article'),
    [documentChildren]
  );
  const sortedChildArticles = useMemo(
    () => sortDocuments(childArticles, articlesSortOrder, locale),
    [childArticles, articlesSortOrder, locale]
  );
  const childOther = useMemo(
    () =>
      (documentChildren ?? []).filter(
        d => d.type !== 'Issue' && d.type !== 'Article'
      ),
    [documentChildren]
  );
  const sortedChildOther = useMemo(
    () => sortDocuments(childOther, otherSortOrder, locale),
    [childOther, otherSortOrder, locale]
  );

  // Holdings statement: the span the run actually covers.
  const issuesYearRange = useMemo(
    () => getIssuesYearRange(childIssues),
    [childIssues]
  );

  const linkedEntities = useMemo(() => {
    if (!documentData) return [];
    // attachedTo selects the page to visit. The association still belongs to the cave.
    const isSingleEntrance = caveTarget?.type === 'entrance';
    const caveId =
      documentData.cave?.id ?? (isSingleEntrance ? null : caveTarget?.id);
    const hasDirectEntranceLink =
      isSingleEntrance &&
      documentData.entrances?.some(entrance => entrance.id === caveTarget.id);
    const targetName =
      caveTarget?.name || documentData.cave?.name || `#${caveTarget?.id}`;
    return [
      ...(documentData.massifs ?? []).map(entity => ({
        id: entity.id,
        type: 'massif',
        iconType: 'massif',
        label: entity.name,
        typeLabel: formatMessage({ id: 'Massif' }),
        url: `/ui/massifs/${entity.id}`,
        canUnlink: true
      })),
      ...(caveTarget
        ? [
            {
              id: caveTarget.id,
              caveId,
              type: 'cave',
              iconType: isSingleEntrance ? 'entrance' : 'network',
              label: hasDirectEntranceLink
                ? `${targetName} (${formatMessage({ id: 'Cave' })})`
                : targetName,
              typeLabel: formatMessage({
                id: isSingleEntrance ? 'Entrance' : 'Network'
              }),
              url: isSingleEntrance
                ? `/ui/entrances/${caveTarget.id}`
                : `/ui/caves/${caveTarget.id}`,
              canUnlink: Boolean(caveId)
            }
          ]
        : []),
      ...(documentData.entrances ?? []).map(entity => ({
        id: entity.id,
        type: 'entrance',
        iconType: 'entrance',
        label: entity.name,
        typeLabel: formatMessage({ id: 'Entrance' }),
        url: `/ui/entrances/${entity.id}`,
        canUnlink: true
      })),
      ...(documentData.point
        ? [
            {
              id: documentData.point.id,
              type: 'point',
              iconType: 'point',
              label: documentData.point.label,
              secondary: formatMessage({ id: 'Point' }),
              url: `/ui/points/${documentData.point.id}`,
              canUnlink: true
            }
          ]
        : [])
    ];
  }, [documentData, caveTarget, formatMessage]);

  const { isCollection, isIssue, isEvent, isAuthorizationToPublish } =
    documentTypeHelpers;
  const canCreateChild =
    permissions.isAuth &&
    !!documentData &&
    !documentData.isDeleted &&
    !hideActions &&
    !isPreview &&
    !deleteMutation.isPending;
  const hasLinkedEntities = linkedEntities.length > 0;
  const docType = documentData?.type;
  const hasGrantedLicense = isAuthorizationToPublish(docType);
  const metadataLicense = isArticle
    ? (hasArticleLicense && documentLicense) || issueLicense
    : getDocumentMetadataLicense(documentData, allFiles);
  // Wait for the deed URL so the badge doesn't change into a link after rendering.
  const licenseObject = licenses
    ? (findLicenseByName(licenses, metadataLicense) ?? metadataLicense)
    : undefined;
  let licenseLabel = 'License';
  if (hasGrantedLicense) licenseLabel = 'documentForm.grantedLicense';
  else if (issueLicense) licenseLabel = 'documentDetails.issueLicense';
  else if (hasArticleFiles)
    licenseLabel = 'documentDetails.articleFilesLicense';
  const childType = isCollection(docType)
    ? DocumentTypes.ISSUE
    : DocumentTypes.ARTICLE;
  const createChildAction = canCreateChild ? (
    <SectionCreateButton
      to={`/ui/entity/add/document?type=${childType}&parentId=${documentData.id}`}
      label={formatMessage({ id: 'New' })}
      tooltip={formatMessage({
        id:
          childType === DocumentTypes.ISSUE ? 'Add an issue' : 'Add an article'
      })}
      testId="create-child-document"
    />
  ) : undefined;
  const DocumentTypeIcon =
    DOCUMENT_TYPE_ICONS[docType] ?? DOCUMENT_TYPE_FALLBACK_ICON;

  const isActionLoading = deleteMutation.isPending || restoreMutation.isPending;

  const snapshotUrl = documentData
    ? `/ui/documents/${documentData.id}/snapshots`
    : null;

  const ParentTypeIcon = getDocumentTypeIcon(parent?.type);
  const breadcrumb = parent ? (
    <PageBreadcrumbs>
      {(collection ? [collection, parent] : [parent]).map(ancestor => {
        const AncestorIcon = getDocumentTypeIcon(ancestor.type);
        return (
          <AppLink
            key={ancestor.id}
            to={`/ui/documents/${ancestor.id}`}
            underline="hover"
            color="inherit"
            sx={BREADCRUMB_ROW_SX}>
            <AncestorIcon sx={{ fontSize: 'inherit' }} />
            {ancestor.title}
          </AppLink>
        );
      })}
    </PageBreadcrumbs>
  ) : null;

  // A collection is the root of its hierarchy, so its subheader slot is free for
  // the holdings statement. If one ever does have a parent, navigation wins.
  const coverage =
    isCollection(docType) && issuesYearRange ? (
      <Typography variant="body1" color="textSecondary">
        {formatMessage(
          {
            id:
              issuesYearRange.start === issuesYearRange.end
                ? 'Published in {year}'
                : 'Published from {start} to {end}'
          },
          { ...issuesYearRange, year: issuesYearRange.start }
        )}
      </Typography>
    ) : null;

  const actions = hideActions ? null : (
    <ResponsiveActions
      items={[
        {
          key: 'share',
          icon: <ShareIcon />,
          label: formatMessage({ id: 'Copy link' }),
          onClick: handleShare
        },
        {
          key: 'edit',
          icon: <CreateIcon />,
          label: formatMessage({ id: 'Edit properties' }),
          onClick: onEdit,
          hidden: !onEdit
        },
        {
          key: 'snapshot',
          icon: <ManageHistoryIcon />,
          label: formatMessage({ id: 'Page history' }),
          onClick: snapshotUrl ? () => openLink(snapshotUrl) : undefined,
          hidden: !snapshotUrl
        },
        {
          key: 'delete',
          icon: <DeleteIcon />,
          label: formatMessage({ id: 'Delete' }),
          onClick: onDelete,
          hidden: !onDelete,
          destructive: true
        }
      ]}
    />
  );

  // What sits under the description depends on the document type: a
  // collection lists its issues, an event shows its date, anything else
  // shows the attached files.
  let bodySection = documentData && (
    <FilesSection
      documentTitle={documentData.title}
      description={documentData.description}
      documentId={hideActions ? undefined : documentData.id}
      files={allFiles}
      externalPdfUrl={allFiles.length ? ownPdfUrl : externalPdfUrl}
      topographyTitle={
        documentTypeHelpers.isTopographicDrawing(docType)
          ? (documentData.title ?? '')
          : undefined
      }
    />
  );
  if (isCollection(docType)) {
    bodySection = (
      <Box>
        <ChildrenSectionHeader
          title={
            // h2 in secondary with the shared CountBadge, exactly like
            // ScrollableContent's own titles: this is a section heading among
            // its peers, and h5 under the page's h1 skipped three levels for
            // no reason.
            <Typography variant="h2" color="secondary">
              {formatMessage({ id: 'Issues' })}
              <CountBadge count={childIssues.length} />
            </Typography>
          }
          controls={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ChildrenControls
                documents={childIssues}
                sortOrder={issuesSortOrder}
                onSortOrderChange={setIssuesSortOrder}
              />
              {createChildAction}
            </Box>
          }
        />
        <ChildrenAvailabilityLegend documents={childIssues} />
        {childIssues.length > 0 ? (
          <DocumentChildrenTiles
            documents={sortedChildIssues}
            collectionTitle={documentData.title}
          />
        ) : (
          <EmptySection
            icon={<NewspaperIcon fontSize="large" color="disabled" />}
            message={formatMessage({
              id: 'No issues in this collection.'
            })}
          />
        )}
      </Box>
    );
  } else if (isEvent(docType)) {
    bodySection = <EventDateSection date={documentData.datePublication} />;
  }

  const shouldShowExternalPdfNotice =
    allFiles.length === 0 &&
    Boolean(externalPdfUrl) &&
    !isCollection(docType) &&
    !isEvent(docType);

  const DocumentContainer = isPreview ? Box : PageContainer;
  const DocumentSections = isPreview ? PreviewSections : SectionStack;

  return (
    <DocumentContainer>
      {isPreview ? (
        <Box sx={{ ...PAGE_TITLE_STACK_SX, mb: 1.5 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              columnGap: 0.5
            }}>
            <CustomIcon type="bibliography" size={24} />
            <Typography
              variant="h3"
              color="secondary"
              sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {documentData?.title ?? (isLoading ? <Skeleton /> : '')}
            </Typography>
            <EntityId id={documentData?.id} label={documentData?.title} />
          </Box>
          {breadcrumb ?? coverage}
        </Box>
      ) : (
        <PageHeader
          entityId={documentData?.id}
          title={documentData?.title ?? (isLoading ? undefined : '')}
          icon={<CustomIcon type="bibliography" />}
          subheader={breadcrumb ?? coverage}
          actions={actions}
        />
      )}
      <DeleteConfirmationDialog
        entityType={DELETED_ENTITIES.document}
        entityId={documentData?.id}
        entityName={documentData?.title}
        entityIcon={<DocumentTypeIcon color="primary" sx={{ fontSize: 28 }} />}
        existingRedirectId={
          documentData?.isDeleted ? documentData.redirectTo : null
        }
        isOpen={isDeleteConfirmationOpen}
        isLoading={isActionLoading}
        error={deleteMutation.error}
        isPermanent={isDeleteConfirmationPermanent}
        onClose={() => {
          setIsDeleteConfirmationOpen(false);
          deleteMutation.reset();
        }}
        onConfirmation={entity =>
          onDeletePress(entity?.id, isDeleteConfirmationPermanent)
        }
      />
      {/* One stack for the whole body rather than one per branch: a deleted
          document still renders its sections underneath the notice, and an
          error can arrive while the children are still loading. */}
      <DocumentSections
        data-testid={isPreview ? 'document-preview-sections' : undefined}>
        {documentData?.isDeleted && (
          <ScrollableContent
            content={
              <DeletedCard
                entityType={DELETED_ENTITIES.document}
                entity={documentData}
                isLoading={isActionLoading}
                error={restoreMutation.error}
                standalone={false}
                onRestorePress={
                  !hideActions &&
                  !isPreview &&
                  permissions.isAuth &&
                  (permissions.isAdmin || permissions.isModerator)
                    ? onRestorePress
                    : null
                }
                onPermanentDeletePress={
                  !hideActions &&
                  !isPreview &&
                  permissions.isAuth &&
                  permissions.isAdmin
                    ? () => {
                        setIsDeleteConfirmationPermanent(true);
                        setIsDeleteConfirmationOpen(true);
                      }
                    : null
                }
              />
            }
          />
        )}
        {isLoading && (
          <ScrollableContent
            content={
              <>
                <Skeleton width={75} />
                <Skeleton />
                <Skeleton width={100} />
                <Skeleton variant="rectangular" height={150} />
                <Skeleton width={125} />
                <Skeleton variant="rectangular" height={80} />
              </>
            }
          />
        )}
        {(error || isPaused) && (
          <ScrollableContent
            content={
              <FetchErrorState
                error={error}
                isPaused={isPaused}
                onRetry={onRetry}
                messageId="Error, the document data you are looking for is not available."
              />
            }
          />
        )}
        {documentData && (
          <>
            <ScrollableContent
              content={
                <>
                  <HalfSplitContainer>
                    <MainSummary>
                      {!isLoading && !isPreview && (
                        <DocumentModerationNotice
                          document={documentData}
                          canOpenValidation={
                            !hideActions &&
                            permissions.isAuth &&
                            permissions.isModerator
                          }
                        />
                      )}
                      <SummaryText>{documentData.description}</SummaryText>
                    </MainSummary>
                    <MainBody>{bodySection}</MainBody>
                    <SideColumn>
                      <DetailsList
                        title={formatMessage({ id: 'Metadata' })}
                        referenceTitle={formatMessage({
                          id: 'Bibliographic reference'
                        })}
                        reference={
                          documentReference ? (
                            <BibliographicReference document={documentData} />
                          ) : null
                        }>
                        <DetailItem
                          label={formatMessage({ id: 'Type' })}
                          value={
                            documentData.type ? (
                              <DocumentTypeChip type={documentData.type} />
                            ) : null
                          }
                        />
                        <DetailItem
                          label={formatMessage({ id: 'Language' })}
                          value={
                            languages.find(e => e.id === mainLanguage)
                              ?.refName ?? mainLanguage
                          }
                        />
                        <DetailItem
                          label={formatMessage({ id: 'Publication date' })}
                          value={documentData.datePublication}
                        />
                        <DetailItem
                          label={formatMessage({
                            id:
                              documentData.type === DocumentTypes.REPORT &&
                              isDocumentPageCount(documentData.pages)
                                ? 'Number of pages'
                                : 'Pages'
                          })}
                          value={documentData.pages}
                        />
                        <DetailItem
                          label={formatMessage({ id: 'Issue' })}
                          value={documentData.issue}
                        />
                        {metadataLicense && (
                          <DetailItem
                            label={formatMessage({ id: licenseLabel })}
                            value={
                              <Stack
                                spacing={0.5}
                                sx={{ alignItems: 'flex-start' }}>
                                <LicenseBadge
                                  license={licenseObject}
                                  linkToDeed
                                  size={40}
                                />
                                {hasGrantedLicense && (
                                  <Typography
                                    variant="caption"
                                    color="text.secondary">
                                    {formatMessage({
                                      id: 'documentForm.grantedLicenseScope'
                                    })}
                                  </Typography>
                                )}
                              </Stack>
                            }
                          />
                        )}
                        <DetailItem
                          fullWidth
                          label={formatMessage({ id: 'Parent document' })}
                          value={
                            documentData.parent ? (
                              <InternalTextLink
                                // primary, to read as one unit with the link it
                                // labels rather than as a separate black glyph
                                icon={
                                  <ParentTypeIcon
                                    fontSize="small"
                                    color="primary"
                                  />
                                }
                                value={documentData.parent.title}
                                url={`/ui/documents/${documentData.parent.id}`}
                              />
                            ) : null
                          }
                        />
                        <DetailItem
                          fullWidth
                          label={formatMessage({ id: 'Authors' })}
                          value={allAuthors}
                        />
                        <DetailItem
                          fullWidth
                          label={formatMessage({ id: 'Editor' })}
                          value={
                            documentData.editor ? (
                              <InternalTextLink
                                icon={
                                  <OrganizationIcon
                                    organizationType={documentData.editor.type}
                                    size={18}
                                  />
                                }
                                value={documentData.editor.name}
                                url={`/ui/organizations/${documentData.editor.id}`}
                              />
                            ) : null
                          }
                        />
                        <DetailItem
                          fullWidth
                          label={formatMessage({ id: 'Library' })}
                          value={
                            documentData.library ? (
                              <InternalTextLink
                                icon={
                                  <CustomIcon
                                    type="organization"
                                    size={18}
                                    alt=""
                                  />
                                }
                                value={documentData.library.name}
                                url={`/ui/organizations/${documentData.library.id}`}
                              />
                            ) : null
                          }
                        />
                        <DetailItem
                          fullWidth
                          label={documentData.identifierType?.toUpperCase()}
                          value={documentData.identifier}
                          url={
                            documentData.identifierType === 'url'
                              ? documentData.identifier
                              : undefined
                          }
                        />
                        <DetailItem
                          fullWidth
                          label={formatMessage({
                            id: 'Publication (BBS legacy)'
                          })}
                          value={documentData?.oldBBS?.publicationOther}
                        />
                        <DetailItem
                          fullWidth
                          label={formatMessage({
                            id: 'Publication number (BBS legacy)'
                          })}
                          value={documentData?.oldBBS?.publicationFascicule}
                        />
                        <DetailItem
                          fullWidth
                          label={formatMessage({ id: 'Subjects' })}
                          value={
                            documentData.subjects?.length
                              ? documentData.subjects
                                  .map(
                                    s =>
                                      `${s.id} ${formatMessage({
                                        id: s.id,
                                        defaultMessage: s.subject
                                      })}`
                                  )
                                  .join(' · ')
                              : null
                          }
                        />
                        <DetailItem
                          fullWidth
                          // Not "Regions": the field is iso3166 and most often
                          // holds a country. "Regions" stays in use elsewhere for
                          // actual region lists.
                          label={formatMessage({ id: 'Geographic coverage' })}
                          value={
                            documentData.iso3166?.length
                              ? documentData.iso3166
                                  .map(e => `${e.name} (${e.iso})`)
                                  .join(' · ')
                              : null
                          }
                        />
                        {permissions.isModerator && (
                          <DetailItem
                            fullWidth
                            label={formatMessage({ id: 'Authorization' })}
                            value={
                              documentData.authorizationDocument?.title ? (
                                <InternalTextLink
                                  icon={
                                    <AuthorizationIcon
                                      fontSize="small"
                                      color="primary"
                                    />
                                  }
                                  value={
                                    documentData.authorizationDocument.title
                                  }
                                  url={`/ui/documents/${documentData.authorizationDocument.id}`}
                                />
                              ) : null
                            }
                          />
                        )}
                        <DetailItem
                          fullWidth
                          label={formatMessage({ id: 'Source' })}
                          value={
                            documentData.importSource
                              ? `${documentData.importId}#${documentData.importSource}`
                              : null
                          }
                        />
                        {shouldShowExternalPdfNotice && (
                          <Box sx={{ gridColumn: '1 / -1', mt: 1 }}>
                            <Alert
                              disableMargins
                              severity="info"
                              content={formatMessage({
                                id: 'This PDF is displayed from an external website. Grottocenter does not host it and claims no rights over it.'
                              })}
                            />
                          </Box>
                        )}
                      </DetailsList>
                    </SideColumn>
                  </HalfSplitContainer>
                  <ContributionMetadata
                    createdBy={documentData.creator}
                    createdAt={documentData.dateInscription}
                  />
                </>
              }
            />

            {(hasLinkedEntities || canAssociate) && (
              <ScrollableContent
                dense
                title={formatMessage({ id: 'Linked entities' })}
                icon={
                  canAssociate ? (
                    <AssociationButton
                      canAssociateNetwork={canAssociateNetwork}
                      canAssociatePoint={canAssociatePoint}
                      isOpen={isSearchOpen}
                      disabled={isAssociating}
                      onSelect={setAssociationSearch}
                    />
                  ) : undefined
                }
                content={
                  <>
                    {isEntranceSearchOpen && (
                      <SearchEntranceForm
                        onSubmit={entrances =>
                          linkEntranceMutation.mutateAsync({
                            documentId: documentData.id,
                            entrances
                          })
                        }
                        onSuccess={() => setAssociationSearch(null)}
                      />
                    )}
                    {isNetworkSearchOpen && (
                      <LocationAssociationForm
                        type="network"
                        isPending={linkCaveMutation.isPending}
                        onSubmit={caveId =>
                          linkCaveMutation.mutate(
                            { caveId, documents: [documentData] },
                            { onSuccess: () => setAssociationSearch(null) }
                          )
                        }
                      />
                    )}
                    {isMassifSearchOpen && (
                      <LocationAssociationForm
                        type="massif"
                        linkedMassifs={documentData.massifs}
                        isPending={linkMassifMutation.isPending}
                        onSubmit={massifId =>
                          linkMassifMutation.mutate(
                            { massifId, document: documentData },
                            { onSuccess: () => setAssociationSearch(null) }
                          )
                        }
                      />
                    )}
                    {isPointSearchOpen && (
                      <PointAssociationForm
                        target={{
                          type: 'document',
                          id: documentData.id,
                          name: documentData.title
                        }}
                        isPending={linkPointMutation.isPending}
                        error={linkPointMutation.error}
                        onDismiss={linkPointMutation.reset}
                        onSubmit={pointId =>
                          linkPointMutation.mutate(
                            { pointId, documents: [documentData] },
                            { onSuccess: () => setAssociationSearch(null) }
                          )
                        }
                      />
                    )}
                    {isSearchOpen && hasLinkedEntities && <Divider />}
                    {hasLinkedEntities ? (
                      <LinkedEntityCards
                        entities={linkedEntities}
                        onUnlink={
                          canUnlinkLinkedEntities
                            ? entity => {
                                if (entity.type === 'cave') {
                                  return unlinkCaveMutation.mutateAsync({
                                    caveId: entity.caveId,
                                    documentId: documentData.id
                                  });
                                }
                                if (entity.type === 'entrance') {
                                  return unlinkEntranceMutation.mutateAsync({
                                    entranceId: entity.id,
                                    documentId: documentData.id
                                  });
                                }
                                if (entity.type === 'massif') {
                                  return unlinkMassifMutation.mutateAsync({
                                    massifId: entity.id,
                                    documentId: documentData.id
                                  });
                                }
                                if (entity.type === 'point') {
                                  return unlinkPointMutation.mutateAsync({
                                    pointId: entity.id,
                                    documentId: documentData.id
                                  });
                                }
                                throw new Error(
                                  `Unsupported document unlink type: ${entity.type}`
                                );
                              }
                            : undefined
                        }
                        isUnlinking={
                          unlinkCaveMutation.isPending ||
                          unlinkEntranceMutation.isPending ||
                          unlinkMassifMutation.isPending ||
                          unlinkPointMutation.isPending
                        }
                      />
                    ) : (
                      !isSearchOpen && (
                        <Alert
                          severity="info"
                          content={formatMessage({ id: 'No linked entities.' })}
                        />
                      )
                    )}
                  </>
                }
              />
            )}

            {(childArticles.length > 0 || isIssue(docType)) && (
              <ScrollableContent
                dense
                title={formatMessage({ id: 'Articles' })}
                count={childArticles.length}
                icon={isIssue(docType) ? createChildAction : undefined}
                headerControls={
                  <ChildrenControls
                    documents={childArticles}
                    sortOrder={articlesSortOrder}
                    onSortOrderChange={setArticlesSortOrder}
                  />
                }
                subheader={
                  <ChildrenAvailabilityLegend documents={childArticles} />
                }
                hideSubheaderWhenCollapsed
                content={
                  childArticles.length > 0 ? (
                    <DocumentChildrenList documents={sortedChildArticles} />
                  ) : (
                    <EmptySection
                      message={formatMessage({
                        id: 'No articles in this issue.'
                      })}
                    />
                  )
                }
              />
            )}

            {!isCollection(docType) && childIssues.length > 0 && (
              <ScrollableContent
                dense
                title={formatMessage({ id: 'Issues' })}
                count={childIssues.length}
                headerControls={
                  <ChildrenControls
                    documents={childIssues}
                    sortOrder={issuesSortOrder}
                    onSortOrderChange={setIssuesSortOrder}
                  />
                }
                subheader={
                  <ChildrenAvailabilityLegend documents={childIssues} />
                }
                hideSubheaderWhenCollapsed
                content={<DocumentChildrenList documents={sortedChildIssues} />}
              />
            )}

            {childOther.length > 0 && (
              <ScrollableContent
                dense
                title={formatMessage({ id: 'Child documents' })}
                count={childOther.length}
                headerControls={
                  <ChildrenControls
                    documents={childOther}
                    sortOrder={otherSortOrder}
                    onSortOrderChange={setOtherSortOrder}
                  />
                }
                subheader={
                  <ChildrenAvailabilityLegend documents={childOther} />
                }
                hideSubheaderWhenCollapsed
                content={<DocumentChildrenList documents={sortedChildOther} />}
              />
            )}
          </>
        )}
      </DocumentSections>
    </DocumentContainer>
  );
};

const DocumentDetails = ({
  id,
  hideActions = false,
  documentData = null,
  isPreview = false
}) => {
  const permissions = usePermissions();
  const { documentId: documentIdFromRoute } = useParams();
  const documentId = parseInt(documentIdFromRoute ?? id, 10);
  const {
    data: details,
    isPending: isDetailsPending,
    isPaused: isDetailsPaused,
    error: detailsError,
    refetch: refetchDetails
  } = useDocument(documentId);
  const {
    data: children = [],
    isPending: isDocumentChildrenLoading,
    error: childrenError,
    refetch: refetchChildren
  } = useDocumentChildren(documentId);
  // The document body renders its language by name, so it must not appear
  // before the list is known. Calling useLanguages here as well as in <Document>
  // costs nothing: React Query dedupes the two into a single request.
  const { isPending: isLanguagesPending } = useLanguages();

  const fetchError = detailsError ?? childrenError;
  const onRetry = useCallback(() => {
    refetchDetails();
    refetchChildren();
  }, [refetchDetails, refetchChildren]);

  return details?.isDeleted &&
    !permissions.isModerator &&
    !permissions.isAdmin ? (
    <Deleted entityType={DELETED_ENTITIES.document} entity={details} />
  ) : (
    <Document
      // Navigating between documents without leaving the page (breadcrumb, then
      // a sibling) keeps the component mounted: without the key, the three sort
      // selects and wantedDeletedState would carry over from the previous
      // document and act on the new one. Looks like an unusual key — don't
      // remove as "redundant" during refactoring, it is what forces the state
      // reset.
      key={documentId}
      isLoading={
        !documentId ||
        isDetailsPending ||
        isDocumentChildrenLoading ||
        isLanguagesPending
      }
      // Deliberately not exclusive: a children-fetch failure alongside a
      // successful detail fetch still renders the document content plus the
      // error card, as a degraded state rather than blanking the whole page.
      error={fetchError}
      isPaused={isDetailsPaused}
      onRetry={onRetry}
      documentData={documentData ?? details}
      documentChildren={children}
      hideActions={hideActions || isPreview}
      isPreview={isPreview}
    />
  );
};

export default DocumentDetails;

Document.propTypes = {
  isLoading: PropTypes.bool,
  error: PropTypes.shape({}),
  isPaused: PropTypes.bool,
  onRetry: PropTypes.func,
  documentData: DocumentPropTypes,
  documentChildren: PropTypes.arrayOf(DocumentChildPropTypes),
  hideActions: PropTypes.bool,
  isPreview: PropTypes.bool
};

DocumentDetails.propTypes = {
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  hideActions: PropTypes.bool,
  documentData: DocumentPropTypes,
  isPreview: PropTypes.bool
};
