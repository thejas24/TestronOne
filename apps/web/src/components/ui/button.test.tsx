import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "./button";

describe("Button", () => {
  it("renders its children and responds to a click", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is disabled and non-interactive when disabled is set", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).not.toHaveBeenCalled();
  });

  // FE-DS.2B closure: `transition-colors` never animates `transform`, so the `active:scale-[0.98]`
  // press feedback snapped instantly instead of easing. The fix lists `transform` explicitly in
  // the transition's property list (not `transition-all`, which would also transition unrelated
  // layout properties).
  it("transitions its transform (press-scale) alongside its colors, not just colors", () => {
    render(<Button>Save</Button>);
    const className = screen.getByRole("button", { name: "Save" }).className;
    expect(className).toContain("transition-[color,background-color,border-color,box-shadow,transform]");
    expect(className).not.toContain("transition-all");
    expect(className).toContain("active:scale-[0.98]");
  });
});
