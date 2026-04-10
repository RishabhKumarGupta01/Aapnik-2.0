import React, { useState, useEffect, useRef } from 'react';

interface IndiaMapSVGProps {
  stateAmounts: Record<string, number>;
  getColor: (amount: number) => string;
  onStateClick?: (stateName: string) => void;
}

// Map SVG id -> display name used in our app
const SVG_ID_TO_NAME: Record<string, string> = {
  an: 'Andaman & Nicobar Islands',
  ap: 'Andhra Pradesh',
  ar: 'Arunachal Pradesh',
  as: 'Assam',
  br: 'Bihar',
  ch: 'Chandigarh',
  ct: 'Chhattisgarh',
  dn: 'Dadra & Nagar Haveli and Daman & Diu',
  dd: 'Dadra & Nagar Haveli and Daman & Diu',
  dl: 'Delhi',
  ga: 'Goa',
  gj: 'Gujarat',
  hr: 'Haryana',
  hp: 'Himachal Pradesh',
  jk: 'Jammu & Kashmir',
  jh: 'Jharkhand',
  ka: 'Karnataka',
  kl: 'Kerala',
  mp: 'Madhya Pradesh',
  mh: 'Maharashtra',
  mn: 'Manipur',
  ml: 'Meghalaya',
  mz: 'Mizoram',
  nl: 'Nagaland',
  or: 'Odisha',
  py: 'Puducherry',
  pb: 'Punjab',
  rj: 'Rajasthan',
  sk: 'Sikkim',
  tn: 'Tamil Nadu',
  tg: 'Telangana',
  tr: 'Tripura',
  up: 'Uttar Pradesh',
  ut: 'Uttarakhand',
  wb: 'West Bengal',
  la: 'Ladakh',
  ld: 'Lakshadweep',
};

const IndiaMapSVG: React.FC<IndiaMapSVGProps> = ({ stateAmounts, getColor, onStateClick }) => {
  const [hoveredState, setHoveredState] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [svgPaths, setSvgPaths] = useState<{ id: string; name: string; d: string }[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Parse the SVG file to extract path data
    fetch(new URL('@/assets/india-map.svg', import.meta.url).href)
      .then(res => res.text())
      .then(text => {
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, 'image/svg+xml');
        const paths = doc.querySelectorAll('path');
        const extracted: { id: string; name: string; d: string }[] = [];
        paths.forEach(p => {
          const id = p.getAttribute('id') || '';
          const name = p.getAttribute('name') || '';
          const d = p.getAttribute('d') || '';
          if (id && d) {
            extracted.push({ id, name, d });
          }
        });
        setSvgPaths(extracted);
      });
  }, []);

  const getAmount = (stateName: string) => stateAmounts[stateName] || 0;

  const getDisplayName = (svgId: string, svgName: string): string => {
    return SVG_ID_TO_NAME[svgId] || svgName;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setTooltipPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top - 10,
      });
    }
  };

  const handleZoomIn = () => setZoom(z => Math.min(z + 0.3, 3));
  const handleZoomOut = () => {
    setZoom(z => {
      const next = Math.max(z - 0.3, 1);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div className="overflow-hidden rounded-lg" style={{ maxHeight: '420px' }}>
        <svg
          viewBox="0 0 612 696"
          className="w-full h-auto"
          style={{
            maxHeight: '420px',
            transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
            transformOrigin: 'center center',
            transition: 'transform 0.2s ease',
          }}
        >
          {svgPaths.map((state) => {
            const displayName = getDisplayName(state.id, state.name);
            const amount = getAmount(displayName);
            const isHovered = hoveredState === displayName;
            return (
              <path
                key={state.id}
                d={state.d}
                fill={getColor(amount)}
                stroke="hsl(var(--border))"
                strokeWidth={isHovered ? 1.5 : 0.5}
                strokeLinejoin="round"
                className="transition-all duration-200 cursor-pointer"
                style={{
                  opacity: isHovered ? 1 : 0.9,
                  filter: isHovered ? 'brightness(1.15) drop-shadow(0 0 3px rgba(0,0,0,0.3))' : 'none',
                }}
                onMouseEnter={() => setHoveredState(displayName)}
                onMouseLeave={() => setHoveredState(null)}
                onMouseMove={handleMouseMove}
                onClick={() => onStateClick?.(displayName)}
              />
            );
          })}
        </svg>
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-3 left-3 flex flex-col gap-1">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 rounded-md bg-card border border-border text-foreground flex items-center justify-center text-lg font-medium hover:bg-muted transition-colors shadow-sm"
        >
          +
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 rounded-md bg-card border border-border text-foreground flex items-center justify-center text-lg font-medium hover:bg-muted transition-colors shadow-sm"
        >
          −
        </button>
      </div>

      {hoveredState && (
        <div
          className="absolute pointer-events-none bg-popover text-popover-foreground border border-border rounded-lg px-3 py-2 shadow-lg text-xs z-50"
          style={{
            left: tooltipPos.x,
            top: tooltipPos.y,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <p className="font-semibold">{hoveredState}</p>
          <p className="text-muted-foreground">
            ₹{getAmount(hoveredState).toLocaleString('en-IN')}
          </p>
        </div>
      )}
    </div>
  );
};

export default IndiaMapSVG;
