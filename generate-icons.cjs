const fs = require('fs');

// Generate a simple SVG-based PNG icon as base64
// Create a simple chart icon as SVG then convert inline
function createSVGIcon(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1E40AF"/>
      <stop offset="100%" style="stop-color:#06B6D4"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${size * 0.22}" fill="url(#bg)"/>
  <polyline points="${size*0.2},${size*0.7} ${size*0.35},${size*0.45} ${size*0.5},${size*0.55} ${size*0.65},${size*0.3} ${size*0.8},${size*0.4}" 
    fill="none" stroke="white" stroke-width="${size*0.055}" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${size*0.2}" cy="${size*0.7}" r="${size*0.04}" fill="white"/>
  <circle cx="${size*0.5}" cy="${size*0.55}" r="${size*0.04}" fill="white"/>
  <circle cx="${size*0.8}" cy="${size*0.4}" r="${size*0.04}" fill="white"/>
</svg>`;
}

fs.writeFileSync('./public/icons/icon-192.svg', createSVGIcon(192));
fs.writeFileSync('./public/icons/icon-512.svg', createSVGIcon(512));

// Create minimal PNG using raw binary (1x1 purple pixel as placeholder)
// We'll use the SVG as the icon and convert with a simple approach
// For now, copy SVG as the main icon ref (modern browsers support SVG manifests)
console.log('SVG icons created');
