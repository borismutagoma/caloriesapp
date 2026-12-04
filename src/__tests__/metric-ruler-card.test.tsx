import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetricRulerCard } from "@/components/metric-ruler-card";

function Harness() {
  const [val, setVal] = useState("");
  return (
    <MetricRulerCard
      id="test-weight"
      label="Current Weight"
      unit="kg"
      value={val}
      placeholder="75.0"
      min={30}
      max={250}
      step={0.5}
      decimals={1}
      emptySeed={75}
      onChange={setVal}
    />
  );
}

describe("MetricRulerCard", () => {
  it("starts empty without prefilling data and supports direct input + steppers", () => {
    render(<Harness />);

    const input = screen.getByLabelText("Current Weight") as HTMLInputElement;
    expect(input.value).toBe("");

    fireEvent.change(input, { target: { value: "80.0" } });
    expect(input.value).toBe("80.0");

    fireEvent.click(screen.getByLabelText("Increase Current Weight"));
    expect(input.value).toBe("80.5");

    fireEvent.click(screen.getByLabelText("Decrease Current Weight"));
    expect(input.value).toBe("80.0");
  });

  it("seeds from emptySeed on first stepper click and clamps to min/max bounds", () => {
    render(<Harness />);

    const input = screen.getByLabelText("Current Weight") as HTMLInputElement;
    expect(input.value).toBe("");

    fireEvent.click(screen.getByLabelText("Increase Current Weight"));
    expect(input.value).toBe("75.0");

    fireEvent.click(screen.getByLabelText("Increase Current Weight"));
    expect(input.value).toBe("75.5");

    fireEvent.change(input, { target: { value: "250.0" } });
    fireEvent.click(screen.getByLabelText("Increase Current Weight"));
    expect(input.value).toBe("250.0");
  });

  it("updates value smoothly when horizontally scrolling the ruler left or right", async () => {
    render(<Harness />);

    const input = screen.getByLabelText("Current Weight") as HTMLInputElement;
    const scroller = screen.getByTestId("test-weight-ruler-scroll");

    // Wait past the initial silent programmatic mount positioning (60ms)
    await new Promise((r) => setTimeout(r, 90));

    // TICK_GAP = 12px, min = 30, step = 0.5 -> index 100 = 80.0 kg -> scrollLeft = 1200px
    Object.defineProperty(scroller, "scrollLeft", {
      value: 1200,
      writable: true,
      configurable: true,
    });
    fireEvent.scroll(scroller);

    expect(input.value).toBe("80.0");
  });
});
