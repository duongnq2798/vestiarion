import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendNoticesSoon } from "@/lib/payment-notices-soon";

/**
 * What a person's payment owes, sent after the response (payment notices R5): the payee's email, and the comment on the
 * pull request a milestone was paid for (GitHub App design G4), so a person's Pay now is said on GitHub at once rather
 * than at the next cycle; and the bill's payout receipt on Walrus (Walrus records WR6). A sandbox owes none of them.
 */

const { mocks } = vi.hoisted(() => ({ mocks: { notices: vi.fn(), comments: vi.fn(), walrus: vi.fn(), tasks: [] as Array<() => Promise<unknown>> } }));
vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => mocks.tasks.push(task) }));
vi.mock("@/lib/dal/scope", () => ({ withOrg: (_orgId: string, fn: () => Promise<unknown>) => fn() }));
vi.mock("@/lib/payment-notices", () => ({ sendPaymentNotices: mocks.notices }));
vi.mock("@/lib/github/payment-comments", () => ({ sendPullRequestComments: mocks.comments }));
vi.mock("@/lib/walrus/sweep", () => ({ storeWalrusRecords: mocks.walrus }));

const live = { user: { id: "u-1" }, membership: { orgId: "o-1", mode: "live" as const } };

beforeEach(() => {
  mocks.notices.mockReset().mockResolvedValue([]);
  mocks.comments.mockReset().mockResolvedValue([]);
  mocks.walrus.mockReset().mockResolvedValue([]);
  mocks.tasks.length = 0;
});

describe("sendNoticesSoon", () => {
  it("sends the payee's notice and the pull request's comment after the response", async () => {
    sendNoticesSoon(live);
    expect(mocks.notices).not.toHaveBeenCalled();
    await Promise.all(mocks.tasks.map((task) => task()));
    expect(mocks.notices).toHaveBeenCalledTimes(1);
    expect(mocks.comments).toHaveBeenCalledTimes(1);
    expect(mocks.walrus).toHaveBeenCalledTimes(1);
  });

  it("still stores the Walrus records when the notice and the comment fail, and logs a Walrus failure", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.notices.mockRejectedValueOnce(new Error("email down"));
    mocks.comments.mockRejectedValueOnce(new Error("GitHub answered HTTP 502"));
    mocks.walrus.mockRejectedValueOnce(new Error("Insufficient WAL balance"));
    sendNoticesSoon(live);
    await Promise.all(mocks.tasks.map((task) => task()));
    expect(mocks.walrus).toHaveBeenCalledTimes(1);
    expect(log.mock.calls.some((call) => String(call[0]).startsWith("walrus records after an approval failed"))).toBe(true);
    log.mockRestore();
  });

  it("still comments when the notice fails, and still notifies when the comment fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.notices.mockRejectedValueOnce(new Error("email down"));
    sendNoticesSoon(live);
    await Promise.all(mocks.tasks.map((task) => task()));
    expect(mocks.comments).toHaveBeenCalledTimes(1);

    mocks.tasks.length = 0;
    mocks.comments.mockRejectedValueOnce(new Error("GitHub answered HTTP 502"));
    sendNoticesSoon(live);
    await Promise.all(mocks.tasks.map((task) => task()));
    expect(mocks.notices).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });

  it("owes nothing for a sandbox's simulated payment", () => {
    sendNoticesSoon({ ...live, membership: { ...live.membership, mode: "sandbox" } });
    expect(mocks.tasks).toEqual([]);
  });
});
