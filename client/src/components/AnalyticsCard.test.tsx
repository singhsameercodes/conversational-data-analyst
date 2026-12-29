import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnalyticsCard } from "./AnalyticsCard";
import type { AnalyticsResponse } from "../types/analytics";

describe("AnalyticsCard Generative UI", () => {
  const sampleResponse: AnalyticsResponse = {
    status: "ok",
    answer: "Apex Textiles Pvt Ltd leads completed transaction value at ₹48.20L.",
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

  it("renders answer, datasets, KPIs, sortable table, query toggle, and follow-ups", () => {
    const onFollowUp = vi.fn();
    render(
      <AnalyticsCard
        response={sampleResponse}
        durationMs={1250}
        onFollowUp={onFollowUp}
      />,
    );

    expect(screen.getByText(/Apex Textiles Pvt Ltd leads/i)).toBeInTheDocument();
    expect(screen.getByText("customers")).toBeInTheDocument();
    expect(screen.getByText("₹48.20L")).toBeInTheDocument();
    expect(screen.getByText("Copy Answer")).toBeInTheDocument();
    expect(screen.getByText("Copy CSV")).toBeInTheDocument();
    expect(screen.getByText("Copy JSON")).toBeInTheDocument();

    // Toggle query transparency preview
    expect(screen.queryByText(/drizzle\.select/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("View query"));
    expect(screen.getByText(/drizzle\.select/i)).toBeInTheDocument();

    // Follow-up chip triggers callback
    fireEvent.click(screen.getByText("Compare retail and SME onboarding volumes."));
    expect(onFollowUp).toHaveBeenCalledWith(
      "Compare retail and SME onboarding volumes.",
    );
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
