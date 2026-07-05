import { useState, useCallback } from "react";

export function useBatchSelection() {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  const toggleOne = useCallback((id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleAll = useCallback((candidateIds: string[]) => {
    setCheckedIds((prev) => {
      const allChecked = candidateIds.every((id) => prev.has(id));
      if (allChecked) {
        // Uncheck all
        return new Set();
      } else {
        // Check all
        return new Set(candidateIds);
      }
    });
  }, []);

  const clearAll = useCallback(() => {
    setCheckedIds(new Set());
  }, []);

  const isAllChecked = useCallback(
    (candidateIds: string[]) =>
      candidateIds.length > 0 && candidateIds.every((id) => checkedIds.has(id)),
    [checkedIds]
  );

  const isSomeChecked = useCallback(
    (candidateIds: string[]) =>
      candidateIds.some((id) => checkedIds.has(id)) && !isAllChecked(candidateIds),
    [checkedIds, isAllChecked]
  );

  return {
    checkedIds,
    toggleOne,
    toggleAll,
    clearAll,
    isAllChecked,
    isSomeChecked,
  };
}

export type UseBatchSelectionReturn = ReturnType<typeof useBatchSelection>;
