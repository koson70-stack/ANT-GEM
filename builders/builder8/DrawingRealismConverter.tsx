
import React, { useState, useEffect } from 'react';
import { Download, Maximize2, X, RefreshCw, Copy, ArrowLeft } from 'lucide-react';
import ImageUploader from './components/ImageUploader';
import ControlPanel from './components/ControlPanel';
import { generateTransformedImage } from './services/geminiService';
import { DEFAULT_SETTINGS } from './constants';
import { AppState, ConversionMode, TransformationSettings } from './types';

interface DrawingRealismConverterProps {
  state: AppState;
  onStateChange: (updater: AppState | ((prevState: AppState) => AppState)) => void;
}

const INITIAL_STATE: AppState = {
  inputImage: null,
  outputImage: null,
  isProcessing: false,
  error: null,
  mode: 'drawingToReal',
  settings: DEFAULT_SETTINGS,
};

function DrawingRealismConverter({ state, onStateChange }: DrawingRealismConverterProps) {
  // Use state from props, defaulting to INITIAL_STATE if undefined (first load)
  const safeState = state && Object.keys(state).length > 0 ? state : INITIAL_STATE;
  
  const {
    inputImage,
    outputImage,
    isProcessing,
    error,
    mode,
    settings
  } = safeState;

  // Helper to update state via prop
  const updateState = (updates: Partial<AppState>) => {
    onStateChange((prev) => {
      const current = (prev && Object.keys(prev).length > 0) ? prev : INITIAL_STATE;
      return { ...current, ...updates };
    });
  };

  // Modal state remains local as it is transient UI state
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Close modal on ESC key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const handleImageChange = (image: string | null) => {
    updateState({
      inputImage: image,
      // outputImage: null, // MODIFIED: Do not clear output image when input changes
      error: null
    });
  };

  const handleModeChange = (newMode: ConversionMode) => {
    updateState({ mode: newMode });
  };

  const handleSettingsChange: React.Dispatch<React.SetStateAction<TransformationSettings>> = (action) => {
    const newSettings = typeof action === 'function' ? action(settings) : action;
    updateState({ settings: newSettings });
  };

  const handleConvert = async () => {
    if (!inputImage) return;

    updateState({ isProcessing: true, error: null, outputImage: null }); // Clear output only when starting new generation

    try {
      const result = await generateTransformedImage(inputImage, mode, settings);
      updateState({ outputImage: result });
    } catch (err: any) {
      updateState({ error: err.message || "이미지 변환 중 오류가 발생했습니다." });
    } finally {
      updateState({ isProcessing: false });
    }
  };

  const handleDownload = () => {
    if (!outputImage) return;
    const link = document.createElement('a');
    link.href = outputImage;
    link.download = `converted-${mode}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyImage = async () => {
    if (!outputImage) return;
    try {
        const response = await fetch(outputImage);
        const blob = await response.blob();
        await navigator.clipboard.write([
            new ClipboardItem({ [blob.type]: blob })
        ]);
        alert('이미지가 클립보드에 복사되었습니다.');
    } catch (err) {
        console.error('Copy failed', err);
        alert('이미지 복사에 실패했습니다. 브라우저 호환성을 확인해주세요.');
    }
  };

  const handleUseAsInput = () => {
      if (outputImage) {
          updateState({ inputImage: outputImage });
      }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 text-white p-1.5 rounded-lg">
              <RefreshCw size={20} />
            </div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight">
              실사 ↔ 드로잉 상호 변환기
            </h1>
          </div>
          <div className="text-sm text-slate-500 hidden sm:block">
            AI Powered Image Converter
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Input & Controls */}
          <div className="lg:col-span-5 space-y-6">
            <section>
              <h2 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs">1</span>
                이미지 입력
              </h2>
              <ImageUploader 
                image={inputImage} 
                onImageChange={handleImageChange}
                onImageClick={() => inputImage && setIsModalOpen(true)}
                disabled={isProcessing} 
              />
            </section>

            <section>
              <h2 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs">2</span>
                설정 및 변환
              </h2>
              <ControlPanel
                mode={mode}
                setMode={handleModeChange}
                settings={settings}
                setSettings={handleSettingsChange}
                onConvert={handleConvert}
                isProcessing={isProcessing}
                disabled={!inputImage}
              />
            </section>
          </div>

          {/* Right Column: Output */}
          <div className="lg:col-span-7">
             <h2 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs">3</span>
                변환 결과
              </h2>
            
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 min-h-[600px] flex flex-col relative overflow-hidden">
              {error && (
                <div className="absolute inset-0 flex items-center justify-center p-6 bg-white/90 z-20">
                   <div className="bg-red-50 text-red-600 px-6 py-4 rounded-lg border border-red-100 max-w-lg text-center shadow-lg">
                     <p className="font-bold text-lg mb-2">오류 발생</p>
                     <p className="text-sm whitespace-pre-wrap leading-relaxed">{error}</p>
                     <button 
                       onClick={() => updateState({ error: null })}
                       className="mt-4 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-md text-sm font-medium transition-colors"
                     >
                       닫기
                     </button>
                   </div>
                </div>
              )}

              {!outputImage && !isProcessing && (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-12 text-center">
                  <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                    <RefreshCw size={32} className="text-slate-300" />
                  </div>
                  <p className="text-lg font-medium text-slate-500">변환된 이미지가 여기에 표시됩니다</p>
                  <p className="text-sm mt-2">왼쪽에서 이미지를 업로드하고 변환하기를 눌러주세요</p>
                </div>
              )}

              {isProcessing && (
                <div className="flex-1 flex flex-col items-center justify-center p-12">
                  <div className="relative w-24 h-24 mb-8">
                    <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
                  </div>
                  <h3 className="text-xl font-bold text-slate-800 mb-2">AI가 이미지를 변환하고 있습니다</h3>
                  <p className="text-slate-500">잠시만 기다려주세요...</p>
                </div>
              )}

              {outputImage && !isProcessing && (
                <div className="flex-1 flex flex-col relative bg-slate-100/50 group">
                  <div className="flex-1 relative flex items-center justify-center p-4 cursor-zoom-in" onClick={() => setIsModalOpen(true)}>
                    <img 
                      src={outputImage} 
                      alt="Converted Result" 
                      className="max-w-full max-h-[600px] object-contain shadow-lg rounded-lg bg-white"
                    />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      <div className="bg-black/60 text-white px-4 py-2 rounded-full backdrop-blur-sm flex items-center gap-2 text-sm">
                        <Maximize2 size={16} />
                        클릭하여 원본 비교
                      </div>
                    </div>
                  </div>
                  
                  {/* Actions Bar */}
                  <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap justify-between items-center gap-3">
                    <div className="flex gap-2">
                        <button 
                            onClick={handleUseAsInput}
                            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-sm font-medium transition-colors border border-indigo-200"
                            title="이 결과를 1번 이미지 입력으로 사용"
                        >
                            <ArrowLeft size={16} />
                            원본 사용
                        </button>
                        <button 
                            onClick={handleCopyImage}
                            className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-sm font-medium transition-colors border border-slate-200"
                            title="결과 이미지 복사하기"
                        >
                            <Copy size={16} />
                            복사하기
                        </button>
                    </div>
                    <button 
                      onClick={handleDownload}
                      className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 rounded-lg font-medium transition-colors text-sm"
                    >
                      <Download size={16} />
                      다운로드
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Modal for Comparison View */}
      {isModalOpen && inputImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm p-4 md:p-8 animate-in fade-in duration-200">
          <div className="relative w-full h-full max-w-[90vw] flex flex-col">
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute top-0 right-0 md:-mr-4 md:-mt-4 z-50 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 transition-colors"
            >
              <X size={24} />
            </button>
            
            <div className="flex-1 flex gap-4 md:gap-8 items-center justify-center h-full overflow-hidden">
              {/* Original Image */}
              <div className="flex-1 h-full flex flex-col items-center justify-center min-w-0">
                <h3 className="text-white/80 mb-3 font-medium text-lg flex items-center gap-2">
                  <span className="bg-slate-700 text-xs px-2 py-0.5 rounded text-white border border-slate-600">원본</span>
                </h3>
                <img 
                  src={inputImage} 
                  alt="Original" 
                  className="max-w-full max-h-[calc(100vh-120px)] object-contain rounded-lg shadow-2xl bg-white/5"
                />
              </div>

              {/* Converted Image (if exists) */}
              {outputImage && (
                <>
                  <div className="w-px h-1/2 bg-white/10 hidden md:block"></div>
                  <div className="flex-1 h-full flex flex-col items-center justify-center min-w-0 hidden md:flex">
                    <h3 className="text-white/80 mb-3 font-medium text-lg flex items-center gap-2">
                       <span className="bg-indigo-600 text-xs px-2 py-0.5 rounded text-white shadow-lg shadow-indigo-500/30">변환 결과</span>
                    </h3>
                    <img 
                      src={outputImage} 
                      alt="Converted" 
                      className="max-w-full max-h-[calc(100vh-120px)] object-contain rounded-lg shadow-2xl bg-white/5"
                    />
                  </div>
                </>
              )}
            </div>
             <div className="text-center mt-4 text-white/40 text-sm">
              ESC 키를 누르거나 닫기 버튼을 클릭하여 닫기
            </div>
          </div>
          <div 
            className="absolute inset-0 -z-10" 
            onClick={() => setIsModalOpen(false)}
          ></div>
        </div>
      )}
    </div>
  );
}

export default DrawingRealismConverter;
