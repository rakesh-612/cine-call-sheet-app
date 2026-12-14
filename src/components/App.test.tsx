import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
  // jsdom has no matchMedia; pretend to be a desktop so the live preview shows.
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: q.includes("min-width: 1024px"),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

/** Types into an MUI segmented time field the way a person would: hour, minute, then A or P. */
async function typeTime(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  keys: string,
) {
  const field = screen.getByLabelText(label);
  await user.click(within(field).getAllByRole("spinbutton")[0]);
  await user.keyboard(keys);
}

describe("App", () => {
  it("builds a sheet in time order and keeps it after a reload", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.type(screen.getByLabelText("Production"), "Golden Hour");
    await typeTime(user, "General call time", "0630A");

    await user.click(screen.getByRole("tab", { name: /Scenes/ }));
    await user.type(screen.getByLabelText("Scene no."), "7");
    await typeTime(user, "Time", "0130P");
    await user.type(screen.getByLabelText("Short description"), "Kitchen");
    await user.click(screen.getByRole("button", { name: "Add scene" }));

    await user.click(screen.getByRole("tab", { name: /Cast/ }));
    await user.type(screen.getByLabelText("Name"), "Priya Nair");
    await user.type(screen.getByLabelText("Character"), "Maya");
    await typeTime(user, "Call time", "0700A");
    await user.click(screen.getByRole("button", { name: "Add to cast" }));

    const order = () =>
      within(screen.getByRole("list", { name: "Schedule" }))
        .getAllByRole("listitem")
        .map((li) => li.textContent);
    expect(order()).toEqual([
      expect.stringContaining("General crew call"),
      expect.stringContaining("Priya Nair on set"),
      expect.stringContaining("Scene 7"),
    ]);

    unmount();
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "Golden Hour" }),
    ).toBeInTheDocument();
    expect(order()).toHaveLength(3);
  });

  it("takes any typed minute, such as 06:02 PM, and shows it on the sheet", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      screen.getByText("Type it (hh:mm AM/PM) or tap the clock"),
    ).toBeInTheDocument();
    await typeTime(user, "General call time", "0602P");
    expect(
      within(screen.getByRole("list", { name: "Schedule" }))
        .getByText(/General crew call/)
        .closest("li"),
    ).toHaveTextContent("6:02");
  });

  it("refuses a scene with no time", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("tab", { name: /Scenes/ }));
    await user.type(screen.getByLabelText("Scene no."), "3");
    await user.click(screen.getByRole("button", { name: "Add scene" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Add a scene number, a short description and a time.",
    );
  });

  it("clears the error as soon as the form changes", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("tab", { name: /Scenes/ }));
    await user.click(screen.getByRole("button", { name: "Add scene" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Scene no."), "3");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("edits a scene in place, warns on a repeated number, and undoes a delete", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Try an example" }));
    await user.click(screen.getByRole("tab", { name: /Scenes/ }));
    const scenes = () => within(screen.getByRole("list", { name: "Scenes" }));

    await user.click(scenes().getByRole("button", { name: "Edit scene 4" }));
    expect(
      screen.getByRole("heading", { name: "Edit scene" }),
    ).toBeInTheDocument();
    const desc = screen.getByLabelText("Short description");
    await user.clear(desc);
    await user.type(desc, "INT. Kitchen, rewritten");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(scenes().getAllByRole("listitem")).toHaveLength(3);
    expect(scenes().getByText("INT. Kitchen, rewritten")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Scene no."), "7");
    expect(
      screen.getByText(/Scene 7 is already on the list/),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Scene no."));

    await user.click(scenes().getByRole("button", { name: "Remove scene 1" }));
    expect(scenes().getAllByRole("listitem")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(scenes().getAllByRole("listitem")).toHaveLength(3);
  });

  it("says what is missing before a half-finished sheet is shared", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("Production"), "Golden Hour");
    expect(screen.getByRole("note")).toHaveTextContent(
      "add the shoot date, general call time and location",
    );
  });

  it("opens a shared link read-only", async () => {
    const { encodeSheet } = await import("../lib/share");
    window.location.hash = `#/sheet/${encodeSheet({
      day: {
        title: "Shared Shoot",
        date: "2026-12-19",
        location: "Pier",
        callTime: "05:45",
      },
      scenes: [],
      cast: [],
    })}`;
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "Shared Shoot" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Production")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Make your own" }),
    ).toBeInTheDocument();
  });
});
