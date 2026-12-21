// A deliberately messy SVG (editor data, comments, long numbers, empty groups) so "Try a sample" shows real savings.
export function sampleSvg() {
  const dots = Array.from({ length: 6 }, (_, i) => {
    const x = 60 + i * 72.123456789;
    return `    <circle id="dot-${i}" cx="${x}" cy="248.987654321" r="14.000000001" style="fill:#e5322d;fill-opacity:1;stroke:none"/>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!-- Created with a vector editor -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" width="512.000000" height="320.000000" viewBox="0 0 512 320" version="1.1" inkscape:version="1.3">
  <metadata id="metadata1"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description about="sample"/></rdf:RDF></metadata>
  <sodipodi:namedview id="base" pagecolor="#ffffff" bordercolor="#666666" borderopacity="1.0" inkscape:zoom="0.7" inkscape:cx="256" inkscape:cy="160"/>
  <defs id="defs1"/>
  <g id="layer1" inkscape:label="Layer 1" inkscape:groupmode="layer">
    <!-- background -->
    <rect id="background" x="0.000000" y="0.000000" width="512.000000" height="320.000000" style="fill:#f6e7d3;fill-opacity:1;stroke:none"/>
    <path id="hill" d="M 0.000000,240.000000 C 120.123456789,120.000000 240.987654321,150.000000 340.000000,230.000000 L 512.000000,260.000000 L 512.000000,320.000000 L 0.000000,320.000000 Z" style="fill:#6b4e71;fill-opacity:1;stroke:none"/>
    <circle id="sun" cx="390.000000" cy="90.000000" r="52.000000" style="fill:#e5322d;fill-opacity:1;stroke:none"/>
    <g id="empty-group"/>
    <g id="dots" inkscape:label="Dots">
${dots}
    </g>
  </g>
</svg>
`;
}
