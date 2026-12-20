import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';

import messages from '@/../public/lang/en.json';
import EntityTable from './EntityTable';
import entitiesConfig from './entitiesConfig';

const renderTable = (modifier, { onPageChange, nbTotalRows = 1 } = {}) =>
  render(
    <MemoryRouter>
      <IntlProvider locale="en" messages={messages}>
        <EntityTable
          entityType="documents"
          entityColumnsModifier={modifier}
          isLoading={false}
          pageRows={[{ id: 1, title: 'Document' }]}
          nbTotalRows={nbTotalRows}
          onPageChange={onPageChange}
        />
      </IntlProvider>
    </MemoryRouter>
  );

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it.each([true, false])(
  'respects the ID column visibility in table and card views: %s',
  visible => {
    localStorage.setItem(
      'entityTable_documents_columns',
      JSON.stringify(visible ? ['title', 'id'] : ['title'])
    );
    renderTable();
    expect(screen.queryAllByText('#1')).toHaveLength(visible ? 1 : 0);
    fireEvent.click(screen.getByRole('button', { name: 'Card view' }));
    expect(screen.queryAllByText('#1')).toHaveLength(visible ? 1 : 0);
    expect(screen.queryAllByText('Id')).toHaveLength(visible ? 1 : 0);
  }
);

it('synchronizes the stored page size without resetting subsequent pagination', () => {
  localStorage.setItem('entityTable_rowsPerPage', '100');
  const onPageChange = vi.fn();
  renderTable(undefined, { onPageChange, nbTotalRows: 500 });
  expect(onPageChange).toHaveBeenCalledWith(0, 100);
  onPageChange.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(onPageChange).toHaveBeenCalledExactlyOnceWith(1, 100);
});

it('does not replace URL-controlled pagination with the stored page size', () => {
  localStorage.setItem('entityTable_rowsPerPage', '100');
  const onPageChange = vi.fn();
  render(
    <MemoryRouter>
      <IntlProvider locale="en" messages={messages}>
        <EntityTable
          entityType="documents"
          pageRows={[{ id: 1, title: 'Document' }]}
          nbTotalRows={500}
          searchParams={{ page: 3, size: 20 }}
          isLoading={false}
          onPageChange={onPageChange}
        />
      </IntlProvider>
    </MemoryRouter>
  );
  expect(onPageChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(onPageChange).toHaveBeenCalledExactlyOnceWith(3, 20);
});

it('keeps the requested page and sort when switching between table and cards', () => {
  const onPageChange = vi.fn();
  const onSortChange = vi.fn();
  render(
    <MemoryRouter>
      <IntlProvider locale="en" messages={messages}>
        <EntityTable
          entityType="documents"
          pageRows={[{ id: 42, title: 'A long document title' }]}
          nbTotalRows={200}
          searchParams={{ page: 3, size: 20, sort: 'title:desc' }}
          isLoading={false}
          onPageChange={onPageChange}
          onSortChange={onSortChange}
        />
      </IntlProvider>
    </MemoryRouter>
  );
  expect(screen.getByRole('textbox', { name: 'Go to page' })).toHaveValue('3');
  expect(
    screen.getByRole('link', { name: 'A long document title' })
  ).toHaveAttribute('data-result-link');
  fireEvent.click(screen.getByRole('button', { name: 'Card view' }));
  fireEvent.click(screen.getByRole('button', { name: 'Title: Descending' }));
  expect(
    screen.queryByRole('menuitem', { name: 'Ascending' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Title' }));
  expect(onSortChange).toHaveBeenCalledWith('title:asc');
  expect(
    screen.queryByRole('button', { name: 'Next page' })
  ).not.toBeInTheDocument();
  expect(screen.getByText('200 results')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Load more/ }));
  expect(onPageChange).toHaveBeenCalledWith(3, 20);
  fireEvent.click(screen.getByRole('button', { name: 'Table view' }));
  expect(screen.getByRole('textbox', { name: 'Go to page' })).toHaveValue('3');
});

it('keeps the title visible even if a stored preference hides it', () => {
  localStorage.setItem('entityTable_documents_columns', '["hasFiles"]');
  renderTable();
  expect(screen.getByRole('columnheader', { name: 'Title' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Change columns' }));
  expect(screen.getByRole('checkbox', { name: 'Title' })).toBeDisabled();
});

it('keeps loaded cards across views while the table shows only its current page', () => {
  const onPageChange = vi.fn();
  const first = { id: 1, title: 'First loaded document' };
  const second = { id: 2, title: 'Next loaded document' };
  const resultView = viewMode => (
    <MemoryRouter>
      <IntlProvider locale="en" messages={messages}>
        <EntityTable
          entityType="documents"
          pageRows={[second]}
          loadedCardRows={[first, second]}
          nbTotalRows={100}
          searchParams={{ page: 2, size: 20 }}
          viewMode={viewMode}
          isLoading={false}
          onPageChange={onPageChange}
        />
      </IntlProvider>
    </MemoryRouter>
  );
  const { rerender } = render(resultView('cards'));
  expect(screen.getByRole('link', { name: first.title })).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Load more (2 / 100)' })
  ).toBeVisible();
  rerender(resultView('table'));
  expect(
    screen.queryByRole('link', { name: first.title })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: second.title })).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Go to page' })).toHaveValue('2');
  rerender(resultView('cards'));
  expect(screen.getByRole('link', { name: first.title })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Load more/ }));
  expect(onPageChange).toHaveBeenCalledWith(2, 20);
});

it.each(['getItem', 'storage access', 'full storage'])(
  'uses default columns and keeps controls working when %s is blocked',
  blocked => {
    const fail = () => {
      throw new DOMException('Storage is blocked', 'SecurityError');
    };
    if (blocked === 'getItem') {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);
    } else if (blocked === 'storage access') {
      vi.spyOn(window, 'localStorage', 'get').mockImplementation(fail);
    } else {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Storage is full', 'QuotaExceededError');
      });
    }

    const onPageChange = vi.fn();
    renderTable(undefined, { onPageChange, nbTotalRows: 1000 });
    expect(screen.getByRole('columnheader', { name: 'Title' })).toBeVisible();
    expect(
      screen.getByRole('columnheader', { name: 'File available' })
    ).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenLastCalledWith(1, 20);
    const pageSize = screen.getByRole('combobox', {
      name: 'Results per page:'
    });
    fireEvent.mouseDown(pageSize);
    fireEvent.click(screen.getByRole('option', { name: '100' }));
    expect(pageSize).toHaveTextContent('100');
    expect(screen.getByRole('textbox', { name: 'Go to page' })).toHaveValue(
      '1'
    );
    expect(onPageChange).toHaveBeenLastCalledWith(0, 100);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenLastCalledWith(1, 100);

    fireEvent.click(screen.getByRole('button', { name: 'Change columns' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move Id down' }));
    expect(
      screen.getByRole('button', { name: 'Move Creator up' })
    ).toBeDisabled();
    const fileVisibility = screen.getByRole('checkbox', {
      name: 'File available'
    });
    fireEvent.click(fileVisibility);
    expect(fileVisibility).not.toBeChecked();
  }
);

it('uses returned columns in both views without changing the shared config', () => {
  const originalColumns = entitiesConfig.documents.columns.map(column => ({
    ...column
  }));
  const modifier = columns =>
    columns.map(column =>
      column.field === 'dateInscription'
        ? { ...column, visible: true, render: () => 'Modified date' }
        : column
    );

  const { unmount } = renderTable(modifier);
  expect(screen.getByRole('columnheader', { name: 'Added at' })).toBeVisible();
  expect(screen.getByText('Modified date')).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Card view' }));
  expect(screen.getByText('Modified date')).toBeVisible();
  expect(entitiesConfig.documents.columns).toEqual(originalColumns);

  unmount();
  renderTable();
  expect(
    screen.queryByRole('columnheader', { name: 'Added at' })
  ).not.toBeInTheDocument();
  expect(screen.queryByText('Modified date')).not.toBeInTheDocument();
});

it('persists column order independently of visibility and restores it on remount', () => {
  localStorage.setItem('entityTable_documents_columns', '["title","hasFiles"]');
  localStorage.setItem(
    'entityTable_documents_columnOrder',
    '["title","hasFiles"]'
  );
  const { unmount } = renderTable();
  fireEvent.click(screen.getByRole('button', { name: 'Change columns' }));
  fireEvent.click(screen.getByRole('button', { name: 'Move Title down' }));
  expect(
    screen.getByRole('button', { name: 'Move File available up' })
  ).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'File available' }));
  expect(
    JSON.parse(localStorage.getItem('entityTable_documents_columns'))
  ).toEqual(['title']);
  expect(
    JSON.parse(localStorage.getItem('entityTable_documents_columnOrder')).slice(
      0,
      2
    )
  ).toEqual(['hasFiles', 'title']);
  fireEvent.click(screen.getByRole('checkbox', { name: 'File available' }));
  fireEvent.keyDown(document.activeElement, { key: 'Escape' });
  unmount();
  renderTable();
  const header = screen.getAllByRole('row')[0];
  expect(
    within(header)
      .getAllByRole('columnheader')
      .map(cell => cell.textContent)
  ).toEqual(['File available', 'Title']);
});

it('moves a column with keyboard activation and retains focus on that control', async () => {
  const user = userEvent.setup();
  localStorage.setItem(
    'entityTable_documents_columnOrder',
    '["title","hasFiles"]'
  );
  renderTable();
  await user.click(screen.getByRole('button', { name: 'Change columns' }));
  const moveDown = screen.getByRole('button', { name: 'Move Title down' });
  moveDown.focus();
  await user.keyboard('{Enter}');
  expect(
    JSON.parse(localStorage.getItem('entityTable_documents_columnOrder')).slice(
      0,
      2
    )
  ).toEqual(['hasFiles', 'title']);
  expect(moveDown).toHaveFocus();
});

it.each([
  ['File available', 'up', 'down', '{Enter}'],
  ['Title', 'down', 'up', ' ']
])(
  'focuses the reverse action after moving %s to the %s boundary',
  async (label, direction, reverseDirection, key) => {
    const user = userEvent.setup();
    renderTable(columns =>
      columns.filter(column => ['title', 'hasFiles'].includes(column.field))
    );
    await user.click(screen.getByRole('button', { name: 'Change columns' }));
    const move = screen.getByRole('button', {
      name: `Move ${label} ${direction}`
    });
    const reverse = screen.getByRole('button', {
      name: `Move ${label} ${reverseDirection}`
    });
    expect(reverse).toBeDisabled();
    move.focus();
    await user.keyboard(key);
    expect(move).toBeDisabled();
    expect(reverse).toHaveFocus();
    expect(
      JSON.parse(localStorage.getItem('entityTable_documents_columnOrder'))
    ).toEqual(['hasFiles', 'title']);

    await user.keyboard(key);
    expect(reverse).toBeDisabled();
    expect(move).toHaveFocus();
    expect(
      JSON.parse(localStorage.getItem('entityTable_documents_columnOrder'))
    ).toEqual(['title', 'hasFiles']);
  }
);
