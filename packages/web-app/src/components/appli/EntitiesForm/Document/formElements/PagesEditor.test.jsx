import { render, screen, fireEvent } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import messages from '@/../public/lang/en.json';
import { DocumentFormContext } from '../Provider';
import PagesEditor from './PagesEditor';

const PAGES_LABEL = 'Pages (e.g. 10 or 10-12)';

const renderPages = pages => {
  const updateAttribute = vi.fn();
  render(
    <IntlProvider locale="en" messages={messages}>
      <DocumentFormContext.Provider
        value={{ document: { pages }, updateAttribute }}>
        <PagesEditor />
      </DocumentFormContext.Provider>
    </IntlProvider>
  );
  return updateAttribute;
};

describe('PagesEditor', () => {
  it.each([null, undefined])(
    'renders missing pages (%s) with the example in the field label',
    pages => {
      renderPages(pages);
      const input = screen.getByRole('textbox', { name: PAGES_LABEL });
      expect(input).toHaveValue('');
      expect(input).toHaveAttribute('maxLength', '20');
    }
  );

  it('keeps pasted page ranges and invalid text available for correction', () => {
    const updateAttribute = renderPages('10-12');
    const input = screen.getByRole('textbox', { name: PAGES_LABEL });
    fireEvent.change(input, { target: { value: '10 – 15, 20' } });
    expect(updateAttribute).toHaveBeenCalledWith('pages', '10 – 15, 20');
    fireEvent.change(input, { target: { value: 'text' } });
    expect(updateAttribute).toHaveBeenCalledWith('pages', 'text');
  });

  it.each(['0', '12-10', '10-', 'text', '1'.repeat(20)])(
    'flags invalid prefilled pages (%s)',
    pages => {
      renderPages(pages);
      expect(
        screen.getByRole('textbox', { name: PAGES_LABEL })
      ).toHaveAttribute('aria-invalid', 'true');
    }
  );

  it.each([
    `${'1'.repeat(9)}-${'2'.repeat(9)}`,
    `${'1'.repeat(9)}- ${'2'.repeat(9)}`
  ])('accepts a long valid range (%s)', pages => {
    renderPages(pages);
    expect(screen.getByRole('textbox', { name: PAGES_LABEL })).toHaveAttribute(
      'aria-invalid',
      'false'
    );
    expect(screen.getByText(`${pages.length} / 20`)).toBeInTheDocument();
  });

  it('flags oversized API pages', () => {
    renderPages('1'.repeat(21));
    expect(
      screen.getByText('Maximum 20 characters (21 entered).')
    ).toHaveAttribute('role', 'alert');
    expect(screen.getByRole('textbox', { name: PAGES_LABEL })).toHaveAttribute(
      'aria-invalid',
      'true'
    );
  });
});
