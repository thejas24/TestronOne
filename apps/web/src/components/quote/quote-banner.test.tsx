import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MastersChangedBanner } from "./quote-banner";

describe("CHG-000086: masters changed banner", () => {
  it("names the changed masters and uses the current ones on click", () => {
    const onUse = vi.fn();
    render(<MastersChangedBanner changed={["Suggestion rules", "Materials"]} onUse={onUse} />);
    expect(screen.getByText(/Masters changed since this draft: Suggestion rules and Materials\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Use Current Masters/ }));
    expect(onUse).toHaveBeenCalledOnce();
  });

  it("shows nothing when the draft is up to date", () => {
    const { container } = render(<MastersChangedBanner changed={[]} onUse={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
