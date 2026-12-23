import {
  IS_DELETED,
  IS_MODIFIED
} from '@/components/appli/EntitiesForm/Document/formElements/AddFileForm/FileHelpers';
import { canSetPanorama } from './documentPanorama';
import { documentTypeHelpers } from './documentTypeHelpers';
import { getSubjectCode } from './subjectHelpers';

// This determines whether the moderation preview shows a diff, not its status.
// UI convention: a document is new until its first moderation decision.
// Corrections before that decision remain a creation, reviewed in full.
// The API also sets validator on refusal, so a refused document submitted
// again after correction intentionally counts as modified, even if it has
// never been accepted. Read validator from the base detail: pending snapshots
// omit it, and edits reset isValidated/dateValidation but retain validator.
export const getDocumentSubmissionKind = current => {
  if (!current?.dateInscription) return 'unknown';
  return current.validator ? 'modification' : 'creation';
};

const getProposedDocumentFiles = (current, proposed) => {
  const changedIds = new Set(
    [
      ...(proposed.modifiedFiles ?? []),
      ...(proposed.deletedFiles ?? []),
      ...(proposed.newFiles ?? [])
    ].map(file => String(file.id))
  );
  return [
    ...(proposed.files ?? []).filter(file => !changedIds.has(String(file.id))),
    ...(proposed.modifiedFiles ?? []).map(file => {
      const old = (current.files ?? []).find(
        item => String(item.id) === String(file.id)
      );
      return {
        ...file,
        // toFile fills missing rename metadata with null or an undefined path.
        // Keep the original download, thumbnails and metadata for this file.
        ...old,
        fileName: file.fileName ?? old?.fileName,
        ...(typeof file.isPanorama === 'boolean'
          ? { isPanorama: file.isPanorama }
          : {}),
        pdfPageOffset: Object.hasOwn(file, 'pdfPageOffset')
          ? file.pdfPageOffset
          : old?.pdfPageOffset
      };
    }),
    ...(proposed.newFiles ?? [])
  ];
};

const resolveOrganization = (organization, currentOrganizations) => {
  if (!organization) return organization;
  return {
    ...organization,
    // Pending TGrotto rows omit t_name. Reuse names only for matching ids.
    name:
      organization.name ||
      currentOrganizations.find(
        old => String(old.id) === String(organization.id)
      )?.name ||
      String(organization.id)
  };
};

export const prepareDocumentPreview = (current, proposed) => ({
  ...current,
  ...proposed,
  // These relations and metadata are not editable through the submission form,
  // and populateJSON returns empty relations for them in the pending detail.
  creator: current.creator,
  dateInscription: current.dateInscription,
  dateReviewed: current.dateReviewed,
  entrances: current.entrances,
  cave: current.cave,
  editor: resolveOrganization(
    Object.hasOwn(proposed, 'editor') ? proposed.editor : current.editor,
    [current.editor].filter(Boolean)
  ),
  library: resolveOrganization(
    Object.hasOwn(proposed, 'library') ? proposed.library : current.library,
    [current.library].filter(Boolean)
  ),
  authors: (proposed.authors ?? []).map(author => ({
    ...author,
    type:
      author.type ??
      current.authors?.find(old => String(old.id) === String(author.id))?.type,
    nickname: author.nickname || String(author.id)
  })),
  authorsOrganization: (proposed.authorsOrganization ?? []).map(author =>
    resolveOrganization(author, current.authorsOrganization ?? [])
  ),
  files: getProposedDocumentFiles(current, proposed)
});

export const prepareDocumentEdit = (current, proposed) => {
  const preview = prepareDocumentPreview(current, proposed);
  return {
    ...preview,
    option: proposed.option ?? current.option,
    license: proposed.license ?? current.license,
    authorizationDocument:
      proposed.authorizationDocument ?? current.authorizationDocument,
    files: [
      ...preview.files.map(file => ({
        ...file,
        state: (proposed.modifiedFiles ?? []).some(
          modified => String(modified.id) === String(file.id)
        )
          ? IS_MODIFIED
          : undefined
      })),
      ...(proposed.deletedFiles ?? []).map(file => ({
        ...(current.files ?? []).find(
          old => String(old.id) === String(file.id)
        ),
        ...file,
        state: IS_DELETED
      }))
    ]
  };
};

const TEXT_FIELDS = [
  ['title', 'Title'],
  ['description', 'Description'],
  ['creatorComment', 'Creator comment'],
  ['type', 'Document type'],
  ['datePublication', 'Publication Date'],
  ['identifier', 'Identifier'],
  ['identifierType', 'Identifier type'],
  ['identifierPdfPageOffset', 'pdfPagination.adjust'],
  ['pages', 'Pages'],
  ['issue', 'Issue'],
  ['license', 'License'],
  ['option', 'Licensing type'],
  ['mainLanguage', 'Title and description language']
];

const authorName = author =>
  author.nickname || author.name || String(author.id);

const COLLECTION_FIELDS = [
  ...['authors', 'authorsOrganization'].map(field => ({
    field,
    label: 'Authors',
    identity: author => String(author.id),
    text: authorName
  })),
  {
    field: 'subjects',
    label: 'Subjects',
    identity: getSubjectCode,
    text: subject =>
      `${getSubjectCode(subject)} ${subject.subject || ''}`.trim()
  },
  {
    field: 'iso3166',
    label: 'Geographic coverage',
    identity: region => region.iso,
    text: region =>
      region.name ? `${region.name} (${region.iso})` : region.iso
  },
  {
    field: 'languages',
    label: 'Languages',
    identity: language => language,
    text: language => language
  }
];

// Only compare the known, directly supplied fields. In particular, an empty
// populated collection can also mean "omitted" in a partial API submission,
// so do not report a whole author collection as deleted on that evidence.
export const getDocumentChanges = (current, proposed) => {
  const preview = prepareDocumentPreview(current, proposed);
  const changes = TEXT_FIELDS.flatMap(([field, label]) => {
    if (!Object.hasOwn(proposed, field)) return [];
    const oldText = String(current[field] ?? '');
    const newText = String(proposed[field] ?? '');
    if (oldText === newText) return [];
    const changeLabel =
      field === 'license' &&
      documentTypeHelpers.isAuthorizationToPublish(preview.type)
        ? 'documentForm.grantedLicense'
        : label;
    return [{ field, label: changeLabel, oldText, newText }];
  });

  COLLECTION_FIELDS.forEach(({ field, label, identity, text }) => {
    // As with authors, an empty populated relation can mean it was omitted.
    if (!proposed[field]?.length || !Array.isArray(current[field])) return;
    const sort = items =>
      [...items].sort((a, b) => identity(a).localeCompare(identity(b)));
    const oldItems = sort(current[field]);
    const newItems = sort(preview[field]);
    if (
      JSON.stringify(oldItems.map(identity)) ===
      JSON.stringify(newItems.map(identity))
    )
      return;
    changes.push({
      field,
      label,
      oldText: oldItems.map(text).join(' · '),
      newText: newItems.map(text).join(' · ')
    });
  });

  [
    ['parent', 'Parent document'],
    ['authorizationDocument', 'Authorization from authors'],
    ['editor', 'Editor'],
    ['library', 'Library']
  ].forEach(([field, label]) => {
    // null can mean an omitted relation in populateJSON; keep this diff modest.
    if (!proposed[field]?.id) return;
    if (String(current[field]?.id) === String(proposed[field].id)) return;
    const old = current[field];
    const next = proposed[field];
    changes.push({
      field,
      label,
      oldText: old ? String(old.title || old.name || old.id) : '',
      newText: String(next.title || next.name || next.id)
    });
  });

  ['newFiles', 'modifiedFiles', 'deletedFiles'].forEach(field => {
    (proposed[field] ?? []).forEach(file => {
      const old = (current.files ?? []).find(
        item => String(item.id) === String(file.id)
      );
      const fileName = file.fileName ?? old?.fileName;
      if (file.replacesFileId) {
        const source = current.files?.find(
          item => item.id === file.replacesFileId
        );
        changes.push({
          field: `replacement-${file.id}`,
          label: 'drawing.replace',
          oldText: source?.fileName ?? String(file.replacesFileId),
          newText: fileName
        });
      }
      if (file.positionStrategy) {
        changes.push({
          field: `positionStrategy-${file.id}`,
          label: 'Points',
          fileName,
          oldText: '',
          newText: file.positionStrategy
        });
      }
      changes.push({
        ...(old?.pointCount != null && { pointCount: old.pointCount }),
        field: `${field}-${file.id}`,
        label: 'Files',
        oldText:
          field === 'newFiles' ? '' : old?.fileName || file.fileName || '',
        newText: field === 'deletedFiles' ? '' : file.fileName || ''
      });
      if (
        canSetPanorama(fileName) &&
        typeof file.isPanorama === 'boolean' &&
        (field === 'newFiles' ||
          (field === 'modifiedFiles' &&
            (old?.isPanorama ?? false) !== file.isPanorama))
      ) {
        changes.push({
          field: `isPanorama-${file.id}`,
          label: 'panorama.display',
          fileName,
          oldText: field === 'newFiles' ? '' : String(old?.isPanorama ?? false),
          newText: String(file.isPanorama)
        });
      }
      if (
        field === 'modifiedFiles' &&
        Object.hasOwn(file, 'pdfPageOffset') &&
        (old?.pdfPageOffset ?? null) !== file.pdfPageOffset
      ) {
        changes.push({
          field: `pdfPageOffset-${file.id}`,
          label: 'pdfPagination.adjust',
          oldText: String(old?.pdfPageOffset ?? ''),
          newText: String(file.pdfPageOffset ?? '')
        });
      }
    });
  });
  return changes;
};
