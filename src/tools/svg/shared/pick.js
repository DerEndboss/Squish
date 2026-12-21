/** Opens the browser's file picker from code (the palette has no button to click) and hands the first file to `onFile`.
 *  The input lives in the page until the picker closes, because some browsers drop a detached input's choice. */
export function pickFile(accept, onFile) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.hidden = true;
  const done = () => input.remove();
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    done();
    if (file) onFile(file);
  });
  input.addEventListener("cancel", done);
  document.body.append(input);
  input.click();
}
