// A demo picture drawn in code, so the first visit has something to trace without any file.
export async function makeSample() {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 540;
  const g = canvas.getContext("2d");
  g.fillStyle = "#f6e7d3";
  g.fillRect(0, 0, 720, 540);
  g.fillStyle = "#e5322d";
  g.beginPath();
  g.arc(480, 190, 96, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f2a65a";
  g.beginPath();
  g.arc(480, 190, 54, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#6b4e71";
  g.beginPath();
  g.moveTo(0, 400);
  g.bezierCurveTo(120, 250, 240, 280, 340, 360);
  g.bezierCurveTo(430, 300, 560, 300, 720, 410);
  g.lineTo(720, 540);
  g.lineTo(0, 540);
  g.fill();
  g.fillStyle = "#2f2a3a";
  g.beginPath();
  g.moveTo(0, 470);
  g.bezierCurveTo(160, 400, 300, 450, 420, 440);
  g.bezierCurveTo(540, 430, 640, 450, 720, 480);
  g.lineTo(720, 540);
  g.lineTo(0, 540);
  g.fill();
  g.fillStyle = "#fffaf2";
  for (const [x, y, r] of [[140, 130, 34], [178, 118, 42], [222, 132, 30], [176, 140, 36]]) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("sample"))), "image/png"));
  return new File([blob], "sample.png", { type: "image/png" });
}
