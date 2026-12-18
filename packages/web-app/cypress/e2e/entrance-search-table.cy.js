const columns = [
  'id',
  'name',
  'iso3166',
  'cave.name',
  'cave.depth',
  'cave.length',
  'commentsRating.aestheticism',
  'dataQuality'
];

describe('Entrance search table', () => {
  beforeEach(() => {
    cy.viewport(1446, 850);
    cy.mockApiCatchAll();
    cy.intercept('POST', '**/api/v1/advanced-search', {
      results: [
        {
          id: 172851,
          name: 'Méline (Aven)',
          iso3166: 'FR-34',
          cave: {
            name: 'Réseau des grottes et des résurgences du versant nord de la vallée',
            depth: 10,
            nbEntrances: 2,
            length: 12
          },
          dataQuality: 0
        },
        {
          id: 172852,
          name: 'Grotte isolée',
          cave: { name: 'Grotte isolée', nbEntrances: 1 }
        }
      ],
      totalResults: 156554
    }).as('search');

    cy.visit('/entrances?gcView=table', {
      onBeforeLoad: win => {
        win.localStorage.setItem('selectedLanguage', 'fr');
        win.localStorage.setItem(
          'entityTable_entrances_columns',
          JSON.stringify(columns)
        );
      }
    });
    cy.wait('@search', { requestTimeout: 30000 });
    cy.get('[data-result-id="172851"]').should('be.visible');
  });

  it('shows a network name only for caves with multiple entrances', () => {
    const networkColumn = columns.indexOf('cave.name');
    cy.get('[data-result-id="172851"] td')
      .eq(networkColumn)
      .should('contain.text', 'Réseau des grottes');
    cy.get('[data-result-id="172852"] td')
      .eq(networkColumn)
      .should('have.text', '-');
  });

  it('keeps French headings readable and aligned with their columns', () => {
    cy.get('[data-results-scroll] thead').should(([head]) => {
      expect(head.getBoundingClientRect().height).to.equal(0);
    });

    const headerCells = '[data-results-header] th';
    const checkLabels = $headings => {
      const headings = [...$headings];
      expect(headings.map(cell => cell.textContent.trim())).to.deep.equal([
        'Id',
        'Nom',
        'Code ISO',
        'Réseau',
        'Profondeur',
        'Longueur',
        'Intérêt de la visite',
        'Qualité des données'
      ]);
      headings.forEach(heading => {
        const sortButton = heading.querySelector('[data-testid^="sort-"]');
        const range = heading.ownerDocument.createRange();
        range.selectNodeContents(sortButton.firstChild);
        const label = range.getBoundingClientRect();
        const cell = heading.getBoundingClientRect();
        expect(
          range.getClientRects().length,
          heading.textContent
        ).to.be.at.most(2);
        expect(label.right, heading.textContent).to.be.at.most(cell.right + 1);
        expect(sortButton.getBoundingClientRect().right).to.be.at.most(
          cell.right + 1
        );
      });
    };
    cy.get(headerCells).should(checkLabels);

    const sortName = '[data-results-header] [data-testid="sort-name"]';
    cy.get(sortName).click();
    cy.wait('@search');
    cy.get(sortName).should(([sortButton]) => {
      const heading = sortButton.closest('th');
      const icon = sortButton.querySelector('svg');
      const win = heading.ownerDocument.defaultView;
      expect(heading.getAttribute('aria-sort')).to.equal('ascending');
      expect(win.getComputedStyle(icon).color).to.equal(
        win.getComputedStyle(heading).color
      );
    });

    cy.viewport(760, 850);
    cy.get('[data-results-scroll]').should(
      'have.css',
      'scrollbar-width',
      'none'
    );
    cy.get('[data-results-scrollbar]')
      .should('be.visible')
      .and(([scrollbar]) => {
        const rows = scrollbar.ownerDocument.querySelector(
          '[data-results-scroll]'
        );
        const scrollRange = scrollbar.scrollWidth - scrollbar.clientWidth;
        expect(scrollRange).to.be.greaterThan(0);
        expect(scrollRange).to.be.closeTo(
          rows.scrollWidth - rows.clientWidth,
          1
        );
      })
      .then(([scrollbar]) => {
        scrollbar.scrollTo({
          left: scrollbar.scrollWidth,
          behavior: 'instant'
        });
      });
    cy.get('[data-results-scroll]').should(([rows]) => {
      expect(rows.scrollLeft).to.be.closeTo(
        rows.scrollWidth - rows.clientWidth,
        1
      );
    });
    cy.get(headerCells).should(checkLabels);
    cy.get('[data-result-id="172851"] td').should($cells => {
      const headings = $cells[0].ownerDocument.querySelectorAll(headerCells);
      [...$cells].forEach((cell, index) => {
        const heading = headings[index].getBoundingClientRect();
        const bounds = cell.getBoundingClientRect();
        expect(heading.left, headings[index].textContent).to.be.closeTo(
          bounds.left,
          1
        );
        expect(heading.right, headings[index].textContent).to.be.closeTo(
          bounds.right,
          1
        );
      });
    });
    cy.get('[data-results-scroll]').then(([rows]) => {
      rows.scrollTo({ left: 0, behavior: 'instant' });
    });
    cy.get('[data-results-scrollbar]').should(([scrollbar]) => {
      expect(scrollbar.scrollLeft).to.equal(0);
    });
  });

  it('opens the entrance in a new tab on middle-click from a non-link cell', () => {
    cy.window().then(win => cy.stub(win, 'open').as('openEntrance'));
    cy.get('[data-result-id="172851"]')
      .contains('td', 'FR-34')
      .as('resultCell');

    cy.get('@resultCell').trigger('auxclick', {
      eventConstructor: 'MouseEvent',
      button: 2
    });
    cy.get('[data-result-id="172851"] [data-result-link]').trigger('auxclick', {
      eventConstructor: 'MouseEvent',
      button: 1
    });
    cy.get('@openEntrance').should('not.have.been.called');

    cy.get('@resultCell').trigger('auxclick', {
      eventConstructor: 'MouseEvent',
      button: 1
    });
    cy.get('@openEntrance').should(
      'have.been.calledOnceWithExactly',
      '/ui/entrances/172851',
      '_blank'
    );
  });

  it('sorts by numeric ID and lets users hide the ID row on cards', () => {
    const result = '[data-result-id="172851"]';
    cy.get('button[aria-label="Vue en cartes"]').click();
    cy.get(result).contains(/^Id$/).parent().should('contain.text', '#172851');
    cy.contains('button', 'Trier par').click();
    cy.contains('[role="menuitem"]', /^Id$/).click();
    cy.wait('@search').its('request.body.sort').should('eq', 'numericId:asc');
    cy.contains('button', 'Données').click();
    cy.get('[data-testid="column-option-id"] input').uncheck();
    cy.get(result).should('not.contain.text', '#172851');
  });

  it('opens table rows and cards in the same tab and restores the search on Back', () => {
    const detailPath = '/ui/entrances/172851';
    const result = '[data-result-id="172851"]';

    cy.get('button[aria-label="Page suivante"]').click();
    cy.wait('@search').its('request.body.page').should('eq', 2);
    cy.location('search')
      .should(query => {
        const search = JSON.parse(new URLSearchParams(query).get('gcSearch'));
        expect(search.page).to.equal(2);
      })
      .then(query => {
        cy.get(result).contains('td', 'FR-34').click();
        cy.location('pathname').should('eq', detailPath);
        cy.go('back');
        cy.location('pathname').should('eq', '/ui/entrances');
        cy.location('search').should('eq', query);
        cy.get(result).should('be.visible');
      });

    cy.get('button[aria-label="Vue en cartes"]').click();
    cy.location('search')
      .should('include', 'gcView=cards')
      .then(query => {
        cy.get('[data-results-header]').should('not.exist');
        cy.get(result).click('center');
        cy.location('pathname').should('eq', detailPath);
        cy.go('back');
        cy.location('pathname').should('eq', '/ui/entrances');
        cy.location('search').should('eq', query);
        cy.get('[data-results-header]').should('not.exist');
        cy.get(result).should('be.visible');
      });
  });
});
