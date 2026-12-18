import { createSvgIcon } from '@mui/material/utils';

// The same silhouette is used at small sizes on Leaflet pins.
export const GOAL_PATH =
  'M20.7 9A10 10 0 1 1 15 3.3l-1.6 1.6a8 8 0 1 0 5.7 5.7ZM16.7 12A5.7 5.7 0 1 1 12 7.3L10.3 9a3.6 3.6 0 1 0 4.7 4.7ZM10 12.6l6.5-6.5V3.9L20 .4v3.5h3.5L20 7.4h-2.2l-6.5 6.5Z';
export const GoalIcon = createSvgIcon(<path d={GOAL_PATH} />, 'EntranceGoal');

export const HelmetIcon = createSvgIcon(
  <path
    fillRule="evenodd"
    d="M2 14a10 10 0 0 1 20 0h-5a5 5 0 0 0-10 0Zm-1 2h6a5.4 5.4 0 0 0 1.6 3H1Zm22 0v3h-7.6a5.4 5.4 0 0 0 1.6-3ZM12 10a4 4 0 1 1 0 8 4 4 0 1 1 0-8Zm0 2a2 2 0 1 0 0 4 2 2 0 1 0 0-4Z"
  />,
  'CavingHelmet'
);
