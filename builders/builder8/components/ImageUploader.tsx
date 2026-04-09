import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, X, Clipboard, Maximize2 } from 'lucide-react';

interface ImageUploaderProps {
  image: string | null;
  onImageChange: (image: string | null) => void;
  onImageClick?: () => void;
  disabled: boolean;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ image, onImageChange, onImageClick, disabled }) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('지원하지 않는 파일 형식입니다. 이미지 파일만 업로드해주세요.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      onImageChange(result);
    };
    reader.readAsDataURL(file);
  }, [onImageChange]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(false);
  }, [disabled]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, [disabled, processFile]);

  const handlePaste = useCallback((e: ClipboardEvent) => {
    if (disabled) return;
    
    // Check items (standard for clipboard images)
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            processFile(blob);
            return;
          }
        }
      }
    }

    // Fallback for files property
    if (e.clipboardData?.files && e.clipboardData.files.length > 0) {
      const file = e.clipboardData.files[0];
      if (file.type.startsWith('image/')) {
        e.preventDefault();
        processFile(file);
      }
    }
  }, [disabled, processFile]);

  useEffect(() => {
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [handlePaste]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
    // Clear the input value so the same file can be selected again if needed
    if (e.target) e.target.value = '';
  };

  const handleIconClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!disabled) {
      fileInputRef.current?.click();
    }
  };

  if (image) {
    return (
      <div 
        onClick={onImageClick}
        className={`relative w-full h-80 rounded-xl overflow-hidden bg-slate-100 border-2 border-slate-200 group ${onImageClick ? 'cursor-zoom-in' : ''}`}
      >
        <img 
          src={image} 
          alt="Original" 
          className="w-full h-full object-contain"
        />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onImageChange(null);
            }}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg transition-transform hover:scale-105"
            disabled={disabled}
          >
            <X size={18} />
            지우기
          </button>
          {onImageClick && (
            <button
              className="bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg transition-transform hover:scale-105"
            >
              <Maximize2 size={18} />
              크게 보기
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`
        w-full h-80 border-4 border-dashed rounded-xl flex flex-col items-center justify-center text-center p-6 transition-all duration-300
        ${isDragging 
          ? 'border-indigo-500 bg-indigo-50' 
          : 'border-slate-300 bg-slate-50 hover:border-slate-400'
        }
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept="image/*"
        className="hidden"
        disabled={disabled}
      />
      
      {/* Icon Button */}
      <button 
        onClick={handleIconClick}
        className={`
            w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-md mb-4 
            border border-slate-200 transition-all duration-200 group
            ${disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:scale-105 hover:shadow-lg hover:border-indigo-200'}
        `}
        title="파일 선택하기"
      >
        <Upload className={`w-8 h-8 ${isDragging ? 'text-indigo-600' : 'text-slate-500 group-hover:text-indigo-600'}`} />
      </button>

      <h3 className="text-lg font-semibold text-slate-700 mb-2">
        이미지 업로드
      </h3>
      <p className="text-sm text-slate-500 mb-4 max-w-xs leading-relaxed">
        <span 
            onClick={handleIconClick}
            className={`font-bold text-indigo-600 underline decoration-2 underline-offset-2 ${!disabled ? 'cursor-pointer hover:text-indigo-700' : ''}`}
        >
            아이콘을 클릭
        </span>
        하여 파일을 첨부하거나<br/>
        이미지를 복사하여 <span className="font-bold text-slate-700">붙여넣기(Ctrl+V)</span> 하세요.
      </p>
      
      <div className="flex gap-2 text-xs text-slate-400 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
        <span className="flex items-center gap-1"><Clipboard size={12}/> 붙여넣기 및 드래그 가능</span>
      </div>
    </div>
  );
};

export default ImageUploader;