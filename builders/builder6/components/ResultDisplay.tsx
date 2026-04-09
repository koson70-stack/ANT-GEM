import React from 'react';
import { ImageIcon } from './icons/ImageIcon';
import { FileDownloadIcon } from './icons/FileDownloadIcon';

interface ResultDisplayProps {
  originalImageUrl: string | null | undefined;
  generatedImages: string[];
  isLoading: boolean;
  error: string | null;
  onImageClick: (imageUrl: string) => void;
  onDownload: (imageUrl: string) => void;
}

export const ResultDisplay: React.FC<ResultDisplayProps> = ({
  originalImageUrl,
  generatedImages,
  isLoading,
  error,
  onImageClick,
  onDownload,
}) => {

  const latestImage = generatedImages[0];
  const historyImages = generatedImages.slice(1, 3);

  const content = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
          <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-purple-400"></div>
          <p className="text-lg text-gray-300">새로운 시점을 생성하는 중...</p>
          <p className="text-sm text-gray-500">잠시만 기다려주세요.</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center text-red-400 p-4">
          <p className="font-semibold text-lg">오류가 발생했습니다</p>
          <p className="text-sm mt-2 bg-red-900/30 p-2 rounded-md">{error}</p>
        </div>
      );
    }
    
    if (latestImage) {
      return (
        <div className="w-full h-full flex flex-col gap-4">
            <div className="flex-grow relative group">
                <img
                    src={latestImage}
                    alt="생성된 결과"
                    className="w-full h-full object-contain rounded-lg animate-fade-in cursor-pointer"
                    onClick={() => onImageClick(latestImage)}
                    title="이미지를 클릭하여 크게 보기"
                />
                 <button
                    onClick={() => onDownload(latestImage)}
                    className="absolute top-2 right-2 bg-black bg-opacity-60 text-white rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label="Download image"
                >
                    <FileDownloadIcon />
                </button>
            </div>
            {historyImages.length > 0 && (
                <div className="flex-shrink-0">
                    <h4 className="text-xs text-gray-400 mb-2">이전 결과:</h4>
                    <div className="flex gap-2 justify-center">
                        {historyImages.map((img, index) => (
                            <img 
                                key={index} 
                                src={img} 
                                alt={`이전 결과 ${index + 1}`}
                                className="w-16 h-16 object-cover rounded-md border-2 border-gray-700"
                            />
                        ))}
                    </div>
                </div>
            )}
        </div>
      );
    }

    if (originalImageUrl) {
        return (
            <div className="relative w-full h-full">
                <img
                    src={originalImageUrl}
                    alt="원본 이미지 미리보기"
                    className="w-full h-full object-contain rounded-lg opacity-10"
                />
                <div className="absolute inset-0 flex items-center justify-center p-4">
                    <p className="text-gray-400 text-center bg-gray-900/50 p-4 rounded-lg">설정을 조정한 후 '시점 변환하기' 버튼을 누르세요.</p>
                </div>
            </div>
        );
    }

    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500 text-center p-4">
        <ImageIcon className="w-24 h-24 mb-4"/>
        <p className="text-lg">결과 이미지가 여기에 표시됩니다.</p>
      </div>
    );
  };

  return (
     <div className="bg-[#1a2035] border border-gray-700/50 rounded-lg p-4 h-full flex flex-col">
       <h2 className="text-lg font-semibold text-blue-300 mb-4 px-2">결과</h2>
       <div className="flex-grow bg-black/50 rounded-md flex items-center justify-center p-2 min-h-[400px] lg:min-h-0">
         <style>{`.animate-fade-in { animation: fadeIn 0.5s ease-in-out; } @keyframes fadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }`}</style>
         {content()}
       </div>
    </div>
  );
};