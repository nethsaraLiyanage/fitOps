import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Members from "./Members";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { recentMonths, formatPeriod } from "@/components/members/payments";
import { TestQueryProvider } from "@/test/render-with-providers";
import { initialMembers, TEST_PLAN_FEES } from "@/components/members/member-data";
import { ApiError } from "@/lib/api-client";

/** A tiny in-memory server: edits persist, so a refetch after a save returns what was saved. Reset per test. */
const { db } = vi.hoisted(() => ({ db: { members: [] as typeof import("@/components/members/member-data").initialMembers } }));

vi.mock("@/components/members/members-api", () => {
  const replace = (memberId: string, change: (m: (typeof db.members)[number]) => (typeof db.members)[number]) => {
    const member = db.members.find((m) => m.id === memberId);
    if (!member) throw new Error("member not found");
    const updated = change(member);
    db.members = db.members.map((m) => (m.id === memberId ? updated : m));
    return updated;
  };
  return {
    fetchMembers: vi.fn(async () => db.members),
    fetchPlanFees: vi.fn(async () => TEST_PLAN_FEES),
    createMemberRequest: vi.fn(async () => db.members[0]),
    updateMemberRequest: vi.fn(async (memberId: string, values: Record<string, unknown>) => replace(memberId, (m) => ({ ...m, ...values }))),
    setMemberStatusRequest: vi.fn(async (memberId: string, status: "active" | "expired") => replace(memberId, (m) => ({ ...m, status }))),
    updatePaymentRequest: vi.fn(async (memberId: string, period: string, patch: Record<string, unknown>) =>
      replace(memberId, (m) => ({ ...m, payments: m.payments.map((p) => (p.period === period ? { ...p, ...patch } : p)) })),
    ),
  };
});

beforeEach(() => {
  db.members = structuredClone(initialMembers);
});

/** AuthProvider restores the signed-in user from this key on mount. */
const signInAs = (role: "Administrator" | "Staff") =>
  window.localStorage.setItem("fitops.session", JSON.stringify({ id: "u1", name: role, email: "u@fitops.lk", role }));

const openProfile = async (name: string) => {
  render(
    <TestQueryProvider>
      <MemoryRouter>
        <AuthProvider>
          <Members />
        </AuthProvider>
      </MemoryRouter>
    </TestQueryProvider>,
  );
  fireEvent.click(await screen.findByText(name));
  // Radix tabs activate on focus, so a bare click is not enough in jsdom.
  const tab = screen.getByRole("tab", { name: "Payments" });
  fireEvent.mouseDown(tab);
  fireEvent.focus(tab);
  fireEvent.click(tab);
  return within(screen.getByRole("dialog"));
};

describe("Members payments", () => {
  beforeEach(() => {
    window.localStorage.clear();
    signInAs("Administrator");
  });

  it("lists the past three months for a monthly member", async () => {
    const dialog = await openProfile("Sarah Connor");

    for (const period of recentMonths()) {
      expect(dialog.getByText(formatPeriod(period))).toBeInTheDocument();
    }
    expect(dialog.getAllByRole("switch")).toHaveLength(3);
  });

  it("lists a single period for an annual member", async () => {
    const dialog = await openProfile("Emily Chen");

    expect(dialog.getAllByRole("switch")).toHaveLength(1);
    expect(dialog.queryByText(formatPeriod(recentMonths()[1]))).not.toBeInTheDocument();
    expect(dialog.getByText(/Billed once a year/)).toBeInTheDocument();
  });

  it("persists a manual verification toggle", async () => {
    const dialog = await openProfile("Sarah Connor");
    const toggle = dialog.getAllByRole("switch")[0];

    expect(toggle).toHaveAttribute("data-state", "unchecked");
    fireEvent.click(toggle);
    await waitFor(() => expect(dialog.getAllByRole("switch")[0]).toHaveAttribute("data-state", "checked"));
    expect(dialog.getAllByText("Verified").length).toBeGreaterThan(0);
  });

  it("shows Staff the payments without letting them change any", async () => {
    window.localStorage.clear();
    signInAs("Staff");
    const dialog = await openProfile("Sarah Connor");

    for (const toggle of dialog.getAllByRole("switch")) expect(toggle).toBeDisabled();
    expect(dialog.getByText(/Only an administrator can change payments/)).toBeInTheDocument();
  });
});

describe("Members list", () => {
  beforeEach(() => {
    window.localStorage.clear();
    signInAs("Administrator");
  });

  it("renders members before the plan fees arrive instead of crashing", async () => {
    const { fetchPlanFees } = await import("@/components/members/members-api");
    vi.mocked(fetchPlanFees).mockImplementationOnce(() => new Promise(() => {}));

    render(
      <TestQueryProvider>
        <MemoryRouter>
          <AuthProvider>
            <Members />
          </AuthProvider>
        </MemoryRouter>
      </TestQueryProvider>,
    );

    expect(await screen.findByText("Sarah Connor")).toBeInTheDocument();
  });
});

describe("Member profile actions", () => {
  const openOverview = async (name: string) => {
    render(
      <TestQueryProvider>
        <MemoryRouter>
          <AuthProvider>
            <Members />
          </AuthProvider>
        </MemoryRouter>
      </TestQueryProvider>,
    );
    fireEvent.click(await screen.findByText(name));
    return within(screen.getByRole("dialog"));
  };

  beforeEach(() => window.localStorage.clear());

  it("suspends a member only after confirmation", async () => {
    signInAs("Administrator");
    const { setMemberStatusRequest } = await import("@/components/members/members-api");
    const dialog = await openOverview("Sarah Connor");

    fireEvent.click(dialog.getByRole("button", { name: "Suspend" }));
    expect(setMemberStatusRequest).not.toHaveBeenCalled();

    // The profile's own button is hidden behind the confirmation, so this finds the dialog's.
    fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));
    await waitFor(() => expect(setMemberStatusRequest).toHaveBeenCalledWith("1", "expired"));
  });

  it("saves edited details", async () => {
    signInAs("Administrator");
    const { updateMemberRequest } = await import("@/components/members/members-api");
    const dialog = await openOverview("Sarah Connor");

    fireEvent.click(dialog.getByRole("button", { name: "Edit Member" }));
    const phone = await screen.findByLabelText("Phone");
    fireEvent.change(phone, { target: { value: "+94 77 123 4567" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() =>
      expect(updateMemberRequest).toHaveBeenCalledWith("1", expect.objectContaining({ phone: "+94 77 123 4567" })),
    );
  });

  it("doesn't offer Staff the edit or suspend actions", async () => {
    signInAs("Staff");
    const dialog = await openOverview("Sarah Connor");

    expect(dialog.queryByRole("button", { name: "Edit Member" })).not.toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Suspend" })).not.toBeInTheDocument();
  });
});

describe("Add member", () => {
  beforeEach(() => {
    window.localStorage.clear();
    signInAs("Administrator");
  });

  it("keeps the dialog and what was typed when the server refuses the member", async () => {
    const { createMemberRequest } = await import("@/components/members/members-api");
    vi.mocked(createMemberRequest).mockRejectedValueOnce(new ApiError(409, "Another record already uses that nic."));

    render(
      <TestQueryProvider>
        <MemoryRouter>
          <AuthProvider>
            <Members />
          </AuthProvider>
        </MemoryRouter>
      </TestQueryProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Add Member/ }));
    const dialog = within(await screen.findByRole("dialog"));

    fireEvent.change(dialog.getByLabelText("Full Name"), { target: { value: "Jane Doe" } });
    fireEvent.change(dialog.getByLabelText("NIC"), { target: { value: "200012345678" } });
    fireEvent.change(dialog.getByLabelText("Email"), { target: { value: "jane@example.com" } });
    fireEvent.change(dialog.getByLabelText("Phone"), { target: { value: "+94 77 000 0000" } });
    fireEvent.click(dialog.getByRole("button", { name: "Add Member" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("already uses that nic");
    expect(dialog.getByLabelText("Full Name")).toHaveValue("Jane Doe");
  });
});

