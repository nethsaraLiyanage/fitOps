import "@testing-library/jest-dom";

// jsdom has no ResizeObserver; recharts' ResponsiveContainer needs one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// Tests never reach a real server. Without this, anything not mocked went to http://localhost:4000 — a running dev
// API answered the fake token with 401 and signed the test user out halfway through the suite.
globalThis.fetch = async (input: RequestInfo | URL) => {
  throw new TypeError(`Network access is disabled in tests (${String(input)}); mock the API module instead.`);
};

// jsdom has no scrollIntoView; cmdk calls it to keep the highlighted result visible.
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
