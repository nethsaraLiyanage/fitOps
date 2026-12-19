import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DataTable } from "./DataTable";
import { QueryErrorBanner } from "./QueryErrorBanner";

const columns = [{ key: "name", label: "Name" }];

describe("DataTable", () => {
  it("shows placeholders rather than 'No data' while loading", () => {
    render(<DataTable columns={columns} data={[]} loading />);
    expect(screen.queryByText("No data available")).not.toBeInTheDocument();
  });

  it("opens a row from the keyboard", () => {
    const onRowClick = vi.fn();
    render(<DataTable columns={columns} data={[{ id: "1", name: "Sarah" }]} onRowClick={onRowClick} rowLabel={(r) => `Open ${r.name}`} />);

    const row = screen.getByRole("button", { name: "Open Sarah" });
    fireEvent.keyDown(row, { key: "Enter" });
    expect(onRowClick).toHaveBeenCalledWith({ id: "1", name: "Sarah" });
  });

  it("doesn't make rows focusable when they don't open anything", () => {
    render(<DataTable columns={columns} data={[{ id: "1", name: "Sarah" }]} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("QueryErrorBanner", () => {
  it("retries only the queries that failed", () => {
    const ok = { isError: false, refetch: vi.fn() };
    const failed = { isError: true, refetch: vi.fn() };
    render(<QueryErrorBanner queries={[ok, failed]} />);

    fireEvent.click(screen.getByRole("button", { name: /Retry/ }));
    expect(failed.refetch).toHaveBeenCalled();
    expect(ok.refetch).not.toHaveBeenCalled();
  });

  it("stays out of the way when everything loaded", () => {
    const { container } = render(<QueryErrorBanner queries={[{ isError: false, refetch: vi.fn() }]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
