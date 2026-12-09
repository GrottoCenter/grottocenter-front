import { useState } from 'react';

const useSearchFilter = (
  initialFilterState,
  lockedKeys = [],
  initialValues = {}
) => {
  const [filterState, setFilterState] = useState({
    ...initialFilterState,
    ...initialValues
  });
  const updateFilter = (key, value) =>
    setFilterState(prev => ({ ...prev, [key]: value }));
  const handleRemoveFilter = key =>
    updateFilter(
      key,
      initialFilterState[key] === undefined ? '' : initialFilterState[key]
    );
  const resetFilter = () =>
    setFilterState(prev =>
      Object.fromEntries(
        Object.entries(initialFilterState).map(([k, v]) =>
          lockedKeys.includes(k) ? [k, prev[k]] : [k, v]
        )
      )
    );
  return { filterState, updateFilter, handleRemoveFilter, resetFilter };
};

export default useSearchFilter;
