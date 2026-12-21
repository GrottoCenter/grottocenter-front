import { useState } from 'react';
import { Stack } from '@mui/material';
import PdfPageControls from './PdfPageControls';

export default {
  title: 'Common/PdfPageControls',
  component: PdfPageControls
};

const Pagination = () => {
  const [page, setPage] = useState(1);
  return (
    <Stack direction="row" alignItems="center" justifyContent="center">
      <PdfPageControls
        pageNumber={page}
        pageCount={5}
        goToPage={offset => setPage(current => current + offset)}
      />
    </Stack>
  );
};

export const MultiplePages = { render: Pagination };
