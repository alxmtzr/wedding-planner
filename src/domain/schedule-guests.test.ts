import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isIsoDate, monthsBefore, todayIso } from "./dates";
import { resolveTaskDueDate, taskBucket, upcomingPayments, upcomingTasks, type TaskLike } from "./schedule";
import { filterGuests, groupGuests, summarizeGuests, UNGROUPED_FILTER, type GuestLike } from "./guests";

describe("dates", () => {
  it("validates ISO dates", () => {
    expect(isIsoDate("2027-06-12")).toBe(true);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("12.06.2027")).toBe(false);
  });

  it("adds days across month and year boundaries and DST", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(addDays("2027-06-12", -365)).toBe("2026-06-12");
  });

  it("counts days between dates", () => {
    expect(daysBetween("2026-12-05", "2027-06-12")).toBe(189);
    expect(daysBetween("2027-06-12", "2026-12-05")).toBe(-189);
  });

  it("formats today in a time zone", () => {
    // 23:30 UTC on Dec 5 is already Dec 6 in Berlin.
    expect(todayIso("Europe/Berlin", new Date("2026-12-05T23:30:00Z"))).toBe("2026-12-06");
  });

  it("converts months to day offsets", () => {
    expect(monthsBefore(12)).toBe(-365);
    expect(monthsBefore(0)).toBe(0);
  });
});

function task(partial: Partial<TaskLike>): TaskLike {
  return { id: "t", dueDate: null, relativeOffsetDays: null, doneAt: null, ...partial };
}

describe("tasks", () => {
  const wedding = "2027-06-12";
  const today = "2027-01-01";

  it("prefers explicit due dates over relative offsets", () => {
    expect(resolveTaskDueDate(task({ dueDate: "2027-02-01", relativeOffsetDays: -10 }), wedding)).toBe("2027-02-01");
    expect(resolveTaskDueDate(task({ relativeOffsetDays: -12 }), wedding)).toBe("2027-05-31");
    expect(resolveTaskDueDate(task({ relativeOffsetDays: -12 }), null)).toBeNull();
    expect(resolveTaskDueDate(task({}), wedding)).toBeNull();
  });

  it("puts tasks into buckets", () => {
    expect(taskBucket(task({ doneAt: "x", dueDate: "2020-01-01" }), wedding, today)).toBe("done");
    expect(taskBucket(task({}), wedding, today)).toBe("no_date");
    expect(taskBucket(task({ dueDate: "2026-12-31" }), wedding, today)).toBe("overdue");
    expect(taskBucket(task({ dueDate: "2027-01-01" }), wedding, today)).toBe("soon");
    expect(taskBucket(task({ dueDate: "2027-01-15" }), wedding, today)).toBe("soon");
    expect(taskBucket(task({ dueDate: "2027-01-16" }), wedding, today)).toBe("later");
  });

  it("lists upcoming tasks sorted by due date", () => {
    const list = upcomingTasks(
      [
        task({ id: "later", dueDate: "2027-03-01" }),
        task({ id: "soon", dueDate: "2027-01-10" }),
        task({ id: "overdue", dueDate: "2026-12-20" }),
        task({ id: "done", dueDate: "2027-01-02", doneAt: "x" }),
      ],
      wedding,
      today,
    );
    expect(list.map((t) => [t.id, t.overdue])).toEqual([
      ["overdue", true],
      ["soon", false],
    ]);
  });

  it("lists unpaid payments due within the window", () => {
    const list = upcomingPayments(
      [
        { id: "a", amountCents: 1, dueDate: "2027-01-20", paidAt: null },
        { id: "b", amountCents: 1, dueDate: "2026-12-01", paidAt: null },
        { id: "c", amountCents: 1, dueDate: "2027-01-05", paidAt: "2027-01-01" },
        { id: "d", amountCents: 1, dueDate: "2027-03-01", paidAt: null },
        { id: "e", amountCents: 1, dueDate: null, paidAt: null },
      ],
      today,
      30,
    );
    expect(list.map((p) => [p.id, p.overdue])).toEqual([
      ["b", true],
      ["a", false],
    ]);
  });
});

function guest(partial: Partial<GuestLike>): GuestLike {
  return {
    ageGroupId: "adult",
    rsvp: "pending",
    meal: "unknown",
    glutenFree: false,
    allergies: "",
    side: "both",
    circle: "friends",
    invitationSent: false,
    ...partial,
  };
}

describe("guests", () => {
  it("summarizes the guest list, excluding declined guests from expected counts", () => {
    const s = summarizeGuests([
      guest({ rsvp: "yes", meal: "vegetarian", glutenFree: true, side: "bride", invitationSent: true }),
      guest({ rsvp: "yes", meal: "vegan", ageGroupId: "child", allergies: "Nuts" }),
      guest({ rsvp: "pending", side: "groom", circle: "family" }),
      guest({ rsvp: "no", meal: "vegan", glutenFree: true, allergies: "x" }),
    ]);
    expect(s.total).toBe(4);
    expect(s.expected).toBe(3);
    expect(s.rsvp).toEqual({ yes: 2, no: 1, pending: 1 });
    expect(s.byAgeGroup).toEqual({ adult: 2, child: 1 });
    expect(s.meals).toEqual({ unknown: 1, regular: 0, vegetarian: 1, vegan: 1 });
    expect(s.glutenFree).toBe(1);
    expect(s.withAllergies).toBe(1);
    expect(s.bySide).toEqual({ bride: 1, groom: 1, both: 2 });
    expect(s.expectedBySide).toEqual({ bride: 1, groom: 1, both: 1 });
    expect(s.byCircle.family).toBe(1);
    expect(s.invitationsSent).toBe(1);
  });

  it("filters guests by search text and attributes", () => {
    const list = [
      { ...guest({ rsvp: "yes" }), firstName: "Anna", lastName: "Müller", groupName: "Familie Braut", householdName: "Familie Müller" },
      { ...guest({ rsvp: "no", side: "groom" }), firstName: "Ben", lastName: "Schmidt", groupName: "Kommilitonen", notes: "Kommt später" },
      { ...guest({ ageGroupId: "child", meal: "vegan" }), firstName: "Clara", lastName: "Müller" },
    ];
    expect(filterGuests(list, { search: "müller" }).map((g) => g.firstName)).toEqual(["Anna", "Clara"]);
    expect(filterGuests(list, { search: "kommilitonen" }).map((g) => g.firstName)).toEqual(["Ben"]);
    expect(filterGuests(list, { search: "später" }).map((g) => g.firstName)).toEqual(["Ben"]);
    expect(filterGuests(list, { rsvp: "yes" }).map((g) => g.firstName)).toEqual(["Anna"]);
    expect(filterGuests(list, { ageGroupId: "child" }).map((g) => g.firstName)).toEqual(["Clara"]);
    expect(filterGuests(list, { meal: "vegan" }).map((g) => g.firstName)).toEqual(["Clara"]);
    expect(filterGuests(list, { side: "groom" }).map((g) => g.firstName)).toEqual(["Ben"]);
    expect(filterGuests(list, { groupName: "Familie Braut" }).map((g) => g.firstName)).toEqual(["Anna"]);
    expect(filterGuests(list, { groupName: UNGROUPED_FILTER }).map((g) => g.firstName)).toEqual(["Clara"]);
    expect(filterGuests(list, {})).toHaveLength(3);
  });

  it("groups guests alphabetically with ungrouped guests at the end, or respects groupOrder and extraGroups", () => {
    const list = [
      { firstName: "Clara", rsvp: "pending" as const },
      { firstName: "Ben", groupName: "Kommilitonen", rsvp: "no" as const },
      { firstName: "Anna", groupName: "Familie", rsvp: "yes" as const },
      { firstName: "David", groupName: "Familie", rsvp: "pending" as const },
    ];
    const buckets = groupGuests(list);
    expect(buckets.map((b) => [b.groupName, b.expected, b.guests.length])).toEqual([
      ["Familie", 2, 2],
      ["Kommilitonen", 0, 1],
      ["", 1, 1],
    ]);

    const ordered = groupGuests(list, {
      groupOrder: ["Kommilitonen", "Familie"],
      extraGroups: ["Nachbarn", ""],
    });
    expect(ordered.map((b) => [b.groupName, b.guests.length])).toEqual([
      ["Kommilitonen", 1],
      ["Familie", 2],
      ["Nachbarn", 0],
      ["", 1],
    ]);
  });
});
