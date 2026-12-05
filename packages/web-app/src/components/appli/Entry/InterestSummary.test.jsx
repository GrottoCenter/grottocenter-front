import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import messages from '../../../../public/lang/en.json';
import frMessages from '../../../../public/lang/fr.json';
import InterestSummary from './InterestSummary';

const renderSummary = (comments, onComment, locale = 'en') =>
  render(
    <MemoryRouter>
      <IntlProvider
        locale={locale}
        messages={locale === 'fr' ? frMessages : messages}>
        <InterestSummary
          entranceId={42}
          comments={comments}
          onComment={onComment}
        />
      </IntlProvider>
    </MemoryRouter>
  );

describe('InterestSummary', () => {
  it('matches the API average, including ratings on deleted comments', () => {
    renderSummary([
      { aestheticism: 7, isDeleted: false },
      { aestheticism: 8, isDeleted: false },
      { aestheticism: null, isDeleted: false },
      { aestheticism: 10, isDeleted: true }
    ]);

    expect(
      screen.getByRole('group', { name: 'Interest of the visit' })
    ).toBeInTheDocument();
    expect(screen.getByText('4.2/5')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '3 ratings' })).toHaveAttribute(
      'href',
      '/ui/entrances/42?tab=comments'
    );
  });

  it('offers to open the comment form for an unrated entrance', () => {
    const onComment = vi.fn();
    renderSummary([{ aestheticism: 0, isDeleted: false }], onComment, 'fr');

    expect(screen.getByText('Non évalué')).toBeInTheDocument();
    const commentButton = screen.getByRole('button', {
      name: 'Commenter et évaluer'
    });
    expect(
      commentButton.querySelector('[data-testid="AddCircleIcon"]')
    ).toBeInTheDocument();
    fireEvent.click(commentButton);
    expect(onComment).toHaveBeenCalledOnce();
  });

  it('shows a compact rating in French', () => {
    renderSummary([{ aestheticism: 6, isDeleted: false }], undefined, 'fr');

    expect(screen.getByText('3/5')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '1 évaluation' })).toBeVisible();
  });

  it('shows the range of reported times, including deleted comments', () => {
    renderSummary(
      [
        {
          aestheticism: 6,
          eTTrail: '0:30:00',
          eTUnderground: '2:00:00'
        },
        {
          aestheticism: null,
          eTTrail: '0:15:00',
          eTUnderground: '1:30:00'
        },
        {
          isDeleted: true,
          eTTrail: '0:05:00',
          eTUnderground: '5:00:00'
        }
      ],
      undefined,
      'fr'
    );

    expect(screen.getByText("Temps d'accès")).toBeVisible();
    expect(screen.getByRole('presentation')).toHaveAttribute('alt', '');
    expect(
      screen.queryByRole('img', { name: "Temps d'accès" })
    ).not.toBeInTheDocument();
    expect(screen.getByText('5 min – 30 min').textContent).toBe(
      '5\u00a0min\u00a0– 30\u00a0min'
    );
    expect(screen.getByText('TPST')).toBeVisible();
    expect(screen.getByText('1 h 30 min – 5 h').textContent).toBe(
      '1\u00a0h\u00a030\u00a0min\u00a0– 5\u00a0h'
    );
    expect(screen.getByRole('link', { name: '1 évaluation' })).toBeVisible();
  });

  it('shows a single time without a range and hides absent times', () => {
    renderSummary([
      { eTTrail: '0:00:00', eTUnderground: '1:05:00' },
      { eTTrail: null, eTUnderground: 'invalid' }
    ]);

    expect(screen.getByText('1 hr 05 min').textContent).toBe(
      '1\u00a0hr\u00a005\u00a0min'
    );
    expect(screen.queryByText('Time to go')).not.toBeInTheDocument();
    expect(screen.getByText('Underground')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Underground time' })).toBeVisible();
    expect(screen.getByText('Not rated')).toBeVisible();
  });

  it('labels the summary icon with the full French underground time', () => {
    renderSummary([{ eTUnderground: '1:00:00' }], undefined, 'fr');

    expect(screen.getByText('TPST')).toBeVisible();
    expect(
      screen.getByRole('img', { name: 'Temps passé sous terre' })
    ).toBeVisible();
    expect(
      screen.queryByRole('img', { name: 'Underground time' })
    ).not.toBeInTheDocument();
  });

  it('keeps the range dash with the lower bound', () => {
    renderSummary(
      [{ eTTrail: '5:00:00' }, { eTTrail: '10:00:00' }],
      undefined,
      'fr'
    );

    expect(screen.getByText('5 h – 10 h').textContent).toBe(
      '5\u00a0h\u00a0– 10\u00a0h'
    );
  });
});
