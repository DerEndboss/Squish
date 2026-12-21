import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import { applyUpdate, isIos, promptInstall, usePwa } from "../shared/pwa.js";
import Button, { IconButton } from "../ui/Button.jsx";
import Icon, { Svg } from "../ui/Icon.jsx";
import useDismiss from "./useDismiss.js";

function ShareSteps() {
  return (
    <div className="install-pop" role="dialog" aria-label={tr("Install Squish")}>
      <p className="install-pop-title">{tr("Install Squish")}</p>
      <p className="install-pop-text">
        <Svg size={20} className="install-share">
          <path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2" />
        </Svg>
        <span>{tr("Tap Share, then Add to Home Screen.")}</span>
      </p>
      <p className="install-pop-note">{tr("Then it opens like an app and works offline.")}</p>
    </div>
  );
}

/** The "a new version is ready" toast. Mounted once, by the frame. */
export function UpdateToast() {
  useLang();
  const [dismissed, setDismissed] = useState(false);
  const { updateReady } = usePwa();
  if (!updateReady || dismissed) return null;
  return createPortal(
    <div className="toast" role="status">
      <p>{tr("A new version is ready.")}</p>
      <Button variant="secondary" size="sm" onClick={applyUpdate}>
        {tr("Reload")}
      </Button>
      <IconButton icon="x" label={tr("Later")} onClick={() => setDismissed(true)} />
    </div>,
    document.body,
  );
}

/** A sidebar row: the browser's install prompt where it exists, Share-sheet guidance on iOS, nothing elsewhere. */
export default function InstallButton() {
  useLang();
  const { canInstall, installed } = usePwa();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const ios = isIos();
  useDismiss(open, () => setOpen(false), box);
  if (installed || !(canInstall || ios)) return null;
  return (
    <span className="install" ref={box}>
      <button
        type="button"
        className="nav-item"
        data-tip={tr("Install app")}
        data-tip-pos="right"
        aria-expanded={ios && !canInstall ? open : undefined}
        onClick={() => (canInstall ? promptInstall() : setOpen((v) => !v))}
      >
        <Icon name="install" size={18} />
        <span className="nav-label">{tr("Install app")}</span>
      </button>
      {open && !canInstall && <ShareSteps />}
    </span>
  );
}
