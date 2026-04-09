import React, { useState, useCallback, useEffect } from 'react';
import { ImageUploader } from './components/ImageUploader';
import { PerspectiveControl } from './components/PerspectiveControl';
import { ResultDisplay } from './components/ResultDisplay';
import { ThreeDView } from './components/ThreeDView';
import { generateTransformedImage } from './services/geminiService';
import type { PerspectiveParams, AspectRatio } from './types';
import { resizeImage, padImage } from './utils/imageUtils';
import { CloseIcon } from './components/icons/CloseIcon';

export interface PerspectiveAppState {
  originalImage?: string | null;
  paddedImage?: string | null;
  aspectRatio?: AspectRatio;
  perspectiveParams?: PerspectiveParams;
  generatedImages?: string[];
}

interface PerspectiveAppProps {
  state: PerspectiveAppState;
  onStateChange: (updater: PerspectiveAppState | ((prevState: PerspectiveAppState) => PerspectiveAppState)) => void;
}

const defaultParams: PerspectiveParams = {
  pitch: 0,
  yaw: 0,
  roll: 0,
  distance: 2.5,
};

const aspectRatios: AspectRatio[] = [
    { name: '원본', value: 'original' },
    { name: '정방형 (1:1)', value: '1:1' },
    { name: '가로 (3:2)', value: '3:2' },
    { name: '세로 (2:3)', value: '2:3' },
    { name: '와이드 (16:9)', value: '16:9' },
    { name: '모바일 (9:16)', value: '9:16' },
];

const PerspectiveApp: React.FC<PerspectiveAppProps> = ({ state, onStateChange }) => {
  const {
    originalImage = null,
    paddedImage = null,
    aspectRatio = aspectRatios[0],
    perspectiveParams = defaultParams,
    generatedImages = [],
  } = state;

  // Local UI state
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPadding, setIsPadding] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);


  useEffect(() => {
    if (!originalImage) return;

    const processImage = async () => {
      setIsPadding(true);
      setError(null);
      try {
        const padded = await padImage(originalImage, aspectRatio.value);
        onStateChange(prevState => ({ ...prevState, paddedImage: padded }));
      } catch (e) {
        console.error("Padding failed:", e);
        setError("이미지 비율 처리 중 오류가 발생했습니다.");
      } finally {
        setIsPadding(false);
      }
    };
    processImage();
  }, [originalImage, aspectRatio.value, onStateChange]);

  const handleImageUpload = useCallback(async (file: File) => {
    try {
      setIsLoading(true);
      setError(null);
      const resized = await resizeImage(file, 1024);
      onStateChange({ 
        originalImage: resized, 
        generatedImages: [],
        paddedImage: null,
        perspectiveParams: defaultParams,
        aspectRatio: aspectRatios[0]
      });
    } catch (e) {
      console.error("Resize failed:", e);
      setError("이미지 처리 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  }, [onStateChange]);

  const handleGenerateClick = useCallback(async () => {
    if (!paddedImage) {
      setError('먼저 이미지를 업로드해주세요.');
      return;
    }
    setIsLoading(true);
    setError(null);

    try {
        const res = await fetch(paddedImage);
        const blob = await res.blob();
        const paddedImageFile = new File([blob], "padded_image.png", { type: "image/png" });

        const result = await generateTransformedImage(
            paddedImageFile,
            perspectiveParams
        );
        onStateChange(prevState => ({ 
            ...prevState, 
            generatedImages: [result, ...(prevState.generatedImages || [])] 
        }));
    } catch (e: unknown) {
      console.error(e);
      if (e instanceof Error) {
        setError(`생성 실패: ${e.message}`);
      } else {
        setError('이미지 생성 중 알 수 없는 오류가 발생했습니다.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [paddedImage, perspectiveParams, onStateChange]);
  
  const handleDownload = useCallback((imageUrl: string) => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `ant-gem-perspective-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const handleResetControls = useCallback(() => {
    onStateChange(prevState => ({ ...prevState, perspectiveParams: defaultParams }));
  }, [onStateChange]);
  
  const setAspectRatio = useCallback((ratio: AspectRatio) => {
    onStateChange(prevState => ({ ...prevState, aspectRatio: ratio }));
  }, [onStateChange]);
  
  const setPerspectiveParams: React.Dispatch<React.SetStateAction<PerspectiveParams>> = useCallback((newParamsAction) => {
    onStateChange(prevState => {
        const currentParams = prevState.perspectiveParams || defaultParams;
        const newParams = typeof newParamsAction === 'function' ? newParamsAction(currentParams) : newParamsAction;
        return { ...prevState, perspectiveParams: newParams };
    });
  }, [onStateChange]);

  return (
    <div className="min-h-screen bg-[#0f1624] text-gray-300 font-sans p-4 sm:p-8">
       <main className="w-full max-w-7xl mx-auto flex flex-col gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <ImageUploader 
            onImageUpload={handleImageUpload} 
            aspectRatio={aspectRatio}
            setAspectRatio={setAspectRatio}
            aspectRatios={aspectRatios}
            isLoading={isLoading || isPadding}
          />
          <ThreeDView
            paddedImageUrl={paddedImage}
            params={perspectiveParams}
            setParams={setPerspectiveParams}
          />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="flex flex-col gap-8">
            <PerspectiveControl
              params={perspectiveParams}
              setParams={setPerspectiveParams}
              onReset={handleResetControls}
            />
             {(originalImage) && (
                <button
                onClick={handleGenerateClick}
                disabled={isLoading || isPadding}
                className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold py-4 px-6 rounded-lg shadow-lg transition-all duration-300 text-xl flex items-center justify-center gap-3"
                >
                {isLoading ? (
                    <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    생성 중...
                    </>
                ) : isPadding ? '이미지 처리 중...' : '시점 변환하기'}
                </button>
            )}
          </div>
          <ResultDisplay
            originalImageUrl={paddedImage}
            generatedImages={generatedImages}
            isLoading={isLoading}
            error={error}
            onImageClick={setLightboxImage}
            onDownload={handleDownload}
          />
        </div>
       </main>
       
        {lightboxImage && (
            <div 
                className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4"
                onClick={() => setLightboxImage(null)}
            >
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <img 
                        src={lightboxImage} 
                        alt="Enlarged view" 
                        className="max-w-screen-lg max-h-[90vh] object-contain rounded-lg shadow-2xl"
                    />
                    <button 
                        onClick={() => setLightboxImage(null)}
                        className="absolute -top-3 -right-3 bg-gray-800 border-2 border-gray-600 text-white rounded-full p-1.5 hover:bg-gray-700 transition"
                        aria-label="Close image viewer"
                    >
                        <CloseIcon />
                    </button>
                </div>
            </div>
        )}
    </div>
  );
};

export default PerspectiveApp;