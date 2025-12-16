import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  isConnected: boolean;
  inputVolume: number;
  outputVolume: number;
}

export const Visualizer: React.FC<VisualizerProps> = ({ isConnected, inputVolume, outputVolume }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size for high DPI
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    let phase = 0;

    const render = () => {
      // Clear
      ctx.clearRect(0, 0, rect.width, rect.height);
      
      if (!isConnected) {
        // Idle state: Slow breathing circle
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const radius = 40 + Math.sin(Date.now() / 1000) * 5;
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(99, 102, 241, 0.2)'; // Indigo 500 low opacity
        ctx.fill();
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        // Active state: Dynamic waveform or orb
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        
        // Use the higher of input or output volume to drive animation
        const activeVol = Math.max(inputVolume, outputVolume);
        const baseRadius = 50;
        const dynamicRadius = baseRadius + (activeVol * 50);

        // Glow
        const gradient = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.5, centerX, centerY, dynamicRadius * 1.5);
        if (outputVolume > 0.1) {
            // Speaking: Cyan/Blue
            gradient.addColorStop(0, 'rgba(34, 211, 238, 0.8)');
            gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
        } else {
            // Listening: Purple/Pink
            gradient.addColorStop(0, 'rgba(168, 85, 247, 0.8)');
            gradient.addColorStop(1, 'rgba(236, 72, 153, 0)');
        }

        ctx.beginPath();
        ctx.arc(centerX, centerY, dynamicRadius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Rings
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(centerX, centerY, dynamicRadius * 0.8, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(centerX, centerY, dynamicRadius * 1.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isConnected, inputVolume, outputVolume]);

  return (
    <canvas 
      ref={canvasRef} 
      className="w-full h-full max-w-[400px] max-h-[400px]"
      style={{ width: '100%', height: '100%' }}
    />
  );
};