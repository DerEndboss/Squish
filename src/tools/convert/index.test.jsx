import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commandsFor } from "../../app/commands.js";
import { SlotsProvider } from "../../app/slots.jsx";
import { useSlots } from "../../app/slotsContext.js";
import { sendTo, takePending } from "../../shared/handoff.js";
import Tool from "./index.jsx";
import { createConvertStore } from "./store.js";
import { SETTINGS_KEY } from "./settings.js";

const png = (name = "photo.png", size = 40_000) => new File([new Uint8Array(size)], name, { type: "image/png" });

function fakePool(answer) {
  const calls = [];
  return {
    calls,
    run: vi.fn(async (file, options) => {
      calls.push({ file, options });
      await new Promise((r) => setTimeout(r, 5));
      return answer(file, options);
    }),
    dispose: vi.fn(),
  };
}

const webp = (bytes = 10_000, extra = {}) => ({
  bytes: new Uint8Array(bytes),
  formatId: "webp",
  kept: false,
  width: 800,
  height: 600,
  outWidth: 800,
  outHeight: 600,
  value: null,
  targetMiss: false,
  thumb: new Blob(["t"]),
  ...extra,
});

let pool;
let store;

function mount(answer = () => webp(), extra = {}) {
  pool = fakePool(answer);
  store = createConvertStore({ pool, ...extra, makeUrl: () => "blob:thumb", revokeUrl: () => {} });
  return render(<Tool store={store} />);
}

const choose = (...files) => fireEvent.change(screen.getByTestId("file-input"), { target: { files } });
const bodyRows = () => screen.getAllByRole("row").slice(1); // the first row is the header
const primary = () => document.querySelector(".btn-primary");

beforeEach(() => {
  localStorage.clear();
  globalThis.matchMedia = (query) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} });
});

afterEach(() => {
  cleanup();
  delete globalThis.matchMedia;
});

describe("Convert, empty state", () => {
  it("is a calm drop target: what Convert does, the formats it opens, the open button and the hints", () => {
    mount();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    // the top bar already names the tool, so the page has no heading that repeats it
    expect(screen.queryByRole("heading", { name: "Convert images" })).toBeNull();
    expect(screen.getByRole("region", { name: "Convert images" })).toBeInTheDocument();
    expect(screen.getByText(/shrink them to a target file size/)).toBeInTheDocument();
    expect(screen.getByText("Opens JPEG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open images" })).toBeInTheDocument();
    expect(screen.getByText("Paste with Ctrl+V")).toBeInTheDocument();
    expect(screen.getByText("Location and camera details are always removed.")).toBeInTheDocument();
    expect(primary()).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("opens the file picker from the button and from Ctrl+O", async () => {
    mount();
    const click = vi.spyOn(screen.getByTestId("file-input"), "click");
    await userEvent.click(screen.getByRole("button", { name: "Open images" }));
    expect(click).toHaveBeenCalledTimes(1);
    const event = new KeyboardEvent("keydown", { key: "o", ctrlKey: true, cancelable: true });
    window.dispatchEvent(event);
    expect(click).toHaveBeenCalledTimes(2);
    expect(event.defaultPrevented).toBe(true);
  });

  it("shows the settings as Output, Size and Metadata sections with only the controls that matter", async () => {
    mount();
    for (const name of ["Output", "Size", "Metadata"]) expect(screen.getByRole("region", { name })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Format" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "WebP" }));
    expect(screen.queryByRole("radiogroup", { name: "PNG" })).toBeNull();
    expect(screen.getByRole("slider", { name: "Quality" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "PNG" }));
    expect(screen.queryByRole("slider", { name: "Quality" })).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "PNG" })).toBeInTheDocument();
  });

  it("offers the longest side as a select with a custom value, and a target size with a unit", async () => {
    mount();
    const side = screen.getByRole("combobox", { name: "Longest side" });
    expect(within(side).getAllByRole("option").map((o) => o.textContent)).toEqual(["Original", "3840 px", "2560 px", "1920 px", "1280 px", "800 px", "512 px", "Custom…"]);
    await userEvent.selectOptions(side, "custom");
    expect(screen.getByRole("spinbutton", { name: "Pixels" })).toHaveValue(1600);
    await userEvent.click(screen.getByRole("switch", { name: /Target file size/ }));
    expect(screen.getByRole("spinbutton", { name: "Largest file size" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Unit" })).toBeInTheDocument();
  });

  it("saves the options under the versioned key", async () => {
    mount();
    await userEvent.click(screen.getByRole("radio", { name: "AVIF" }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)).format).toBe("avif"));
  });
});

describe("Convert, with a mocked engine", () => {
  it("converts a picked file into a table row, a summary strip and the actions", async () => {
    mount();
    choose(png("holiday.png"));
    expect(await screen.findByRole("table", { name: "Images" })).toBeInTheDocument();
    const [row] = await waitFor(() => {
      const rows = bodyRows();
      expect(within(rows[0]).getByText("holiday.webp")).toBeInTheDocument();
      return rows;
    });
    expect(within(row).getByText("PNG")).toBeInTheDocument();
    expect(within(row).getByText("WebP")).toBeInTheDocument();
    const [original, result] = row.querySelectorAll(".cv-cell-num");
    expect(original).toHaveTextContent("40.0 kB");
    expect(result).toHaveTextContent("10.0 kB");
    expect(within(row).getByRole("img", { name: "40.0 kB to 10.0 kB" })).toBeInTheDocument(); // the weight bar
    expect(within(row).getByText("−75%")).toBeInTheDocument();
    for (const name of ["Compare", "Download", "Edit", "Trace to SVG"]) expect(within(row).getByRole("button", { name })).toBeEnabled();
    const summary = screen.getByRole("region", { name: "Summary" });
    expect(within(summary).getByRole("img", { name: "All images: 40.0 kB to 10.0 kB" })).toBeInTheDocument();
    expect(within(summary).getByRole("status")).toHaveTextContent("1 image is ready.");
  });

  it("switches the primary action from Download to Download all (.zip) with the second file", async () => {
    mount();
    choose(png("one.png"));
    await screen.findByText("one.webp");
    expect(primary()).toHaveTextContent(/^Download$/);
    expect(primary()).toBeEnabled();
    choose(png("two.png"));
    await waitFor(() => expect(bodyRows()).toHaveLength(2));
    await waitFor(() => expect(primary()).toHaveTextContent("Download all (.zip)"));
    await waitFor(() => expect(primary()).toBeEnabled());
  });

  it("disables the primary action while the work runs and counts how many are done", async () => {
    mount();
    choose(png("a.png"), png("b.png"));
    const summary = screen.getByRole("region", { name: "Summary" });
    expect(within(summary).getByText("0 of 2 done")).toBeInTheDocument();
    expect(primary()).toBeDisabled();
    await waitFor(() => expect(within(summary).getByRole("status")).toHaveTextContent("2 images are ready."));
    expect(primary()).toBeEnabled();
  });

  it("re-runs the files when a setting changes, with the new options", async () => {
    mount();
    choose(png());
    await screen.findByText("photo.webp");
    expect(pool.calls[0].options).toMatchObject({ format: "keep", quality: 80 });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Longest side" }), "1280");
    await waitFor(() => expect(pool.calls.length).toBe(2), { timeout: 2000 });
    expect(pool.calls[1].options.maxSide).toBe(1280);
  });

  it("says plainly when the target size could not be reached", async () => {
    mount(() => webp(30_000, { targetMiss: true }));
    choose(png());
    expect(await screen.findByText(/Could not reach/)).toBeInTheDocument();
  });

  it("shows a per-row error without breaking the other rows", async () => {
    mount((file) => {
      if (file.name === "bad.png") throw new Error("The source image could not be decoded.");
      return webp();
    });
    choose(png("bad.png"), png("good.png"));
    expect(await screen.findByRole("alert")).toHaveTextContent("This file could not be opened");
    expect(await screen.findByText("good.webp")).toBeInTheDocument();
    const failed = bodyRows().find((r) => within(r).queryByText("bad.png"));
    expect(within(failed).queryByRole("button", { name: "Download" })).toBeNull();
    expect(within(failed).getByRole("button", { name: "Remove bad.png" })).toBeInTheDocument();
  });

  it("does not claim to be working when every file failed", async () => {
    mount(() => {
      throw new Error("The source image could not be decoded.");
    });
    choose(png("bad.png"), png("worse.png"));
    const summary = screen.getByRole("region", { name: "Summary" });
    await waitFor(() => expect(within(summary).getAllByText("Nothing could be converted")).toHaveLength(2)); // headline + live region
    expect(within(summary).getByRole("status")).toHaveTextContent("Nothing could be converted");
    expect(within(summary).queryByText(/of 2 done/)).toBeNull();
    expect(within(summary).queryByRole("img")).toBeNull();
    expect(within(summary).getByText("2 files could not be converted")).toBeInTheDocument();
    expect(primary()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Clear" })).toBeEnabled();
  });

  it("says when an animation was cut down to its first frame", async () => {
    mount(() => webp(10_000, { animationLost: true }));
    choose(png("anim.png"));
    expect(await screen.findByText("Animation is not kept: only the first frame is converted.")).toBeInTheDocument();
  });

  it("explains that an SVG was drawn to pixels and shows no saved percent for it", async () => {
    mount(() => webp(10_000, { formatId: "png" }), { prepare: async (file) => ({ source: file, keepFormat: "" }) });
    choose(new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" }));
    expect(await screen.findByText(/drawn to pixels/)).toBeInTheDocument();
    expect(within(bodyRows()[0]).queryByRole("img")).toBeNull();
    expect(within(bodyRows()[0]).getByText("SVG")).toBeInTheDocument();
  });

  it("offers an SVG the SVG tool as the SVG it is, not the PNG it was drawn to", async () => {
    mount(() => webp(10_000, { formatId: "png" }), { prepare: async () => ({ source: new File(["png"], "logo.png", { type: "image/png" }), keepFormat: "" }) });
    choose(new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" }));
    await screen.findByText("logo.png");
    const row = bodyRows()[0];
    expect(within(row).queryByRole("button", { name: "Trace to SVG" })).toBeNull();
    await userEvent.click(within(row).getByRole("button", { name: "Optimize" }));
    expect(takePending("svg").map((f) => f.name)).toEqual(["logo.svg"]);
  });

  it("hands a picture to the editor", async () => {
    mount();
    choose(png("edit-me.png"));
    await screen.findByText("edit-me.webp");
    await userEvent.click(within(bodyRows()[0]).getByRole("button", { name: "Edit" }));
    expect(takePending("edit").map((f) => f.name)).toEqual(["edit-me.png"]);
  });

  it("tells which files Keep cannot leave as they are", async () => {
    mount();
    expect(screen.queryByText(/cannot stay as they are/)).toBeNull();
    choose(new File([new Uint8Array(100)], "anim.gif", { type: "image/gif" }));
    expect(await screen.findByText(/cannot stay as they are/)).toBeInTheDocument();
  });

  it("keeps the end of a long file name visible", async () => {
    mount();
    const long = "photo_with_a_fairly_long_filename_number_17.png";
    choose(png(long));
    const name = await waitFor(() => {
      const el = document.querySelector(".row-name");
      expect(el.textContent).toBe("photo_with_a_fairly_long_filename_number_17.webp");
      return el;
    });
    expect(name.querySelector(".row-name-tail").textContent).toMatch(/17\.webp$/);
  });

  it("names the top bar after the one file and counts the images with a second", async () => {
    const Probe = () => <p data-testid="title">{useSlots().file}</p>;
    pool = fakePool(() => webp());
    store = createConvertStore({ pool, makeUrl: () => "blob:thumb", revokeUrl: () => {} });
    render(
      <SlotsProvider>
        <Probe />
        <Tool store={store} />
      </SlotsProvider>,
    );
    choose(png("solo.png"));
    await waitFor(() => expect(screen.getByTestId("title")).toHaveTextContent("solo.webp"));
    choose(png("duo.png"));
    await waitFor(() => expect(screen.getByTestId("title")).toHaveTextContent("2 images"));
  });

  it("removes a row and goes back to the empty state with Clear", async () => {
    mount();
    choose(png("a.png"), png("b.png"));
    await waitFor(() => expect(primary()).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Remove a.png" }));
    expect(bodyRows()).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("button", { name: "Open images" })).toBeInTheDocument();
  });

  it("downloads everything with Ctrl+S once there are results, and leaves Ctrl+S alone before", async () => {
    mount();
    const early = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, cancelable: true });
    window.dispatchEvent(early);
    expect(early.defaultPrevented).toBe(false);
    choose(png("save.png"));
    await screen.findByText("save.webp");
    await waitFor(() => expect(primary()).toBeEnabled());
    const save = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const event = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await waitFor(() => expect(save).toHaveBeenCalled());
    save.mockRestore();
  });

  it("keeps the list when the tool is unmounted and mounted again", async () => {
    const view = mount();
    choose(png("keep.png"));
    await screen.findByText("keep.webp");
    view.unmount();
    render(<Tool store={store} />);
    expect(screen.getByText("keep.webp")).toBeInTheDocument();
    await act(async () => {});
  });

  it("takes files that another tool sent, before and after it opened", async () => {
    sendTo("convert", [png("from-edit.png")]);
    mount();
    expect(await screen.findByText("from-edit.webp")).toBeInTheDocument();
    act(() => sendTo("convert", [png("later.png")]));
    expect(await screen.findByText("later.webp")).toBeInTheDocument();
  });

  it("offers its actions to the command palette while it is open and takes them back when it closes", async () => {
    const view = mount();
    expect(commandsFor("convert").map((c) => c.id)).toEqual(["open"]);
    choose(png("pal.png"));
    await screen.findByText("pal.webp");
    await waitFor(() => expect(commandsFor("convert").map((c) => c.id)).toEqual(["open", "convert.download", "convert.clear"]));
    view.unmount();
    expect(commandsFor("convert")).toEqual([]);
  });
});
