import React, { useEffect, useRef } from 'react';

interface ConfettiCelebrationProps {
  active: boolean;
  onComplete?: () => void;
  intensity?: 'full' | 'mini';
}

export const ConfettiCelebration: React.FC<ConfettiCelebrationProps> = ({ active, onComplete, intensity = 'full' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const colors = [
      '#10b981', // primary green
      '#8b5cf6', // accent purple
      '#3b82f6', // blue
      '#f59e0b', // amber
      '#ec4899', // pink
      '#ef4444', // red
      '#14b8a6', // teal
      '#eab308'  // gold
    ];

    class Particle {
      x: number;
      y: number;
      size: number;
      color: string;
      speedX: number;
      speedY: number;
      gravity: number;
      rotation: number;
      rotationSpeed: number;
      opacity: number;
      decay: number;
      shape: 'circle' | 'square' | 'star';

      constructor() {
        this.x = canvas!.width / 2 + (Math.random() - 0.5) * 60;
        this.y = canvas!.height + 20;
        this.size = intensity === 'mini' ? Math.random() * 5 + 4 : Math.random() * 8 + 6;
        this.color = colors[Math.floor(Math.random() * colors.length)];

        // Shoot upwards and outwards
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
        const speed = intensity === 'mini' ? Math.random() * 8 + 5 : Math.random() * 14 + 11;
        this.speedX = Math.cos(angle) * speed;
        this.speedY = Math.sin(angle) * speed;

        this.gravity = 0.28;
        this.rotation = Math.random() * 360;
        this.rotationSpeed = (Math.random() - 0.5) * 6;
        this.opacity = 1;
        this.decay = intensity === 'mini' ? Math.random() * 0.022 + 0.015 : Math.random() * 0.012 + 0.007;

        const shapes = ['circle', 'square', 'star'] as const;
        this.shape = shapes[Math.floor(Math.random() * shapes.length)];
      }

      update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.speedY += this.gravity;
        this.rotation += this.rotationSpeed;
        this.opacity -= this.decay;
      }

      draw(c: CanvasRenderingContext2D) {
        c.save();
        c.translate(this.x, this.y);
        c.rotate((this.rotation * Math.PI) / 180);
        c.globalAlpha = this.opacity;
        c.fillStyle = this.color;
        c.strokeStyle = this.color;
        c.lineWidth = 1;

        if (this.shape === 'circle') {
          c.beginPath();
          c.arc(0, 0, this.size / 2, 0, Math.PI * 2);
          c.fill();
        } else if (this.shape === 'square') {
          c.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
        } else if (this.shape === 'star') {
          c.beginPath();
          for (let i = 0; i < 5; i++) {
            c.lineTo(
              Math.cos(((18 + i * 72) * Math.PI) / 180) * (this.size / 2),
              Math.sin(((18 + i * 72) * Math.PI) / 180) * (this.size / 2)
            );
            c.lineTo(
              Math.cos(((54 + i * 72) * Math.PI) / 180) * (this.size / 4),
              Math.sin(((54 + i * 72) * Math.PI) / 180) * (this.size / 4)
            );
          }
          c.closePath();
          c.fill();
        }
        c.restore();
      }
    }

    const particles: Particle[] = [];

    // Spawn burst
    const count = intensity === 'mini' ? 35 : 150;
    for (let i = 0; i < count; i++) {
      particles.push(new Particle());
    }

    // Spawn a second wave (only for full)
    let timeoutId: any = null;
    if (intensity !== 'mini') {
      timeoutId = setTimeout(() => {
        for (let i = 0; i < 75; i++) {
          particles.push(new Particle());
        }
      }, 250);
    }

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.update();
        p.draw(ctx);

        if (p.opacity <= 0 || p.y > canvas.height + 50) {
          particles.splice(i, 1);
        }
      }

      if (particles.length > 0) {
        animationFrameId = requestAnimationFrame(animate);
      } else {
        if (onComplete) onComplete();
      }
    };

    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationFrameId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [active, onComplete, intensity]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 99999
      }}
    />
  );
};
