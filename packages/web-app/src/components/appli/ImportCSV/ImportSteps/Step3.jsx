import { useContext, useState } from 'react';
import { useIntl } from 'react-intl';
import { ImportPageContentContext } from '../Provider';
import { DOCUMENT } from '../constants';
import EntityTable from '../../../common/EntityTable';

const Step3 = () => {
  const { formatMessage } = useIntl();
  const { fileSelection, selectedType } = useContext(ImportPageContentContext);
  const rows = fileSelection?.rows ?? [];

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const entityType =
    selectedType === DOCUMENT ? 'csvImportDocuments' : 'csvImportEntrances';

  return rows.length === 0 ? (
    formatMessage({ id: 'No result.' })
  ) : (
    <EntityTable
      entityType={entityType}
      isLoading={false}
      pageRows={rows.slice(page * rowsPerPage, (page + 1) * rowsPerPage)}
      nbTotalRows={rows.length}
      onPageChange={(pageNum, pageSize) => {
        setPage(pageNum);
        setRowsPerPage(pageSize);
      }}
      onRowClick={() => false}
    />
  );
};

export default Step3;
