// Shared 24px outline icons; geometry only, no external runtime dependency.
const ICONS = {
 grid:['M3 3h7v7H3z','M14 3h7v7h-7z','M3 14h7v7H3z','M14 14h7v7h-7z'], building:['M4 21V3h12v18','M16 9h4v12','M8 7h4','M8 11h4','M8 15h4','M2 21h20'], calendar:['M3 5h18v16H3z','M7 3v4','M17 3v4','M3 11h18'], wallet:['M3 5h17v16H3z','M3 5V3h15v2','M15 11h6v5h-6z'], shield:['M12 2l9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Z','M8 12l3 3 5-6'], file:['M4 3h10l6 6v12H4z','M14 3v6h6','M8 13h8','M8 17h6'], arrow:['M5 12h14','M13 6l6 6-6 6'], close:['M6 6l12 12','M18 6 6 18'], download:['M12 3v12','M7 10l5 5 5-5','M3 16v5h18v-5'], clock:['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20','M12 6v6l4 2'],

 users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2','M16 3a4 4 0 0 1 0 8','M22 21v-2a4 4 0 0 0-3-3.87','M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
 plus: ['M12 5v14','M5 12h14'], gift: ['M3 8h18v4H3z','M5 12v9h14v-9','M12 8v13','M12 8H7.5A2.5 2.5 0 1 1 10 5.5L12 8Z','M12 8h4.5A2.5 2.5 0 1 0 14 5.5L12 8Z'],
 bag: ['M5 3h14l2 5v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8l2-5Z','M3 8h18','M8 12a4 4 0 0 0 8 0'],
 message: ['M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z'],
 settings: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8','M9 3h6l.5 3 2 1 2.5-1 2 4-2 2v2l2 2-2 4-2.5-1-2 1-.5 2H9l-.5-2-2-1L4 20l-2-4 2-2v-2l-2-2 2-4 2.5 1 2-1L9 3Z'],
 bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9','M10 21h4'],
 eyeoff: ['M3 3l18 18','M10.6 10.6a2 2 0 0 0 2.8 2.8','M9.9 5.2A11 11 0 0 1 12 5c7 0 10 7 10 7a15 15 0 0 1-4 4.8','M6.6 6.6A18 18 0 0 0 2 12s3 7 10 7a11 11 0 0 0 5.4-1.4'],
 sliders: ['M4 6h7m4 0h5','M4 12h2m4 0h10','M4 18h10m4 0h2','M11 3v6','M6 9v6','M14 15v6'],
 image: ['M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z','M3 16l5-5 4 4 4-6 5 7','M9 7h.01'],
 search: ['M21 21l-5-5','M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],
 chevron: ['M6 9l6 6 6-6'], check: ['M5 12l4 4L19 6'], play: ['M8 5l12 7-12 7V5Z'],
 panel: ['M3 3h18v18H3z','M9 3v18'], help: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20','M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4','M12 17h.01'],
 chat: ['M6 3h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H9l-6 3V6a3 3 0 0 1 3-3Z','M8 8h8','M8 12h6']
};
function icon(name, size = 16) {
 const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
 for (const [k,v] of Object.entries({viewBox:'0 0 24 24',width:size,height:size,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'icon'})) svg.setAttribute(k,v);
 for (const d of ICONS[name] || []) { const path = document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path); }
 return svg;
}
