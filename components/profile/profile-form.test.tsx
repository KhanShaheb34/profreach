import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileForm } from "./profile-form";
import { getProfile, setProfile } from "@/lib/storage";
import { DEFAULT_PROFILE } from "@/lib/constants";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

describe("ProfileForm", () => {
  beforeEach(() => setProfile(DEFAULT_PROFILE));

  it("associates the full-name label with its input", () => {
    render(<ProfileForm />);

    expect(screen.getByRole("textbox", { name: "Full Name" })).toBeVisible();
  });

  it("flushes the latest pending draft when navigating away", () => {
    const { unmount } = render(<ProfileForm />);
    const nameInput = screen.getByRole("textbox", { name: "Full Name" });

    fireEvent.change(nameInput, { target: { value: "Grace Hopper" } });
    expect(nameInput).toHaveValue("Grace Hopper");
    unmount();

    expect(getProfile().name).toBe("Grace Hopper");
  });
});
