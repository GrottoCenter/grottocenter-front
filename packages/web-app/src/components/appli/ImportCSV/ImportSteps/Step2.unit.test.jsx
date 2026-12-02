import { useMemo, useState } from 'react';
import {
  act,
  render,
  screen,
  fireEvent,
  within,
  waitFor
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { ThemeProvider } from '@mui/material/styles';
import { vi } from 'vitest';

import grottoTheme from '../../../../conf/grottoTheme';
import Step2 from './Step2';
import { ImportPageContentContext } from '../Provider';
import { ENTRANCE } from '../constants';

// Only the keys Step2 (and its FileSelectorInput child) actually render. A
// typo'd formatMessage id will fall through to its defaultMessage — surfacing
// the bug — instead of silently resolving against the whole en.json.
const messages = {
  'Only CSV files are accepted.': 'Only CSV files are accepted.',
  'This file was rejected.': 'This file was rejected.',
  Row: 'Row',
  'csvImport.missingColumn':
    'The following column is missing a value: {column}.',
  'csvImport.incorrectTypeColumn':
    "The 'type' column is incorrect, expecting {rowType}.",
  'Drop a file here or click to select': 'Drop a file here or click to select',
  'Drag and drop a file here': 'Drag and drop a file here',
  'Choose a file': 'Choose a file',
  'Upload a file': 'Upload a file',
  'fileSelector.open': 'Open',
  Remove: 'Remove',
  or: 'or'
};

const makeCtx = overrides => ({
  updateFileSelection: vi.fn(),
  selectedType: ENTRANCE,
  ...overrides
});

const TestImport = ({ ctx }) => {
  const [fileSelection, setFileSelection] = useState(ctx.fileSelection);
  const contextValue = useMemo(
    () => ({
      ...ctx,
      fileSelection,
      updateFileSelection: selection => {
        ctx.updateFileSelection(selection);
        setFileSelection(selection);
      }
    }),
    [ctx, fileSelection]
  );
  return (
    <ImportPageContentContext.Provider value={contextValue}>
      <Step2 />
    </ImportPageContentContext.Provider>
  );
};

const renderStep = ctx =>
  render(
    <IntlProvider locale="en" messages={messages}>
      <ThemeProvider theme={grottoTheme}>
        <TestImport ctx={ctx} />
      </ThemeProvider>
    </IntlProvider>
  );

const makeCsvFile = (name, content) => {
  const file = new File([content], name, { type: 'text/csv' });
  Object.defineProperty(file, 'size', { value: content.length });
  return file;
};

const createDataTransfer = files => ({
  dataTransfer: {
    files,
    items: files.map(file => ({
      kind: 'file',
      type: file.type,
      getAsFile: () => file
    })),
    types: ['Files']
  }
});

// A valid entrance CSV — every column checkData enforces for ENTRANCE is
// present and the karstlink type matches so no row errors are produced.
const VALID_CSV =
  'id,rdf:type,dct:rights/cc:attributionName,dct:rights/karstlink:licenseType,gn:countryCode,w3geo:latitude,w3geo:longitude\n' +
  'test-1,karstlink:UndergroundCavity,someone,CC-BY-SA,FR,44.0,3.0\n';

describe('Step2 (CSV import)', () => {
  test('parses a valid CSV and stores the rows on the context', async () => {
    const ctx = makeCtx();
    renderStep(ctx);
    const dropzone = screen.getByRole('button', {
      name: /Drop a file here or click to select/i
    });
    const file = makeCsvFile('good.csv', VALID_CSV);
    fireEvent.drop(dropzone, createDataTransfer([file]));

    expect(await screen.findByText('good.csv')).toBeInTheDocument();
    expect(ctx.updateFileSelection).toHaveBeenLastCalledWith({
      file,
      rows: [expect.objectContaining({ id: 'test-1' })],
      sourceLines: [2],
      rowErrors: []
    });
  });

  test('rejects a non-CSV file with a translated message', async () => {
    const ctx = makeCtx();
    renderStep(ctx);
    const dropzone = screen.getByRole('button', {
      name: /Drop a file here or click to select/i
    });
    const notCsv = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    Object.defineProperty(notCsv, 'size', { value: 100 });
    fireEvent.drop(dropzone, createDataTransfer([notCsv]));

    await waitFor(() => {
      expect(
        screen.getByText('Only CSV files are accepted.')
      ).toBeInTheDocument();
    });
    expect(ctx.updateFileSelection).toHaveBeenLastCalledWith(null);
  });

  test('records the source lines through empty lines and quoted line breaks', async () => {
    const ctx = makeCtx();
    renderStep(ctx);
    const [header, row] = VALID_CSV.trim().split('\n');
    const csv = [
      `${header},description`,
      '',
      `${row},"First line`,
      'Second line"',
      '',
      `${row.replace('test-1', 'test-2')},Other`
    ].join('\r\n');
    fireEvent.drop(
      screen.getByRole('button', {
        name: /Drop a file here or click to select/i
      }),
      createDataTransfer([makeCsvFile('multiline.csv', csv)])
    );
    await waitFor(() =>
      expect(ctx.updateFileSelection).toHaveBeenLastCalledWith(
        expect.objectContaining({ sourceLines: [3, 6] })
      )
    );
  });

  test.each([',', ';'])(
    'uses the header to identify the %s delimiter when a row has an extra field',
    async delimiter => {
      const ctx = makeCtx();
      renderStep(ctx);
      const [header, row] = VALID_CSV.trim().split('\n');
      const csv = [
        `${header.replaceAll(',', delimiter)}${delimiter}notes | format`,
        `${row.replaceAll(',', delimiter)}${delimiter}A|B`,
        `${row.replace('test-1', 'test-2').replaceAll(',', delimiter)}${delimiter}A|B${delimiter}`
      ].join('\n');
      const file = makeCsvFile('extra-column.csv', csv);
      fireEvent.drop(
        screen.getByRole('button', {
          name: /Drop a file here or click to select/i
        }),
        createDataTransfer([file])
      );

      const errorMessage =
        'Import error Too many fields: expected 8 fields but parsed 9';
      expect(
        await screen.findByText(`Row 3 : ${errorMessage}`)
      ).toBeInTheDocument();
      expect(ctx.updateFileSelection).toHaveBeenLastCalledWith({
        file,
        rows: [],
        sourceLines: [],
        rowErrors: [{ errorMessage, row: 3 }]
      });
    }
  );

  test('clears previous row errors when a replacement file is rejected', async () => {
    const ctx = makeCtx();
    renderStep(ctx);
    const dropzone = screen.getByRole('button', {
      name: /Drop a file here or click to select/i
    });
    const badCsv = makeCsvFile('bad.csv', 'id\nfoo\n');
    fireEvent.drop(dropzone, createDataTransfer([badCsv]));

    await waitFor(() => {
      expect(screen.getAllByText(/^Row /).length).toBeGreaterThan(0);
    });

    const notCsv = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    fireEvent.drop(dropzone, createDataTransfer([notCsv]));

    await waitFor(() => {
      expect(screen.queryByText(/^Row /)).not.toBeInTheDocument();
    });
    expect(
      screen.getByText('Only CSV files are accepted.')
    ).toBeInTheDocument();
  });

  test('ignores an obsolete file read when a newer file finishes first', async () => {
    const ctx = makeCtx();
    renderStep(ctx);
    const dropzone = screen.getByRole('button', {
      name: /Drop a file here or click to select/i
    });
    let resolveFirstRead;
    const first = makeCsvFile('first.csv', VALID_CSV);
    first.text = vi.fn(
      () =>
        new Promise(resolve => {
          resolveFirstRead = resolve;
        })
    );
    const second = makeCsvFile(
      'second.csv',
      VALID_CSV.replace('test-1', 'test-2')
    );

    fireEvent.drop(dropzone, createDataTransfer([first]));
    // Dropzone cancels an earlier drop that has not reached onDrop yet.
    // Start the first read before replacing it to exercise the form's guard.
    await waitFor(() => expect(first.text).toHaveBeenCalledOnce());
    fireEvent.drop(dropzone, createDataTransfer([second]));

    await waitFor(() => {
      expect(screen.getByText('second.csv')).toBeInTheDocument();
    });
    await act(async () => {
      resolveFirstRead(VALID_CSV);
      await Promise.resolve();
    });
    expect(screen.queryByText('first.csv')).not.toBeInTheDocument();
    const importedRows = ctx.updateFileSelection.mock.calls.flatMap(
      ([selection]) => selection?.rows.map(row => row.id) ?? []
    );
    expect(importedRows).toEqual(['test-2']);
  });

  test('shows row errors and does not mark the step as imported when the CSV has missing columns', async () => {
    const ctx = makeCtx();
    renderStep(ctx);
    const dropzone = screen.getByRole('button', {
      name: /Drop a file here or click to select/i
    });
    // Invalid rows must leave no rows available for import.
    const badCsv = makeCsvFile('bad.csv', 'id\nfoo\n');
    fireEvent.drop(dropzone, createDataTransfer([badCsv]));

    await waitFor(() => {
      expect(screen.getByText('bad.csv')).toBeInTheDocument();
    });
    expect(ctx.updateFileSelection).toHaveBeenLastCalledWith(
      expect.objectContaining({ rows: [], sourceLines: [] })
    );
  });

  test('removing the file clears the imported state', async () => {
    const ctx = makeCtx();
    renderStep(ctx);
    const dropzone = screen.getByRole('button', {
      name: /Drop a file here or click to select/i
    });
    const file = makeCsvFile('good.csv', VALID_CSV);
    fireEvent.drop(dropzone, createDataTransfer([file]));

    await waitFor(() =>
      expect(screen.getByText('good.csv')).toBeInTheDocument()
    );

    const row = screen.getByTestId('selected-file-good.csv');
    const removeButton = within(row).getByRole('button', {
      name: 'Remove good.csv'
    });
    await userEvent.click(removeButton);

    expect(ctx.updateFileSelection).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText('good.csv')).not.toBeInTheDocument();
  });

  test('returning to the step restores the file without resetting the session', () => {
    const ctx = makeCtx({
      fileSelection: { file: makeCsvFile('good.csv', VALID_CSV) }
    });
    renderStep(ctx);
    expect(screen.getByText('good.csv')).toBeInTheDocument();
    expect(ctx.updateFileSelection).not.toHaveBeenCalled();
  });
});
