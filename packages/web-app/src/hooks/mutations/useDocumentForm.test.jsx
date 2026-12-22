import { act, renderHook } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import PropTypes from 'prop-types';

import { apiPostForm, apiPutForm, apiPut } from '@/api/client';
import { pointKeys } from '@/api/queryKeys';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import { createTestQueryClient } from '@/test/renderWithProviders';
import {
  IS_INTACT,
  IS_DELETED,
  IS_MODIFIED,
  IS_NEW,
  DOCUMENT_AUTHORIZE_TO_PUBLISH
} from '@/components/appli/EntitiesForm/Document/formElements/AddFileForm/FileHelpers';
import {
  useCreateDocument,
  useUpdateDocument,
  useUpdateDocumentWithNewEntities
} from './useDocumentForm';

vi.mock('@/api/client', () => ({
  apiPostForm: vi.fn(),
  apiPutForm: vi.fn(),
  apiPut: vi.fn()
}));

const renderMutation = hook => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.propTypes = { children: PropTypes.node.isRequired };
  return { ...renderHook(hook, { wrapper: Wrapper }), queryClient };
};

const newFile = (name, pdfPageOffset, type = 'application/pdf') => ({
  file: new File(['content'], name, { type }),
  fileName: name,
  state: IS_NEW,
  pdfPageOffset
});

describe('document PDF pagination uploads', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    apiPostForm.mockResolvedValue({ document: { id: 42 } });
    apiPutForm.mockResolvedValue({ id: 42 });
  });

  it('keeps the original file available for correction on a hidden position conflict', async () => {
    const file = {
      id: 3,
      fileName: 'old.svg',
      state: IS_DELETED,
      pointCount: 0
    };
    const code = 'POSITION_STRATEGY_REQUIRED';
    apiPutForm.mockRejectedValueOnce(
      Object.assign(new Error('Conflict'), {
        status: 400,
        body: { code, metadata: { fileId: 3 } }
      })
    );
    const { result, queryClient } = renderMutation(useUpdateDocument);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    await act(async () =>
      expect(
        result.current.mutateAsync({
          id: 42,
          type: DocumentTypes.TOPOGRAPHIC_DRAWING,
          files: [file]
        })
      ).rejects.toMatchObject({
        fileError: { file, code },
        errorMessages: [code]
      })
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.drawing(3) });
    expect(file).not.toHaveProperty('positionStrategy');
  });

  it('pairs a replacement with its source by multipart upload index', async () => {
    const { result } = renderMutation(useUpdateDocument);
    await act(async () =>
      result.current.mutateAsync({
        id: 42,
        type: DocumentTypes.TOPOGRAPHIC_DRAWING,
        files: [
          { id: 3, fileName: 'old.svg', state: IS_DELETED },
          {
            ...newFile('section.png', null, 'image/png'),
            replacesFileId: 12,
            positionStrategy: 'remove'
          },
          { id: 12, fileName: 'old-section.png', state: IS_DELETED },
          {
            ...newFile('plan.png', null, 'image/png'),
            replacesFileId: 3,
            positionStrategy: 'preserve'
          },
          {
            id: 10,
            fileName: 'discard.jpg',
            state: IS_DELETED,
            positionStrategy: 'remove'
          }
        ]
      })
    );
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('newFilesMetadata[0][replacesFileId]')).toBe('12');
    expect(body.getAll('files').map(f => f.name)).toEqual([
      'section.png',
      'plan.png'
    ]);
    expect(body.get('newFilesMetadata[1][replacesFileId]')).toBe('3');
    expect(body.get('newFilesMetadata[1][positionStrategy]')).toBe('preserve');
    expect(body.get('deletedFiles[2][positionStrategy]')).toBe('remove');
  });

  it('keeps the created document and exposes rejected attachments from a partial upload', async () => {
    apiPostForm.mockResolvedValue({
      document: { id: 42 },
      status: {
        errorCode: 'FileNotImported',
        content: [{ fileName: 'cover.jpg' }]
      }
    });
    const { result } = renderMutation(useCreateDocument);
    let response;
    await act(async () => {
      response = await result.current.mutateAsync({ type: DocumentTypes.BOOK });
    });
    expect(response).toEqual({
      document: { id: 42 },
      failedFiles: ['cover.jpg']
    });
  });

  it('keeps existing attachment removals when changing to a type without files', async () => {
    const { result, queryClient } = renderMutation(useUpdateDocument);
    const key = pointKeys.documents(7, { page: 1 });
    queryClient.setQueryData(key, { documents: [{ id: 42 }] });
    await act(async () =>
      result.current.mutateAsync({
        id: 42,
        type: DocumentTypes.EVENT,
        files: [
          { id: 5, fileName: 'guide.pdf', state: IS_DELETED },
          newFile('draft.pdf')
        ],
        selectOptionAuthorizationDocument: DOCUMENT_AUTHORIZE_TO_PUBLISH,
        authorizationDocument: { id: 99 },
        license: { id: 1 }
      })
    );
    expect(queryClient.getQueryState(key).isInvalidated).toBe(true);
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('deletedFiles[0][id]')).toBe('5');
    expect(body.has('option')).toBe(false);
    expect(body.has('license[id]')).toBe(false);
    expect(body.has('authorizationDocument[id]')).toBe(false);
    expect(body.has('files')).toBe(false);
  });

  it.each([DocumentTypes.COLLECTION, DocumentTypes.EVENT, DocumentTypes.BOOK])(
    'preserves stored metadata on a file-free %s edit',
    async type => {
      const { result } = renderMutation(useUpdateDocument);
      await act(async () =>
        result.current.mutateAsync({
          id: 42,
          type,
          storedLicense: { id: 2 },
          datePublication: '1997',
          library: { id: 8 },
          parent: { id: 10 }
        })
      );
      const body = apiPutForm.mock.calls[0][1];
      expect(body.get('license[id]')).toBe('2');
      expect(body.get('datePublication')).toBe('1997');
      expect(body.get('library[id]')).toBe('8');
      expect(body.has('parent[id]')).toBe(false);
      expect(body.has('option')).toBe(false);
    }
  );

  it.each([
    [18, DocumentTypes.ARTICLE, '10 – 12', '10-12'],
    [21, DocumentTypes.REPORT, ' 24 ', '24']
  ])(
    'sends normalized %s (%s) pages when resolving a duplicate',
    async (type, typeName, pages, normalizedPages) => {
      const { result } = renderMutation(useUpdateDocumentWithNewEntities);
      const metadata = {
        id: 42,
        type,
        datePublication: '1997',
        parent: 10,
        library: 3
      };
      await act(async () =>
        result.current.mutateAsync({
          document: { ...metadata, typeName, pages }
        })
      );
      expect(apiPut.mock.calls[0][1].document).toEqual({
        ...metadata,
        parent:
          typeName === DocumentTypes.ARTICLE ? metadata.parent : undefined,
        pages: normalizedPages
      });
    }
  );

  it('submits the number of pages of a report', async () => {
    const { result } = renderMutation(useCreateDocument);
    await act(async () =>
      result.current.mutateAsync({ type: DocumentTypes.REPORT, pages: '24' })
    );
    expect(apiPostForm.mock.calls[0][1].get('pages')).toBe('24');
  });

  it('requires the type name before resolving a document duplicate', async () => {
    const { result } = renderMutation(useUpdateDocumentWithNewEntities);
    await act(async () => {
      await expect(
        result.current.mutateAsync({
          document: { id: 42, type: 18, parent: 10 }
        })
      ).rejects.toThrow('Document type name is required');
    });
    expect(apiPut).not.toHaveBeenCalled();
  });

  it('keeps selected collection metadata and removes disallowed fields', async () => {
    const { result } = renderMutation(useUpdateDocumentWithNewEntities);
    const metadata = {
      id: 42,
      type: 1,
      datePublication: '1997',
      library: 3,
      license: 2
    };
    await act(async () =>
      result.current.mutateAsync({
        document: {
          ...metadata,
          typeName: DocumentTypes.COLLECTION,
          parent: 10,
          files: [{ id: 4 }]
        }
      })
    );
    expect(apiPut.mock.calls[0][1].document).toEqual(metadata);
  });

  it.each([
    [3, DocumentTypes.EVENT],
    [20, DocumentTypes.AUTHORIZATION_TO_PUBLISH]
  ])(
    'forwards selected advanced metadata for duplicate type %s (%s)',
    async (type, typeName) => {
      const { result } = renderMutation(useUpdateDocumentWithNewEntities);
      const metadata = {
        id: 42,
        type,
        identifier: 'catalog-12',
        identifierType: 2,
        editor: 5,
        subjects: ['Q12']
      };
      await act(async () =>
        result.current.mutateAsync({ document: { ...metadata, typeName } })
      );
      expect(apiPut.mock.calls[0][1].document).toEqual(metadata);
    }
  );

  it.each([
    ['creation', useCreateDocument, apiPostForm],
    ['update', useUpdateDocument, apiPutForm]
  ])(
    'sends collection rights without any file on %s',
    async (_label, hook, api) => {
      const { result } = renderMutation(hook);
      await act(async () =>
        result.current.mutateAsync({
          id: 42,
          type: DocumentTypes.COLLECTION,
          license: { id: 2, name: 'CC-BY' },
          authorizationDocument: { id: 99 },
          selectOptionAuthorizationDocument: DOCUMENT_AUTHORIZE_TO_PUBLISH,
          files: [newFile('excluded.pdf')]
        })
      );
      const formData = api.mock.calls[0][1];
      expect(formData.get('license[id]')).toBe('2');
      expect(formData.get('authorizationDocument[id]')).toBe('99');
      expect(formData.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
      expect(formData.has('selectOptionAuthorizationDocument')).toBe(false);
      expect(formData.has('files')).toBe(false);
      expect(
        [...formData.keys()].some(key => key.startsWith('newFilesMetadata'))
      ).toBe(false);
    }
  );

  it.each([
    ['creation', useCreateDocument, apiPostForm],
    ['update', useUpdateDocument, apiPutForm]
  ])(
    'distinguishes automatic, enabled and disabled panoramas on %s',
    async (_label, hook, api) => {
      const { result } = renderMutation(hook);
      await act(async () =>
        result.current.mutateAsync({
          id: 42,
          type: DocumentTypes.BOOK,
          files: [
            newFile('auto.jpg', undefined, 'image/jpeg'),
            { ...newFile('on.png', undefined, 'image/png'), isPanorama: true },
            newFile('zero.pdf', 0),
            {
              ...newFile('off.webp', undefined, 'image/webp'),
              isPanorama: false
            }
          ]
        })
      );
      const formData = api.mock.calls[0][1];
      expect(formData.has('newFilesMetadata[0][isPanorama]')).toBe(false);
      expect(formData.get('newFilesMetadata[1][isPanorama]')).toBe('true');
      expect(formData.get('newFilesMetadata[2][pdfPageOffset]')).toBe('0');
      expect(formData.has('newFilesMetadata[2][isPanorama]')).toBe(false);
      expect(formData.get('newFilesMetadata[3][isPanorama]')).toBe('false');
      expect(formData.getAll('files').map(file => file.name)).toEqual([
        'auto.jpg',
        'on.png',
        'zero.pdf',
        'off.webp'
      ]);
    }
  );

  it('preserves untouched flags and sends explicit existing-file changes, including false', async () => {
    const { result } = renderMutation(useUpdateDocument);
    await act(async () =>
      result.current.mutateAsync({
        id: 42,
        type: DocumentTypes.BOOK,
        files: [
          { id: 1, fileName: 'intact.jpg', state: IS_INTACT, isPanorama: true },
          { id: 2, fileName: 'off.jpg', state: IS_MODIFIED, isPanorama: false },
          { id: 3, fileName: 'on.jpg', state: IS_MODIFIED, isPanorama: true },
          { id: 4, fileName: 'renamed.jpg', state: IS_MODIFIED },
          { ...newFile('new.jpg', undefined, 'image/jpeg'), isPanorama: false }
        ]
      })
    );
    const formData = apiPutForm.mock.calls[0][1];
    expect(formData.get('modifiedFiles[0][id]')).toBe('2');
    expect(formData.get('modifiedFiles[0][isPanorama]')).toBe('false');
    expect(formData.get('modifiedFiles[1][isPanorama]')).toBe('true');
    expect(formData.has('modifiedFiles[2][isPanorama]')).toBe(false);
    expect(formData.has('modifiedFiles[3][id]')).toBe(false);
    expect(formData.get('newFilesMetadata[0][isPanorama]')).toBe('false');
  });

  it('omits unrelated false booleans from nested document and existing-file metadata', async () => {
    const { result } = renderMutation(useUpdateDocument);
    await act(async () =>
      result.current.mutateAsync({
        id: 42,
        type: DocumentTypes.BOOK,
        authors: [{ id: 1, isDeleted: false }],
        subjects: [{ id: 2, isValidated: false }],
        license: { id: 3, isDeleted: false },
        files: [
          {
            id: 4,
            fileName: 'modified.jpg',
            state: IS_MODIFIED,
            isPanorama: false,
            isDeleted: false,
            isValidated: false
          },
          {
            id: 5,
            fileName: 'deleted.jpg',
            state: IS_DELETED,
            isDeleted: false,
            isValidated: false
          }
        ]
      })
    );
    const formData = apiPutForm.mock.calls[0][1];
    expect(formData.get('authors[0][id]')).toBe('1');
    expect(formData.get('subjects[0][id]')).toBe('2');
    expect(formData.get('license[id]')).toBe('3');
    expect(formData.get('deletedFiles[0][id]')).toBe('5');
    expect(
      [...formData.entries()].filter(([, value]) => value === 'false')
    ).toEqual([['modifiedFiles[0][isPanorama]', 'false']]);
  });

  it.each([
    [
      'creation',
      useCreateDocument,
      apiPostForm,
      'newFilesMetadata[1][isPanorama]'
    ],
    ['update', useUpdateDocument, apiPutForm, 'modifiedFiles[0][isPanorama]']
  ])(
    'keeps structured %s errors attached to the submitted file',
    async (_label, hook, api, field) => {
      const allFiles = [
        { id: 1, fileName: 'unchanged.jpg', state: IS_INTACT },
        newFile('first.jpg', undefined, 'image/jpeg'),
        { ...newFile('bad.jpg', undefined, 'image/jpeg'), isPanorama: true },
        { id: 2, fileName: 'stored.jpg', state: IS_MODIFIED, isPanorama: true }
      ];
      const files =
        hook === useCreateDocument
          ? allFiles.filter(file => file.state === IS_NEW)
          : allFiles;
      api.mockRejectedValueOnce(
        Object.assign(new Error('invalid'), {
          status: 400,
          body: { code: 'E_INCOMPATIBLE_PANORAMA', metadata: { field } }
        })
      );
      const { result } = renderMutation(hook);
      let error;
      await act(async () => {
        try {
          await result.current.mutateAsync({
            id: 42,
            type: DocumentTypes.IMAGE,
            files
          });
        } catch (caught) {
          error = caught;
        }
      });
      expect(error.fileError.file).toBe(
        field.startsWith('modifiedFiles') ? allFiles[3] : allFiles[2]
      );
      expect(error.errorMessages).toEqual(['E_INCOMPATIBLE_PANORAMA']);
      expect(error.body.metadata.field).toBe(field);
    }
  );

  it.each([
    ['creation', useCreateDocument, apiPostForm],
    ['update', useUpdateDocument, apiPutForm]
  ])(
    'preserves zero offsets and file order on %s',
    async (_label, hook, api) => {
      const { result } = renderMutation(hook);
      await act(async () =>
        result.current.mutateAsync({
          id: 42,
          type: DocumentTypes.BOOK,
          files: [
            newFile('unmapped.pdf', null),
            newFile('zero.pdf', 0),
            newFile('shifted.pdf', -126)
          ]
        })
      );

      const formData = api.mock.calls[0][1];
      expect(formData.getAll('files').map(file => file.name)).toEqual([
        'unmapped.pdf',
        'zero.pdf',
        'shifted.pdf'
      ]);
      expect(formData.get('newFilesMetadata[0][pdfPageOffset]')).toBe('');
      expect(formData.get('newFilesMetadata[1][pdfPageOffset]')).toBe('0');
      expect(formData.get('newFilesMetadata[2][pdfPageOffset]')).toBe('-126');
      expect(
        [0, 1, 2].map(index =>
          formData.get(`newFilesMetadata[${index}][fileName]`)
        )
      ).toEqual(['unmapped.pdf', 'zero.pdf', 'shifted.pdf']);
      const keys = [...formData.keys()];
      const firstFile = keys.indexOf('files');
      expect(keys.slice(firstFile)).toEqual(['files', 'files', 'files']);
    }
  );

  it('keeps mixed uploads aligned after an intact file and sends every text field first', async () => {
    const { result } = renderMutation(useUpdateDocument);
    await act(async () =>
      result.current.mutateAsync({
        id: 42,
        type: DocumentTypes.BOOK,
        files: [
          { id: 1, fileName: 'intact.pdf', state: IS_INTACT },
          newFile('map.jpg', undefined, 'image/jpeg'),
          newFile('lpu339_anonyme.pdf', 3),
          {
            id: 2,
            fileName: 'modified.pdf',
            state: IS_MODIFIED,
            pdfPageOffset: 0
          }
        ]
      })
    );

    const formData = apiPutForm.mock.calls[0][1];
    expect(formData.getAll('files').map(file => file.name)).toEqual([
      'map.jpg',
      'lpu339_anonyme.pdf'
    ]);
    expect(formData.get('newFilesMetadata[0][fileName]')).toBe('map.jpg');
    expect(formData.get('newFilesMetadata[0][pdfPageOffset]')).toBe('');
    expect(formData.get('newFilesMetadata[1][fileName]')).toBe(
      'lpu339_anonyme.pdf'
    );
    expect(formData.get('newFilesMetadata[1][pdfPageOffset]')).toBe('3');
    expect(formData.has('newFilesMetadata[2][fileName]')).toBe(false);
    expect(formData.get('modifiedFiles[0][id]')).toBe('2');
    const keys = [...formData.keys()];
    expect(keys.slice(keys.indexOf('files'))).toEqual(['files', 'files']);
  });

  it('indexes only uploaded files and explicitly clears existing offsets', async () => {
    const { result } = renderMutation(useUpdateDocument);
    await act(async () =>
      result.current.mutateAsync({
        id: 42,
        type: DocumentTypes.BOOK,
        identifierPdfPageOffset: null,
        files: [
          { id: 1, fileName: 'intact.pdf', state: IS_INTACT },
          {
            id: 2,
            fileName: 'cleared.pdf',
            state: IS_MODIFIED,
            pdfPageOffset: null
          },
          newFile('zero.pdf', 0)
        ]
      })
    );

    const formData = apiPutForm.mock.calls[0][1];
    expect(formData.getAll('files').map(file => file.name)).toEqual([
      'zero.pdf'
    ]);
    expect(formData.get('newFilesMetadata[0][pdfPageOffset]')).toBe('0');
    expect(formData.has('newFilesMetadata[1][pdfPageOffset]')).toBe(false);
    expect(formData.get('modifiedFiles[0][id]')).toBe('2');
    expect(formData.get('modifiedFiles[0][pdfPageOffset]')).toBe('');
    expect(formData.get('identifierPdfPageOffset')).toBe('');
  });
});
