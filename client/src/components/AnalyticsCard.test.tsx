import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnalyticsCard } from "./AnalyticsCard";
import type { AnalyticsResponse } from "../types/analytics";

describe("AnalyticsCard Generative UI", () => {
  const sampleResponse: AnalyticsResponse = {
    status: "ok",
    answer: "**Apex Textiles Pvt Ltd** leads completed transaction value at ₹48.20L.",
    datasetsUsed: ["customers", "transactions", "branches"],
    queryPreview: "drizzle.select().from(transactions).limit(5)",
    kpis: [
      { label: "Top Customer", value: "₹48.20L" },
      { label: "Customers Returned", value: "2" },
    ],
    chart: null,
    table: {
      columns: [
        { key: "customerName", label: "Customer", format: "text" },
        { key: "totalValue", label: "Value", format: "currency" },
      ],
      rows: [
        { customerName: "Apex Textiles Pvt Ltd", totalValue: 4820000 },
        { customerName: "Horizon Logistics LLP", totalValue: 4050000 },
      ],
    },
    suggestedFollowUps: ["Compare retail and SME onboarding volumes."],
  };

  it("renders formatted bold text, datasets, KPIs, query toggle, and follow-ups", () => {
    const onFollowUp = vi.fn();
    render(
      <AnalyticsCard
        response={sampleResponse}
        durationMs={1250}
        onFollowUp={onFollowUp}
      />,
    );

    const strong = screen.getByText("Apex Textiles Pvt Ltd", { selector: "strong" });
    expect(strong).toBeInTheDocument();
    expect(screen.getByText("customers")).toBeInTheDocument();
    expect(screen.getByText("₹48.20L")).toBeInTheDocument();
    expect(screen.getByText("Copy Answer")).toBeInTheDocument();
    expect(screen.getByText("Copy CSV")).toBeInTheDocument();
    expect(screen.getByText("Copy JSON")).toBeInTheDocument();

    expect(screen.queryByText(/drizzle\.select/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("View query"));
    expect(screen.getByText(/drizzle\.select/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Compare retail and SME onboarding volumes."));
    expect(onFollowUp).toHaveBeenCalledWith(
      "Compare retail and SME onboarding volumes.",
    );
  });

  it("sorts table columns ascending and descending with aria-sort updates", () => {
    render(<AnalyticsCard response={sampleResponse} onFollowUp={vi.fn()} />);

    const valueBtn = screen.getByRole("button", { name: "Value" });
    fireEvent.click(valueBtn);
    expect(valueBtn.closest("th")).toHaveAttribute("aria-sort", "ascending");
    let rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Horizon Logistics LLP");

    fireEvent.click(valueBtn);
    expect(valueBtn.closest("th")).toHaveAttribute("aria-sort", "descending");
    rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Apex Textiles Pvt Ltd");
  });

  it("disables follow-up chips while loading and handles empty chart/table states", () => {
    render(
      <AnalyticsCard
        response={{
          status: "ok",
          answer: "<script>alert(1)</script> No matching rows.",
          datasetsUsed: ["onboarding_applications"],
          queryPreview: "empty query",
          kpis: [],
          chart: {
            type: "bar",
            title: "Empty Chart",
            xKey: "label",
            yFormat: "number",
            series: [{ key: "val", label: "Count" }],
            data: [],
          },
          table: {
            columns: [{ key: "label", label: "Label", format: "text" }],
            rows: [],
          },
          suggestedFollowUps: ["Try another branch"],
        }}
        disabled
        onFollowUp={vi.fn()}
      />,
    );

    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(screen.getByText("No chart data available.")).toBeInTheDocument();
    expect(screen.getByText("No matching records found.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Try another branch/ })).toBeDisabled();
  });

  it("shows error toast gracefully when clipboard copy fails", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) },
      configurable: true,
    });

    render(<AnalyticsCard response={sampleResponse} onFollowUp={vi.fn()} />);
    fireEvent.click(screen.getByText("Copy Answer"));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Copy failed");
    });
  });

  it("renders markdown lists, inline code, and blocks raw script injection safely", () => {
    render(
      <AnalyticsCard
        response={{
          status: "ok",
          answer:
            "Summary: - **Retail** — `175` applications. - **SME** — `85` applications. <script>alert(1)</script>",
          datasetsUsed: ["onboarding_applications"],
          queryPreview: "sample query",
          kpis: [],
          chart: null,
          table: null,
          suggestedFollowUps: [],
        }}
        onFollowUp={vi.fn()}
      />,
    );

    expect(screen.getByText("Retail", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText("SME", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText("175", { selector: "code" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(document.querySelector("script")).toBeNull();
  });

  it("renders out-of-scope refusal cleanly without crashing", () => {
    render(
      <AnalyticsCard
        response={{
          status: "out_of_scope",
          answer: "I can only analyze banking datasets.",
          datasetsUsed: [],
          queryPreview: "Blocked by read-only policy.",
          kpis: [],
          chart: null,
          table: null,
          suggestedFollowUps: ["Which branches have the highest rejection rate?"],
        }}
        onFollowUp={vi.fn()}
      />,
    );

    expect(
      screen.getByText("I can only analyze banking datasets."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Which branches have the highest rejection rate?"),
    ).toBeInTheDocument();
  });
});
