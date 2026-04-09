
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { UploadIcon } from './icons/UploadIcon';
import type { AspectRatio } from '../types';

interface ImageUploaderProps {
  onImageUpload: (file: File) => void;
  aspectRatio: AspectRatio;
  setAspectRatio: (ratio: AspectRatio) => void;
  aspectRatios: AspectRatio[];
  isLoading: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, aspectRatio, setAspectRatio, aspectRatios, isLoading }) => {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((files: FileList | null) => {
    if (files && files[0]) {
      const file = files[0];
      if (file.type.startsWith('image/')) {
        onImageUpload(file);
      }
    }
  }, [onImageUpload]);

  const handleDrag = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files);
    }
  }, [handleFile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files);
    }
  };

  const onButtonClick = () => {
    inputRef.current?.click();
  };

  // Handle paste events
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (isLoading) return;
      if (e.clipboardData && e.clipboardData.files.length > 0) {
        const file = e.clipboardData.files[0];
        if (file.type.startsWith('image/')) {
          e.preventDefault();
          onImageUpload(file);
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [onImageUpload, isLoading]);
  
  return (
    <div className="bg-[#1a2035] border border-gray-700/50 rounded-lg p-4 h-full flex flex-col">
      <h2 className="text-lg font-semibold text-blue-300 mb-4 px-2">이미지 업로드</h2>
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-lg p-10 text-center transition-colors duration-300 flex flex-col items-center justify-center min-h-[200px] flex-grow ${
          dragActive ? 'border-purple-500 bg-gray-700/20' : 'border-gray-600'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept="image/*"
          onChange={handleChange}
          disabled={isLoading}
        />
        <div className="flex flex-col items-center justify-center text-gray-400">
          <UploadIcon className="w-12 h-12 mb-4" />
          <p className="font-semibold mb-2">이곳에 이미지를 드래그 앤 드롭하세요</p>
          <p className="text-sm mb-4">또는 붙여넣기 (Ctrl+V)</p>
          <button
            onClick={onButtonClick}
            disabled={isLoading}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-bold py-2 px-6 rounded-md transition-colors"
          >
            이미지 선택
          </button>
        </div>
      </div>
      <div className="mt-6 px-2">
        <h3 className="text-md font-semibold text-blue-300 mb-3">가로세로 비율 선택</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {aspectRatios.map((ar) => (
            <button
              key={ar.name}
              onClick={() => setAspectRatio(ar)}
              disabled={isLoading}
              className={`py-2 px-1 text-sm rounded-md transition-all duration-200 disabled:opacity-50 ${
                aspectRatio.value === ar.value
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold shadow-lg'
                  : 'bg-gray-700/50 hover:bg-gray-600/50 text-gray-300'
              }`}
            >
              {ar.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
