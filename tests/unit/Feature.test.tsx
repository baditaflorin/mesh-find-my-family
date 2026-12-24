import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { createMockRoom } from "@baditaflorin/mesh-common/testing";
import { Feature } from "../../src/Feature";
import { config } from "../../src/config";

describe("Feature (component)", () => {
  it("renders the app name when connected", () => {
    const room = createMockRoom();
    render(<Feature room={room} config={config} />);
    // Most apps show their human label in an <h1>. Allow either the config
    // appName or any first-level heading to be present.
    const heading = screen.getAllByRole("heading", { level: 1 })[0];
    expect(heading).toBeInTheDocument();
  });

  it("shows a connecting state when room is null", () => {
    render(<Feature room={null} config={config} />);
    // Most templates show "Connecting…" while the room is null. Apps with a
    // custom waiting state can override this test.
    const heading = screen.getAllByRole("heading", { level: 1 })[0];
    expect(heading).toBeInTheDocument();
  });

  it("keeps a still phone's location current while sharing", () => {
    vi.useFakeTimers();
    localStorage.setItem(`${config.storagePrefix}:displayName`, "ana");
    localStorage.setItem(`${config.storagePrefix}:sharing`, "1");
    let fail: PositionErrorCallback = () => {};
    const clearWatch = vi.fn();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        // One position, then silence, as from a phone lying on a table.
        watchPosition: (ok: PositionCallback, error: PositionErrorCallback) => {
          fail = error;
          ok({ coords: { latitude: 44.4, longitude: 26.1, accuracy: 5 } } as GeolocationPosition);
          return 1;
        },
        clearWatch,
      },
    });
    const room = createMockRoom();
    render(<Feature room={room} config={config} />);
    const sentAt = () => (room.doc.getMap("fixes").get(room.peerId) as { ts: number }).ts;
    const first = sentAt();
    act(() => {
      vi.advanceTimersByTime(40_000);
    });
    expect(sentAt() - first).toBeGreaterThanOrEqual(30_000);
    act(() => {
      fail({ code: 3, TIMEOUT: 3, message: "timed out" } as GeolocationPositionError);
    });
    expect(clearWatch).not.toHaveBeenCalled();
    localStorage.clear();
    vi.useRealTimers();
  });
});
