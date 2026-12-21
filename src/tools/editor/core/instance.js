import { Editor } from "./editor.js";

/** One editor for the whole page session, so switching to another tool and back keeps the open image. */
export const editor = new Editor();
