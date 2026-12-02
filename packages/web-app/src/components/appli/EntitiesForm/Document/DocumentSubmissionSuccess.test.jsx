import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import DocumentSubmissionSuccess from './DocumentSubmissionSuccess';

const messages = {
  'Add another article': 'Add another article',
  'Add another document': 'Add another document',
  'documentForm.anotherArticlePrefill':
    'The next article will keep the issue, publisher and library and start with the issue’s publication date.',
  Finish: 'Finish',
  'It will be verified by one of ours moderators.':
    'It will be verified by a moderator.',
  'Your document has been successfully submitted, thank you!':
    'Your document has been successfully submitted, thank you!'
};

it('presents repeat actions as secondary and finishing as primary', () => {
  const onSubmitAnotherArticle = vi.fn();
  const onSubmitAnotherDocument = vi.fn();
  const onFinish = vi.fn();

  render(
    <IntlProvider locale="en" messages={messages}>
      <DocumentSubmissionSuccess
        isArticle
        isNewDocument
        onSubmitAnotherArticle={onSubmitAnotherArticle}
        onSubmitAnotherDocument={onSubmitAnotherDocument}
        onFinish={onFinish}
      />
    </IntlProvider>
  );

  expect(
    screen.getByText(
      'Your document has been successfully submitted, thank you! It will be verified by a moderator.'
    )
  ).toBeVisible();
  expect(
    screen.getByText(messages['documentForm.anotherArticlePrefill'])
  ).toBeVisible();

  const anotherArticle = screen.getByRole('button', {
    name: 'Add another article'
  });
  const anotherDocument = screen.getByRole('button', {
    name: 'Add another document'
  });
  const finish = screen.getByRole('button', { name: 'Finish' });

  expect(anotherArticle).toHaveClass('MuiButton-outlined');
  expect(anotherDocument).toHaveClass('MuiButton-outlined');
  expect(finish).toHaveClass('MuiButton-contained');

  fireEvent.click(anotherArticle);
  fireEvent.click(anotherDocument);
  fireEvent.click(finish);

  expect(onSubmitAnotherArticle).toHaveBeenCalledOnce();
  expect(onSubmitAnotherDocument).toHaveBeenCalledOnce();
  expect(onFinish).toHaveBeenCalledOnce();
});

it('hides article-only actions for a non-article document', () => {
  const onSubmitAnotherArticle = vi.fn();

  render(
    <IntlProvider locale="en" messages={messages}>
      <DocumentSubmissionSuccess
        isArticle={false}
        isNewDocument
        onSubmitAnotherArticle={onSubmitAnotherArticle}
        onSubmitAnotherDocument={vi.fn()}
        onFinish={vi.fn()}
      />
    </IntlProvider>
  );

  expect(
    screen.queryByRole('button', { name: 'Add another article' })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(messages['documentForm.anotherArticlePrefill'])
  ).not.toBeInTheDocument();
  expect(onSubmitAnotherArticle).not.toHaveBeenCalled();
});
