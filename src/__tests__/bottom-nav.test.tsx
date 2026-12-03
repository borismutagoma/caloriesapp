import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BottomNav } from "@/components/bottom-nav";

vi.mock("next/navigation", () => ({
  usePathname: () => "/account",
}));

vi.mock("@/context/tracker-context", () => ({
  useTracker: () => ({
    authUser: {
      id: "u1",
      email: "boris@example.com",
      fullName: "Boris",
      avatarUrl: null,
      provider: "email",
    },
  }),
}));

describe("BottomNav", () => {
  it("renders 5 circular tabs including Account widget and omits the center + button", () => {
    render(<BottomNav />);

    expect(screen.getByLabelText("Today")).toBeInTheDocument();
    expect(screen.getByLabelText("Log")).toBeInTheDocument();
    expect(screen.getByLabelText("Weight")).toBeInTheDocument();
    expect(screen.getByLabelText("Goals")).toBeInTheDocument();

    const accountLink = screen.getByLabelText("Account");
    expect(accountLink).toBeInTheDocument();
    expect(accountLink).toHaveAttribute("aria-current", "page");
    expect(accountLink.textContent).toContain("B");

    // Ensure the removed floating center + button is not rendered
    expect(screen.queryByLabelText("Quick add meal")).not.toBeInTheDocument();
  });
});
