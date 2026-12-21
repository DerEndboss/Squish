import { useState } from "react";
import { tr } from "../../i18n/core.js";
import Button from "../../ui/Button.jsx";

/** The one primary action; it owns the zipping state so a second click while the zip is made does nothing. */
export default function DownloadButton({ single, ready, onDownload }) {
  const [zipping, setZipping] = useState(false);
  const save = async () => {
    setZipping(true);
    try {
      await onDownload();
    } finally {
      setZipping(false);
    }
  };
  return (
    <Button variant="primary" className="cv-download" icon={single ? "download" : "zip"} disabled={!ready || zipping} aria-busy={zipping || undefined} onClick={save}>
      {single ? tr("Download") : tr("Download all (.zip)")}
    </Button>
  );
}
