import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// findBy* and waitFor default to 1 s, which a lazily imported view cannot always meet when the machine is busy (CI,
// a parallel test run). 5 s costs nothing when things are fast: the wait ends as soon as the element shows up.
configure({ asyncUtilTimeout: 5000 });
