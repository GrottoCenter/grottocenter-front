import { createSvgIcon } from '@mui/material/utils';

export const OpenStreetMapIcon = createSvgIcon(
  <>
    <path d="M2 5 8.3 2.6v3.7A7 7 0 0 0 2 13ZM9.9 2.6l5 2v3.8A7 7 0 0 0 9.9 6ZM16.5 4.6 22 2.5V19l-5.5 2.2ZM14.9 17.5v3.7L10.6 20Q13.4 19.5 14.9 17.5Z" />
    <g fill="none" stroke="currentColor">
      <circle cx="9.5" cy="13" r="4.85" strokeWidth="2.1" />
      <path
        d="M5.65 16.85 1.95 20.55"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </g>
  </>,
  'OpenStreetMap'
);

export const GoogleMapsIcon = createSvgIcon(
  <path
    fillRule="evenodd"
    d="M12 1.5a8.2 8.2 0 0 1 6.85 12.72C17 17 14.6 18.5 12.87 21.95a.97.97 0 0 1-1.74 0C9.4 18.5 7 17 5.15 14.22A8.2 8.2 0 0 1 12 1.5ZM12 5.3a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8Z"
  />,
  'GoogleMaps'
);

export const CartesGouvIcon = createSvgIcon(
  <>
    <path
      d="M12.2 2 18.2 5.9 22 6.7 19.9 12.3 21.4 17.6 18.2 19.9 14.5 19 12.9 22 5.9 20 7.2 14.2 1.5 9 6.9 8.4 6.5 5.9 9.4 6.2 11.6 4.7Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinejoin="round"
    />
    <circle cx="13" cy="12.2" r="2.3" />
  </>,
  'CartesGouv'
);
