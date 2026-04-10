import React, { useEffect, useRef } from 'react';

const HeroBackground3D: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let w = 0, h = 0;
    let particles: { x: number; y: number; z: number; vx: number; vy: number; size: number; opacity: number; color: string }[] = [];
    let orbs: { x: number; y: number; radius: number; color: string; phase: number; speed: number }[] = [];
    let cubes: { x: number; y: number; z: number; size: number; rotX: number; rotY: number; rotSpeed: number; color: string; opacity: number }[] = [];

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      w = parent.offsetWidth || window.innerWidth;
      h = parent.offsetHeight || window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const colors = [
      '99, 102, 241',   // indigo
      '59, 130, 246',   // blue
      '139, 92, 246',   // violet
      '14, 165, 233',   // sky
      '168, 85, 247',   // purple
    ];

    const init = () => {
      resize();

      particles = Array.from({ length: 120 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: Math.random() * 3 + 0.5,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 2.5 + 0.5,
        opacity: Math.random() * 0.6 + 0.1,
        color: colors[Math.floor(Math.random() * colors.length)],
      }));

      orbs = [
        { x: w * 0.15, y: h * 0.25, radius: 220, color: '99, 102, 241', phase: 0, speed: 0.004 },
        { x: w * 0.8, y: h * 0.65, radius: 180, color: '139, 92, 246', phase: 2, speed: 0.006 },
        { x: w * 0.5, y: h * 0.1, radius: 140, color: '59, 130, 246', phase: 4, speed: 0.003 },
        { x: w * 0.9, y: h * 0.2, radius: 110, color: '14, 165, 233', phase: 1, speed: 0.005 },
        { x: w * 0.3, y: h * 0.8, radius: 160, color: '168, 85, 247', phase: 3, speed: 0.004 },
      ];

      cubes = Array.from({ length: 8 }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: Math.random() * 2 + 1,
        size: Math.random() * 30 + 20,
        rotX: Math.random() * Math.PI * 2,
        rotY: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() * 0.01 + 0.005) * (i % 2 === 0 ? 1 : -1),
        color: colors[i % colors.length],
        opacity: Math.random() * 0.12 + 0.04,
      }));
    };

    // Project a 3D wireframe cube
    const drawWireframeCube = (cx: number, cy: number, size: number, rotX: number, rotY: number, color: string, opacity: number) => {
      const vertices = [
        [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
        [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]
      ];
      const edges = [
        [0,1],[1,2],[2,3],[3,0],
        [4,5],[5,6],[6,7],[7,4],
        [0,4],[1,5],[2,6],[3,7]
      ];

      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);

      const projected = vertices.map(([x, y, z]) => {
        // Rotate Y
        let nx = x * cosY - z * sinY;
        let nz = x * sinY + z * cosY;
        // Rotate X
        let ny = y * cosX - nz * sinX;
        nz = y * sinX + nz * cosX;

        const scale = size * (1 + nz * 0.15);
        return [cx + nx * scale, cy + ny * scale, nz];
      });

      edges.forEach(([a, b]) => {
        const depthFactor = (projected[a][2] + projected[b][2]) / 4 + 0.5;
        ctx.beginPath();
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
        ctx.strokeStyle = `rgba(${color}, ${opacity * depthFactor})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Draw vertices
      projected.forEach(([px, py, pz]) => {
        const depthFactor = pz / 4 + 0.5;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color}, ${opacity * depthFactor * 1.5})`;
        ctx.fill();
      });
    };

    // Draw a 3D rotating ring
    const drawRing = (cx: number, cy: number, radius: number, tilt: number, phase: number, color: string, opacity: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const angle = (i / 64) * Math.PI * 2;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius * Math.sin(tilt);
        const z = Math.cos(angle + phase) * 0.5 + 0.5;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${color}, ${opacity})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    let time = 0;
    const animate = () => {
      ctx.clearRect(0, 0, w, h);
      time += 1;

      // Gradient background overlay
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.3, 0, w * 0.5, h * 0.3, w * 0.8);
      bgGrad.addColorStop(0, 'rgba(99, 102, 241, 0.03)');
      bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Draw floating orbs with enhanced glow
      orbs.forEach((orb) => {
        const offsetX = Math.sin(time * orb.speed + orb.phase) * 40;
        const offsetY = Math.cos(time * orb.speed * 0.7 + orb.phase) * 30;
        const cx = orb.x + offsetX;
        const cy = orb.y + offsetY;
        const pulse = 1 + Math.sin(time * 0.015 + orb.phase) * 0.2;

        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, orb.radius * pulse);
        gradient.addColorStop(0, `rgba(${orb.color}, 0.15)`);
        gradient.addColorStop(0.4, `rgba(${orb.color}, 0.06)`);
        gradient.addColorStop(1, `rgba(${orb.color}, 0)`);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(cx, cy, orb.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw 3D wireframe cubes
      cubes.forEach((cube) => {
        cube.rotX += cube.rotSpeed;
        cube.rotY += cube.rotSpeed * 0.7;
        const floatX = Math.sin(time * 0.003 + cube.rotX) * 15;
        const floatY = Math.cos(time * 0.004 + cube.rotY) * 10;
        drawWireframeCube(
          cube.x + floatX, cube.y + floatY,
          cube.size, cube.rotX, cube.rotY,
          cube.color, cube.opacity
        );
      });

      // Draw 3D tilted rings
      drawRing(w * 0.25, h * 0.5, 120, 0.6 + Math.sin(time * 0.008) * 0.3, time * 0.01, '99, 102, 241', 0.08);
      drawRing(w * 0.7, h * 0.35, 90, 0.8 + Math.cos(time * 0.006) * 0.2, time * 0.015, '139, 92, 246', 0.06);
      drawRing(w * 0.5, h * 0.7, 70, 0.5 + Math.sin(time * 0.01) * 0.4, time * 0.012, '14, 165, 233', 0.07);

      // Draw particles with depth-based sizing
      particles.forEach((p, i) => {
        p.x += p.vx * p.z;
        p.y += p.vy * p.z;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        const depthSize = p.size * (p.z * 0.6);
        const depthOpacity = p.opacity * (p.z * 0.4);

        // Glow effect
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, depthSize * 3);
        glow.addColorStop(0, `rgba(${p.color}, ${depthOpacity * 0.5})`);
        glow.addColorStop(1, `rgba(${p.color}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, depthSize * 3, 0, Math.PI * 2);
        ctx.fill();

        // Core
        ctx.beginPath();
        ctx.arc(p.x, p.y, depthSize, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${depthOpacity})`;
        ctx.fill();

        // Connections
        for (let j = i + 1; j < particles.length; j++) {
          const dx = p.x - particles[j].x;
          const dy = p.y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 100) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(${p.color}, ${0.06 * (1 - dist / 100)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      });

      // Shooting stars
      if (time % 180 < 3) {
        const sx = Math.random() * w * 0.5;
        const sy = Math.random() * h * 0.3;
        const len = 80 + Math.random() * 60;
        const grad = ctx.createLinearGradient(sx, sy, sx + len, sy + len * 0.3);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + len, sy + len * 0.3);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      animationId = requestAnimationFrame(animate);
    };

    init();
    animate();
    window.addEventListener('resize', init);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', init);
    };
  }, []);

  return (
    <div className="absolute inset-0 -z-10 overflow-hidden" style={{ minHeight: '100%', minWidth: '100%' }}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ background: 'transparent' }} />
    </div>
  );
};

export default HeroBackground3D;
