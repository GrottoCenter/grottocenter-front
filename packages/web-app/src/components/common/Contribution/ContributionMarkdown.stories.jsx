import ContributionMarkdown from './ContributionMarkdown';

const meta = {
  title: 'Contributions/ContributionMarkdown',
  component: ContributionMarkdown,
  args: {
    body: [
      '# From the village',
      '',
      'Follow the marked trail.',
      'Stay on the path through the meadow.',
      '',
      '- Reach the [entrance](/ui/entrances/170585).',
      '- See the [network](https://grottocenter.org/ui/caves/75262).',
      '',
      '## Route notes',
      '',
      '| Waypoint | Time |',
      '| --- | ---: |',
      '| Parking | 0 min |',
      '| Entrance | 45 min |'
    ].join('\n')
  }
};

export default meta;

export const Access = {};
