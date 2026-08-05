import { describe, expect, it } from "vitest";

import { changeTaskStatus } from "./state";

describe("changeTaskStatus", () => {
  it("moves one task and appends a history entry immutably", () => {
    const tasks = [
      {
        id: "t1",
        status: "new",
        history: [{ id: "h1", label: "Tâche créée", date: "01 août 2026" }],
      },
    ] as const;

    const result = changeTaskStatus(tasks, "t1", "in_progress", "03 août 2026");

    expect(result[0]?.status).toBe("in_progress");
    expect(result[0]?.history).toHaveLength(2);
    expect(tasks[0]?.status).toBe("new");
  });

  it("keeps the collection unchanged when the task does not exist", () => {
    const tasks = [{ id: "t1", status: "new", history: [] }] as const;

    expect(changeTaskStatus(tasks, "missing", "fixed", "03 août 2026")).toEqual(
      tasks,
    );
  });
});
