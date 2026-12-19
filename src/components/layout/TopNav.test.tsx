import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { TestQueryProvider } from "@/test/render-with-providers";
import { initialMembers } from "@/components/members/member-data";
import { GlobalSearch } from "./GlobalSearch";
import { NotificationsMenu } from "./NotificationsMenu";

vi.mock("@/components/activity/activity-api", () => ({
  fetchActivity: vi.fn(async () => [
    { id: "a2", type: "member.joined", text: "Jane Doe joined as a new member", createdAt: "2026-12-19T10:00:00.000Z" },
    { id: "a1", type: "attendance.checked_in", text: "Sarah Connor checked in", createdAt: "2026-12-19T09:00:00.000Z" },
  ]),
}));
vi.mock("@/components/members/members-api", () => ({ fetchMembers: vi.fn(async () => initialMembers) }));
vi.mock("@/components/equipment/equipment-api", () => ({ fetchEquipment: vi.fn(async () => []) }));
vi.mock("@/components/inventory/inventory-api", () => ({ fetchInventory: vi.fn(async () => []) }));

const Location = () => <p data-testid="location">{useLocation().pathname + useLocation().search}</p>;

const renderWithRouter = (ui: React.ReactNode) =>
  render(
    <TestQueryProvider>
      <MemoryRouter>
        {ui}
        <Routes>
          <Route path="*" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </TestQueryProvider>,
  );

describe("NotificationsMenu", () => {
  beforeEach(() => window.localStorage.clear());

  it("counts entries newer than the last time the menu was opened", async () => {
    window.localStorage.setItem("fitops.notifications.seenAt", "2026-12-19T09:30:00.000Z");
    renderWithRouter(<NotificationsMenu />);

    expect(await screen.findByRole("button", { name: "Notifications, 1 unread" })).toBeInTheDocument();
  });

  it("clears the count once opened", async () => {
    renderWithRouter(<NotificationsMenu />);
    const bell = await screen.findByRole("button", { name: "Notifications, 2 unread" });

    fireEvent.keyDown(bell, { key: "Enter" });
    expect(await screen.findByText("Jane Doe joined as a new member")).toBeInTheDocument();
    await waitFor(() => expect(window.localStorage.getItem("fitops.notifications.seenAt")).toBe("2026-12-19T10:00:00.000Z"));
  });
});

describe("GlobalSearch", () => {
  it("finds a member by name and opens their profile", async () => {
    renderWithRouter(<GlobalSearch />);

    fireEvent.click(screen.getByRole("button", { name: /Search members, equipment/ }));
    fireEvent.change(await screen.findByPlaceholderText(/Search members, equipment, stock/), { target: { value: "sarah" } });
    fireEvent.click(await screen.findByText("Sarah Connor"));

    expect(screen.getByTestId("location")).toHaveTextContent("/members?member=GYM-0001");
  });

  it("opens with Ctrl+K", async () => {
    renderWithRouter(<GlobalSearch />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByPlaceholderText(/Search members, equipment, stock/)).toBeInTheDocument();
  });
});
