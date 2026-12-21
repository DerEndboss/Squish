// jsdom has no modal dialog behaviour: gives <dialog> the two methods the shell uses (tests only).
export function mockDialog() {
  const proto = HTMLDialogElement.prototype;
  proto.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  proto.close = function close() {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}
