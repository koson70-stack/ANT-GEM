import React, { useRef, useState, useEffect } from 'react';
import { fileToBase64 } from '../utils';

interface ImageUploaderProps {
  image: string | null;
  onImageChange: (base64: string | null) => void;
  label: string;
  placeholderText: string;
  className?: string;
  compact?: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  image,
  onImageChange,
  label,
  placeholderText,
  className = '',
  compact = false
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleFile = async (file: File) => {
    if (file && file.type.startsWith('image/')) {
      const base64 = await fileToBase64(file);
      onImageChange(base64);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await handleFile(e.dataTransfer.files[0]);
    }
  };

  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      // Only capture if hovering over container or container is focused
      if (!containerRef.current?.matches(':hover') && document.activeElement !== containerRef.current) {
         return;
      }

      if (e.clipboardData?.files && e.clipboardData.files[0]) {
        e.preventDefault();
        await handleFile(e.clipboardData.files[0]);
      }
    };

    document.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('paste', onPaste);
    };
  }, [onImageChange]);

  const clearImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    onImageChange(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const triggerFileSelect = (e: React.MouseEvent) => {
    e.stopPropagation(); // Stop propagation to prevent any parent handlers
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; // Reset value to allow selecting same file again
      fileInputRef.current.click();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative group w-full h-full rounded-xl transition-all duration-300 overflow-hidden outline-none ${
        isDragging 
          ? 'border-2 border-indigo-500 bg-indigo-500/10' 
          : `border-2 border-dashed border-slate-700/50 hover:border-slate-600 ${className}`
      }`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      tabIndex={0} // Make focusable for paste
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => e.target.files && handleFile(e.target.files[0])}
        className="hidden"
        accept="image/*"
      />

      {image ? (
        <div className="relative w-full h-full flex items-center justify-center bg-black/20 backdrop-blur-sm">
          {/* Pattern background for transparency */}
          <div className="absolute inset-0 z-0 opacity-20" 
               style={{backgroundImage: 'radial-gradient(#4b5563 1px, transparent 1px)', backgroundSize: '10px 10px'}}></div>
          
          <img 
            src={image} 
            alt="Uploaded" 
            className="relative z-10 max-w-full max-h-full object-contain p-2" 
          />
          
          <div className="absolute top-2 right-2 z-20 flex gap-2">
            <button
              onClick={clearImage}
              className="bg-red-500/80 hover:bg-red-600 text-white p-1.5 rounded-lg backdrop-blur-md transition-all shadow-lg hover:shadow-red-500/20 border border-red-400/20"
              title="삭제"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
            </button>
          </div>
          
          {/* Hover Overlay */}
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10 pointer-events-none">
             <div className="text-center p-4">
                <p className="text-white text-sm font-medium mb-1">교체하려면 드래그하세요</p>
                <p className="text-slate-400 text-xs">또는 붙여넣기 (Ctrl+V)</p>
             </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-full p-4 text-center">
          {!compact && (
            <div className={`mb-4 text-slate-500 group-hover:text-indigo-400 transition-colors duration-300 ${isDragging ? 'scale-110 text-indigo-500' : ''}`}>
               <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
            </div>
          )}
          
          <h3 className={`font-semibold text-slate-300 ${compact ? 'text-xs mb-1' : 'text-sm mb-2'}`}>
            {label}
          </h3>
          
          {!compact && (
            <p className="text-xs text-slate-500 mb-6 max-w-[200px] leading-relaxed">
              {placeholderText}
            </p>
          )}

          <button
            onClick={triggerFileSelect}
            className={`
              rounded-lg font-medium transition-all duration-200 border border-slate-600 hover:border-indigo-500 hover:text-indigo-400 text-slate-400 bg-slate-800/50 hover:bg-indigo-500/10
              ${compact ? 'px-3 py-1.5 text-xs' : 'px-5 py-2 text-xs shadow-lg shadow-black/20'}
            `}
          >
            파일 선택
          </button>
        </div>
      )}
    </div>
  );
};