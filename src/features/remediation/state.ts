export interface TaskHistoryEntry {
  date: string;
  id: string;
  label: string;
}

interface StatusTask {
  history: readonly TaskHistoryEntry[];
  id: string;
  status: string;
}

type UpdatedTask<T extends StatusTask, S extends string> = Omit<
  T,
  "history" | "status"
> & {
  history: TaskHistoryEntry[];
  status: T["status"] | S;
};

export function changeTaskStatus<T extends StatusTask, S extends string>(
  tasks: readonly T[],
  taskId: string,
  nextStatus: S,
  date: string,
): UpdatedTask<T, S>[] {
  return tasks.map((task) => {
    if (task.id !== taskId) {
      return {
        ...task,
        history: [...task.history],
        status: task.status,
      } as UpdatedTask<T, S>;
    }

    return {
      ...task,
      status: nextStatus,
      history: [
        ...task.history,
        {
          id: `history-${task.id}-${task.history.length + 1}`,
          label: "Statut mis à jour",
          date,
        },
      ],
    } as UpdatedTask<T, S>;
  });
}
