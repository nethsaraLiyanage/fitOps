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

describe("DataTable sorting and paging", () => {
  const rows = Array.from({ length: 23 }, (_, i) => ({ id: String(i), name: `Member ${String(i + 1).padStart(2, "0")}`, last: i % 3 === 0 ? null : `2026-0${(i % 9) + 1}-01` }));
  const cols = [
    { key: "name", label: "Name", sortable: true },
    { key: "last", label: "Last", sortable: true },
  ];
  const firstCell = () => screen.getAllByRole("row")[1].querySelector("td")?.textContent;

  it("shows ten rows a page and pages through the rest", () => {
    render(<DataTable columns={cols} data={rows} />);
    expect(screen.getAllByRole("row")).toHaveLength(11); // header + 10
    expect(screen.getByText("1–10 of 23")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("21–23 of 23")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("sorts ascending, then descending, then back to the original order", () => {
    render(<DataTable columns={cols} data={rows} />);
    const header = screen.getByRole("button", { name: /Name/ });

    fireEvent.click(header);
    expect(firstCell()).toBe("Member 01");
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "ascending");

    fireEvent.click(header);
    expect(firstCell()).toBe("Member 23");

    fireEvent.click(header);
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "none");
  });

  it("keeps empty values last in both directions", () => {
    render(<DataTable columns={cols} data={rows} pageSize={50} />);
    const header = screen.getByRole("button", { name: /Last/ });
    const lastCell = () => screen.getAllByRole("row").at(-1)?.querySelectorAll("td")[1].textContent;

    fireEvent.click(header);
    expect(lastCell()).toBe("");
    fireEvent.click(header);
    expect(lastCell()).toBe("");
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
