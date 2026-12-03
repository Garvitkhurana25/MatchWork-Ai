import { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut, Loader2 } from 'lucide-react';

const OUTPUT_SIZE = 400; // final photo is 400 x 400 pixels

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export default function PhotoCropModal({ imageSrc, onCancel, onSave, saving }) {
  const [frameSize, setFrameSize] = useState(280);
  const [natural, setNatural] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);
  const imageRef = useRef(null);

  useEffect(() => {
    const updateSize = () => setFrameSize(window.innerWidth < 400 ? 240 : 280);
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel, saving]);

  // Scale that makes the picture just cover the circle, then multiplied by zoom
  const baseScale = natural ? Math.max(frameSize / natural.width, frameSize / natural.height) : 1;
  const scale = baseScale * zoom;
  const displayWidth = natural ? natural.width * scale : frameSize;
  const displayHeight = natural ? natural.height * scale : frameSize;
  const maxX = Math.max(0, (displayWidth - frameSize) / 2);
  const maxY = Math.max(0, (displayHeight - frameSize) / 2);
  const safeOffset = { x: clamp(offset.x, -maxX, maxX), y: clamp(offset.y, -maxY, maxY) };
  const left = frameSize / 2 - displayWidth / 2 + safeOffset.x;
  const top = frameSize / 2 - displayHeight / 2 + safeOffset.y;

  const handlePointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startY: event.clientY, origin: safeOffset };
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current) return;
    const { startX, startY, origin } = dragRef.current;
    setOffset({
      x: clamp(origin.x + event.clientX - startX, -maxX, maxX),
      y: clamp(origin.y + event.clientY - startY, -maxY, maxY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSave = () => {
    if (!natural || !imageRef.current) return;
    const ratio = OUTPUT_SIZE / frameSize;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    context.drawImage(imageRef.current, left * ratio, top * ratio, displayWidth * ratio, displayHeight * ratio);
    canvas.toBlob((blob) => blob && onSave(blob), 'image/jpeg', 0.9);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/60" onClick={() => !saving && onCancel()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-title"
        className="relative bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 id="crop-title" className="text-lg font-bold text-gray-900">
            Adjust your photo
          </h2>
          <button
            onClick={onCancel}
            disabled={saving}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-6 pb-4 bg-[#1f2229] flex flex-col items-center">
          <div
            className="relative overflow-hidden rounded-full cursor-grab active:cursor-grabbing touch-none select-none ring-4 ring-white/80"
            style={{ width: frameSize, height: frameSize }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <img
              ref={imageRef}
              src={imageSrc}
              alt="Your new profile photo"
              draggable={false}
              onLoad={(event) =>
                setNatural({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })
              }
              className="absolute max-w-none pointer-events-none"
              style={{ width: displayWidth, height: displayHeight, left, top }}
            />
          </div>
          <p className="text-xs text-gray-300 mt-4">Drag the photo to position it</p>
        </div>

        <div className="px-6 py-5">
          <label htmlFor="photo-zoom" className="block text-sm font-medium text-gray-700 mb-2">
            Zoom
          </label>
          <div className="flex items-center gap-3">
            <ZoomOut className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
            <input
              id="photo-zoom"
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="w-full accent-blue-600"
            />
            <ZoomIn className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end mt-6">
            <button
              onClick={onCancel}
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !natural}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Saving...' : 'Save photo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
