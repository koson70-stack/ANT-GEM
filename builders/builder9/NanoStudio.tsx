
import React, { useRef, useState, useEffect } from 'react';
import { Camera, Zap, FileText, Upload, X, Copy, RefreshCw, PenTool, User, Aperture, Video, Check, Sparkles, Download, Eye } from 'lucide-react';
import { NanoStudioState, ExpertPersona, ActiveModule, AspectRatio } from './types';
import { analyzeImageMetadata, analyzeWithPersona, generateVideoPrompts, generateReversePrompt, generateRestorationImage } from './services/geminiService';

const getInitialState = (): NanoStudioState => ({
  inputImage: null,
  synthesisImage: null,
  additionalInfo: '',
  activeModule: null,
  loadingModules: {},
  analysisResults: {
    [ExpertPersona.PHOTOGRAPHER]: null,
    [ExpertPersona.CAMERA_ENGINEER]: null,
    [ExpertPersona.FASHION_DESIGNER]: null,
    [ExpertPersona.FASHION_MODEL]: null,
  },
  videoPromptResult: null,
  reversePromptResult: null,
  metadataResult: null,
  restorationSettings: {
    language: 'english',
    aspectRatio: AspectRatio.RATIO_1_1,
    model: 'gemini-2.5-flash-image'
  },
  restorationResultImage: null,
  error: null,
});

interface NanoStudioProps {
  state: NanoStudioState;
  onStateChange: (updater: NanoStudioState | ((prevState: NanoStudioState) => NanoStudioState)) => void;
}

export default function NanoStudio({ state, onStateChange }: NanoStudioProps) {
  // Deep merge incoming state with default state to ensure all properties exist
  const defaultState = getInitialState();
  const safeState: NanoStudioState = {
    ...defaultState,
    ...(state || {}),
    loadingModules: { ...defaultState.loadingModules, ...(state?.loadingModules || {}) },
    analysisResults: { ...defaultState.analysisResults, ...(state?.analysisResults || {}) },
    restorationSettings: { ...defaultState.restorationSettings, ...(state?.restorationSettings || {}) }
  };
  
  // Use a ref to always access the latest state in async callbacks
  const stateRef = useRef(safeState);
  useEffect(() => {
    stateRef.current = safeState;
  }, [safeState]);
  
  const { 
    inputImage, synthesisImage, additionalInfo, 
    activeModule, loadingModules, 
    analysisResults, videoPromptResult, reversePromptResult, metadataResult, 
    restorationSettings, restorationResultImage,
    error 
  } = safeState;

  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [pasteTarget, setPasteTarget] = useState<'input' | 'synthesis'>('input');

  // Helper: Functional State Update
  const updateState = (updates: Partial<NanoStudioState>) => {
    onStateChange(prev => {
      const current = (prev && Object.keys(prev).length > 0) ? prev : getInitialState();
      return { ...current, ...updates };
    });
  };

  // Helper: Specific Loading State Update
  const setLoading = (module: string, isLoading: boolean) => {
    onStateChange(prev => {
        const current = (prev && Object.keys(prev).length > 0) ? prev : getInitialState();
        const currentLoading = current.loadingModules || {};
        return {
            ...current,
            loadingModules: {
                ...currentLoading,
                [module]: isLoading
            }
        };
    });
  };

  const isLoading = (module: string) => !!loadingModules?.[module];

  // --- Handlers ---

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'input' | 'synthesis') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (target === 'input') {
            // CRITICAL: When a new primary image is uploaded, clear all previous results
            onStateChange({
                ...getInitialState(),
                inputImage: result,
                synthesisImage: safeState.synthesisImage,
                additionalInfo: safeState.additionalInfo
            });
        } else {
            updateState({ synthesisImage: result });
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // Paste Event Listener
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      let blob: File | null = null;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          blob = items[i].getAsFile();
          break;
        }
      }

      if (blob) {
        e.preventDefault();
        const reader = new FileReader();
        reader.onload = (event) => {
          const result = event.target?.result as string;
          if (pasteTarget === 'synthesis') {
            updateState({ synthesisImage: result });
          } else {
            // CRITICAL: Clear results on paste as well
            onStateChange({
                ...getInitialState(),
                inputImage: result,
                synthesisImage: stateRef.current.synthesisImage,
                additionalInfo: stateRef.current.additionalInfo
            });
          }
        };
        reader.readAsDataURL(blob);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [pasteTarget]);

  const handleReset = () => {
    if(confirm("모든 분석 결과와 이미지를 초기화하시겠습니까?")) {
        // Reset to clean default state
        onStateChange(getInitialState());
    }
  };

  // --- Analysis Functions ---

  const runMetadataAnalysis = async () => {
    const currentState = stateRef.current;
    if (!currentState.inputImage) return alert("원본 이미지를 먼저 업로드해주세요.");
    
    updateState({ activeModule: 'metadata', error: null });
    if (currentState.metadataResult) return; // Only prevent if results exist for THIS image

    setLoading('metadata', true);
    try {
      const result = await analyzeImageMetadata(currentState.inputImage, currentState.additionalInfo);
      updateState({ metadataResult: result });
    } catch (err: any) {
      updateState({ error: err.message });
    } finally {
      setLoading('metadata', false);
    }
  };

  const runReversePrompt = async () => {
    const currentState = stateRef.current;
    if (!currentState.inputImage) return alert("원본 이미지를 먼저 업로드해주세요.");
    
    updateState({ activeModule: 'reverse', error: null });
    if (currentState.reversePromptResult) return;

    setLoading('reverse', true);
    try {
      const result = await generateReversePrompt(currentState.inputImage, currentState.additionalInfo, currentState.synthesisImage);
      updateState({ reversePromptResult: result });
    } catch (err: any) {
      updateState({ error: err.message });
    } finally {
      setLoading('reverse', false);
    }
  };

  const runVideoPrompt = async () => {
    const currentState = stateRef.current;
    if (!currentState.inputImage) return alert("원본 이미지를 먼저 업로드해주세요.");
    
    updateState({ activeModule: 'video', error: null });
    if (currentState.videoPromptResult) return;

    setLoading('video', true);
    try {
      const result = await generateVideoPrompts(currentState.inputImage, currentState.additionalInfo, currentState.synthesisImage);
      updateState({ videoPromptResult: result });
    } catch (err: any) {
      updateState({ error: err.message });
    } finally {
      setLoading('video', false);
    }
  };

  const runExpertAnalysis = async (persona: ExpertPersona) => {
    const currentState = stateRef.current;
    if (!currentState.inputImage) return alert("원본 이미지를 먼저 업로드해주세요.");
    
    updateState({ activeModule: persona, error: null });
    if (currentState.analysisResults && currentState.analysisResults[persona]) return;

    setLoading(persona, true);
    try {
      const result = await analyzeWithPersona(currentState.inputImage, persona, currentState.additionalInfo);
      
      onStateChange(prev => {
          const current = (prev && Object.keys(prev).length > 0) ? prev : getInitialState();
          return {
              ...current,
              analysisResults: {
                  ...(current.analysisResults || getInitialState().analysisResults),
                  [persona]: result
              }
          };
      });
    } catch (err: any) {
      updateState({ error: err.message });
    } finally {
      setLoading(persona, false);
    }
  };

  const generateRestoration = async () => {
      const currentState = stateRef.current;
      if (!currentState.reversePromptResult) return;
      
      setLoading('restoration', true);
      updateState({ error: null, restorationResultImage: null });
      
      try {
          const promptToUse = currentState.restorationSettings.language === 'korean' 
            ? currentState.reversePromptResult.korean 
            : currentState.reversePromptResult.english;
            
          const result = await generateRestorationImage(
              promptToUse, 
              currentState.restorationSettings.model, 
              currentState.restorationSettings.aspectRatio
          );
          
          updateState({ restorationResultImage: result });
      } catch (err: any) {
          updateState({ error: err.message });
      } finally {
          setLoading('restoration', false);
      }
  };

  const updateReversePromptText = (field: 'english' | 'korean', value: string) => {
      onStateChange(prev => {
          const current = (prev && Object.keys(prev).length > 0) ? prev : getInitialState();
          if (!current.reversePromptResult) return current;
          return {
              ...current,
              reversePromptResult: {
                  ...current.reversePromptResult,
                  [field]: value
              }
          };
      });
  };

  // --- Render Helpers ---

  const renderModuleButton = (
    id: ActiveModule, 
    label: string, 
    icon: React.ReactNode, 
    onClick: () => void,
    fullWidth: boolean = false
  ) => {
    const active = activeModule === id;
    const loading = isLoading(id as string);
    
    let hasResult = false;
    if (id === 'metadata') hasResult = !!metadataResult;
    else if (id === 'reverse') hasResult = !!reversePromptResult;
    else if (id === 'video') hasResult = !!videoPromptResult;
    else if (id && Object.values(ExpertPersona).includes(id as ExpertPersona)) {
        hasResult = !!(analysisResults && analysisResults[id as ExpertPersona]);
    }

    return (
        <button
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
            disabled={loading}
            className={`
                relative flex flex-col items-center justify-center p-4 rounded-xl border transition-all duration-200
                ${fullWidth ? 'w-full' : ''}
                ${active 
                    ? 'bg-[#1e1b2e] border-pink-500 shadow-[0_0_15px_rgba(236,72,153,0.3)]' 
                    : 'bg-[#0f111a] border-slate-800 hover:border-slate-600 hover:bg-[#161822]'
                }
                ${loading ? 'opacity-80 cursor-wait' : ''}
            `}
        >
            <div className={`mb-2 ${active ? 'text-pink-400' : 'text-slate-400'}`}>
                {loading ? <RefreshCw className="animate-spin" size={24}/> : icon}
            </div>
            <span className={`text-xs font-medium ${active ? 'text-white' : 'text-slate-400'}`}>{label}</span>
            {hasResult && !loading && (
                <div className="absolute top-2 right-2 w-2 h-2 bg-green-500 rounded-full shadow-[0_0_5px_#22c55e]"></div>
            )}
        </button>
    );
  };

  const copyText = (text: string) => {
      navigator.clipboard.writeText(text);
      alert("복사되었습니다.");
  };

  const downloadImage = () => {
      if (!restorationResultImage) return;
      const link = document.createElement('a');
      link.href = `data:image/png;base64,${restorationResultImage}`;
      link.download = `restoration-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col h-screen bg-[#050509] text-slate-200 font-sans overflow-hidden">
      {/* Header */}
      <header className="flex-none h-16 border-b border-slate-800 bg-[#0a0a10]/80 backdrop-blur-md px-6 flex items-center justify-between z-20">
        <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-pink-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-pink-500/20">
                <Camera size={18} className="text-white" />
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">
                NanoStudio <span className="text-slate-600 font-light mx-2">|</span> <span className="text-pink-400">Image Analysis Expert</span>
            </h1>
        </div>
        <div className="px-3 py-1 rounded-full border border-slate-700 bg-slate-800/50 text-[10px] text-slate-400">
            Gemini 3 Pro Vision
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Left Panel: Inputs */}
        <div className="w-[420px] flex-none border-r border-slate-800 bg-[#08080c] overflow-y-auto custom-scrollbar p-6 flex flex-col gap-6">
            <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Upload size={16} className="text-pink-400"/> 이미지 입력
                </h2>
                <button 
                    onClick={handleReset} 
                    className="text-[10px] text-slate-500 hover:text-red-400 flex items-center gap-1 border border-slate-800 px-2 py-1 rounded hover:bg-slate-800/50 transition font-bold"
                >
                    <RefreshCw size={10}/> 전체 초기화
                </button>
            </div>

            {/* Input 1: Main Image */}
            <div className="space-y-2">
                <label className="text-xs font-medium text-slate-400">1. 분석할 원본 이미지 (필수)</label>
                <div 
                    className={`relative w-full aspect-[4/3] rounded-xl border-2 border-dashed transition-colors group overflow-hidden ${pasteTarget === 'input' ? 'border-pink-500/50 bg-[#161822]' : 'border-slate-700 hover:border-pink-500/30 bg-[#0f111a]'}`}
                    onMouseEnter={() => setPasteTarget('input')}
                >
                    {inputImage ? (
                        <>
                            <img src={inputImage} alt="Main" className="w-full h-full object-contain p-2" />
                            <button 
                                onClick={() => onStateChange(getInitialState())}
                                className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-lg hover:bg-red-500/80 transition"
                            >
                                <X size={14}/>
                            </button>
                        </>
                    ) : (
                        <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer">
                            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                <Upload size={20} className="text-slate-400 group-hover:text-pink-400"/>
                            </div>
                            <span className="text-sm font-bold text-slate-300">이미지 업로드</span>
                            <span className="text-[10px] text-slate-500 mt-1 text-center px-4">
                                이미지를 드래그하거나, <span className="text-pink-400 font-bold">Ctrl+V</span> 로 붙여넣으세요.
                            </span>
                            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'input')}/>
                            <div className="mt-4 px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold rounded-lg transition shadow-lg shadow-pink-900/30">
                                파일 선택하기
                            </div>
                        </label>
                    )}
                </div>
            </div>

            {/* Input 2: Synthesis Image */}
            <div className="space-y-2">
                <label className="text-xs font-medium text-slate-400">2. 합성용 피사체 이미지 (선택)</label>
                <div 
                    className={`relative w-full h-32 rounded-xl border-2 border-dashed transition-colors overflow-hidden ${pasteTarget === 'synthesis' ? 'border-pink-500/50 bg-[#161822]' : 'border-slate-700 hover:border-slate-500 bg-[#0f111a]'}`}
                    onMouseEnter={() => setPasteTarget('synthesis')}
                >
                     {synthesisImage ? (
                        <>
                            <img src={synthesisImage} alt="Synthesis" className="w-full h-full object-contain p-2" />
                            <button 
                                onClick={() => updateState({ synthesisImage: null })}
                                className="absolute top-2 right-2 p-1 bg-black/60 text-white rounded hover:bg-red-500/80 transition"
                            >
                                <X size={12}/>
                            </button>
                        </>
                    ) : (
                        <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer">
                            <div className="mb-2 text-slate-600"><Camera size={20}/></div>
                            <span className="text-xs text-slate-500 text-center px-4">
                                합성할 피사체를 여기에 드래그하거나 붙여넣으세요.
                            </span>
                            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'synthesis')}/>
                            <div className="mt-2 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] rounded border border-slate-600 transition">
                                파일 선택
                            </div>
                        </label>
                    )}
                </div>
            </div>

            {/* Input 3: Additional Text */}
            <div className="space-y-2">
                <label className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <PenTool size={12}/> 3. 추가 정보 입력 (선택 사항)
                </label>
                <textarea 
                    value={additionalInfo}
                    onChange={(e) => updateState({ additionalInfo: e.target.value })}
                    className="w-full h-24 bg-[#0f111a] border border-slate-800 rounded-xl p-3 text-xs text-slate-300 focus:ring-1 focus:ring-pink-500 focus:border-pink-500/50 outline-none resize-none placeholder:text-slate-600"
                    placeholder="예: 조명은 더 부드럽게(Soft light) 처리하고, 85mm 렌즈 느낌으로 배경 흐림을 강조해줘."
                />
            </div>
        </div>

        {/* Right Panel: Modules & Results */}
        <div className="flex-1 bg-[#050509] flex flex-col min-w-0">
            {/* Module Controls Area */}
            <div className="p-8 pb-4">
                <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                    <div className="w-1 h-5 bg-pink-500 rounded-full"></div>
                    AI 분석 및 생성
                </h2>

                <div className="grid grid-cols-2 gap-4 mb-4">
                    {renderModuleButton('metadata', '메타데이터', <FileText size={20}/>, runMetadataAnalysis)}
                    <button
                        onClick={(e) => { e.stopPropagation(); runReversePrompt(); }}
                        disabled={isLoading('reverse')}
                        className={`
                            relative flex flex-col items-center justify-center p-4 rounded-xl border transition-all duration-200
                            ${activeModule === 'reverse'
                                ? 'bg-gradient-to-br from-pink-600 to-rose-600 border-pink-400 shadow-lg shadow-pink-900/50' 
                                : 'bg-[#0f111a] border-slate-800 hover:border-slate-600 hover:bg-[#161822]'
                            }
                            ${isLoading('reverse') ? 'opacity-80 cursor-wait' : ''}
                        `}
                    >
                        <div className={`mb-2 ${activeModule === 'reverse' ? 'text-white' : 'text-slate-400'}`}>
                            {isLoading('reverse') ? <RefreshCw className="animate-spin" size={24}/> : <Sparkles size={24}/>}
                        </div>
                        <span className={`text-xs font-medium ${activeModule === 'reverse' ? 'text-white' : 'text-slate-400'}`}>
                            역설계 프롬프트 (생성)
                        </span>
                        {reversePromptResult && !isLoading('reverse') && (
                            <div className="absolute top-2 right-2 w-2 h-2 bg-green-500 rounded-full shadow-[0_0_5px_#22c55e]"></div>
                        )}
                    </button>
                </div>
                
                <div className="mb-4">
                    {renderModuleButton('video', '동영상 생성 프롬프트 추천 (Video Prompts)', <Video size={20}/>, runVideoPrompt, true)}
                </div>

                <div>
                    <div className="text-xs font-medium text-slate-500 mb-3 ml-1">전문가 시점 선택 (개별 분석)</div>
                    <div className="grid grid-cols-4 gap-3">
                        {renderModuleButton(ExpertPersona.PHOTOGRAPHER, '사진작가', <Camera size={18}/>, () => runExpertAnalysis(ExpertPersona.PHOTOGRAPHER))}
                        {renderModuleButton(ExpertPersona.CAMERA_ENGINEER, '카메라 엔지니어', <Aperture size={18}/>, () => runExpertAnalysis(ExpertPersona.CAMERA_ENGINEER))}
                        {renderModuleButton(ExpertPersona.FASHION_DESIGNER, '패션 디자이너', <Zap size={18}/>, () => runExpertAnalysis(ExpertPersona.FASHION_DESIGNER))}
                        {renderModuleButton(ExpertPersona.FASHION_MODEL, '모델 (포즈 코치)', <User size={18}/>, () => runExpertAnalysis(ExpertPersona.FASHION_MODEL))}
                    </div>
                </div>
            </div>

            {/* Result Display Area */}
            <div className="flex-1 p-8 pt-0 min-h-0 overflow-y-auto custom-scrollbar">
                <div className="h-full relative">
                    {!activeModule && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 select-none bg-[#0a0a10] rounded-2xl border border-slate-800/50">
                            <div className="w-20 h-20 rounded-2xl bg-[#13131f] flex items-center justify-center mb-4 border border-slate-800">
                                <FileText size={32} className="opacity-50"/>
                            </div>
                            <p className="text-sm font-medium">이미지를 업로드하고 분석을 시작하세요</p>
                        </div>
                    )}

                    {/* Metadata View */}
                    {activeModule === 'metadata' && (
                        <div className="animate-in fade-in zoom-in duration-300 bg-[#0a0a10] rounded-2xl border border-slate-800/50 p-6 h-full overflow-y-auto custom-scrollbar">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-pink-400 flex items-center gap-2">
                                    <FileText size={20}/> 메타데이터 분석 결과
                                </h3>
                                {metadataResult && <button onClick={() => copyText(metadataResult)} className="text-slate-400 hover:text-white p-2 hover:bg-slate-800 rounded"><Copy size={16}/></button>}
                            </div>
                            {isLoading('metadata') ? (
                                <div className="flex flex-col items-center justify-center h-48 text-slate-500">
                                    <RefreshCw className="animate-spin mb-4" size={32}/>
                                    <span>AI가 메타데이터를 분석 중입니다...</span>
                                </div>
                            ) : metadataResult ? (
                                <pre className="font-mono text-sm text-slate-300 whitespace-pre-wrap leading-relaxed bg-[#050509] p-4 rounded-xl border border-slate-800">
                                    {metadataResult}
                                </pre>
                            ) : null}
                        </div>
                    )}

                    {/* Reverse Prompt View */}
                    {activeModule === 'reverse' && (
                        <div className="animate-in fade-in zoom-in duration-300 space-y-6 pb-20">
                            {isLoading('reverse') ? (
                                <div className="bg-[#0a0a10] border border-slate-800 rounded-xl p-12 flex flex-col items-center justify-center text-slate-500">
                                    <RefreshCw className="animate-spin mb-4" size={40}/>
                                    <span className="font-bold">이미지 속성을 역설계하여 프롬프트를 생성 중입니다...</span>
                                </div>
                            ) : reversePromptResult ? (
                                <>
                                    {/* Analysis Features */}
                                    <div className="bg-[#0a0a10] border border-slate-800 rounded-xl p-6">
                                        <h3 className="text-base font-bold text-green-400 flex items-center gap-2 mb-4">
                                            <Check size={18}/> 12가지 핵심 특징 분석
                                        </h3>
                                        <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap font-sans bg-[#0f111a] p-4 rounded-lg border border-slate-800/50">
                                            {reversePromptResult.features}
                                        </div>
                                    </div>

                                    {/* English Prompt */}
                                    <div className="bg-[#0a0a10] border border-slate-800 rounded-xl p-5 relative group">
                                        <div className="flex justify-between items-center mb-2">
                                            <h4 className="text-xs font-bold text-slate-500 uppercase">MASTER PROMPT (ENGLISH)</h4>
                                            <button onClick={() => copyText(reversePromptResult.english)} className="text-indigo-400 hover:text-white text-xs font-bold flex items-center gap-1"><Copy size={12}/> 이미지 생성 소스</button>
                                        </div>
                                        <textarea 
                                            value={reversePromptResult.english}
                                            onChange={(e) => updateReversePromptText('english', e.target.value)}
                                            className="w-full h-32 bg-[#0f111a] border border-slate-700/50 rounded-lg p-4 text-xs font-mono text-slate-300 focus:ring-1 focus:ring-pink-500 focus:border-pink-500/50 outline-none resize-none leading-relaxed"
                                        />
                                    </div>

                                    {/* Korean Prompt */}
                                    <div className="bg-[#0a0a10] border border-slate-800 rounded-xl p-5 relative group">
                                        <div className="flex justify-between items-center mb-2">
                                            <h4 className="text-xs font-bold text-slate-500 uppercase">마스터 프롬프트 (한국어)</h4>
                                            <button onClick={() => copyText(reversePromptResult.korean)} className="text-slate-500 hover:text-white text-xs font-bold flex items-center gap-1"><Copy size={12}/> 복사</button>
                                        </div>
                                        <textarea 
                                            value={reversePromptResult.korean}
                                            onChange={(e) => updateReversePromptText('korean', e.target.value)}
                                            className="w-full h-32 bg-[#0f111a] border border-slate-700/50 rounded-lg p-4 text-xs text-slate-300 focus:ring-1 focus:ring-pink-500 focus:border-pink-500/50 outline-none resize-none leading-relaxed"
                                        />
                                    </div>

                                    {/* Generation Settings */}
                                    <div className="bg-[#13131f] border border-slate-800 rounded-2xl p-6 shadow-xl">
                                        <h3 className="text-base font-bold text-pink-300 flex items-center gap-2 mb-6">
                                            <Sparkles size={18}/> 이미지 생성 설정
                                        </h3>
                                        
                                        <div className="space-y-6">
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 mb-2 block">사용할 프롬프트 언어</label>
                                                <div className="grid grid-cols-2 gap-3 p-1 bg-black/20 rounded-lg">
                                                    <button
                                                        onClick={() => updateState({ restorationSettings: { ...restorationSettings, language: 'english' } })}
                                                        className={`py-2 rounded-md text-xs font-bold transition-all border ${restorationSettings.language === 'english' ? 'bg-[#1e1b38] border-pink-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                                                    >
                                                        ⦿ English Prompt
                                                    </button>
                                                    <button
                                                        onClick={() => updateState({ restorationSettings: { ...restorationSettings, language: 'korean' } })}
                                                        className={`py-2 rounded-md text-xs font-bold transition-all border ${restorationSettings.language === 'korean' ? 'bg-[#1e1b38] border-pink-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                                                    >
                                                        ○ 한국어 프롬프트
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-6">
                                                <div>
                                                    <label className="text-xs font-bold text-slate-500 mb-2 block">종횡비 (Aspect Ratio)</label>
                                                    <select 
                                                        value={restorationSettings.aspectRatio}
                                                        onChange={(e) => updateState({ restorationSettings: { ...restorationSettings, aspectRatio: e.target.value as AspectRatio } })}
                                                        className="w-full bg-[#0a0a10] border border-slate-700 text-slate-300 text-xs rounded-lg p-2.5 outline-none focus:border-pink-500"
                                                    >
                                                        {Object.values(AspectRatio).map((ratio) => (
                                                            <option key={ratio} value={ratio}>{ratio}</option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="text-xs font-bold text-slate-500 mb-2 block">생성 모델 (AI Model)</label>
                                                    <div className="flex bg-[#0a0a10] rounded-lg p-1 border border-slate-700">
                                                        <button
                                                            onClick={() => updateState({ restorationSettings: { ...restorationSettings, model: 'gemini-2.5-flash-image' } })}
                                                            className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-all ${restorationSettings.model === 'gemini-2.5-flash-image' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}
                                                        >
                                                            Flash
                                                        </button>
                                                        <button
                                                            onClick={() => updateState({ restorationSettings: { ...restorationSettings, model: 'gemini-3-pro-image-preview' } })}
                                                            className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-all ${restorationSettings.model === 'gemini-3-pro-image-preview' ? 'bg-purple-600 text-white' : 'text-slate-500'}`}
                                                        >
                                                            Pro
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            <button 
                                                onClick={generateRestoration}
                                                disabled={isLoading('restoration')}
                                                className="w-full py-4 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
                                            >
                                                {isLoading('restoration') ? (
                                                    <><RefreshCw className="animate-spin" size={18}/> 생성 중...</>
                                                ) : (
                                                    <><Sparkles size={18}/> 완벽 복원 이미지 생성하기</>
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    {restorationResultImage && (
                                        <div className="bg-[#0a0a10] border border-slate-800 rounded-xl p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                            <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                                                <Check className="text-green-500" size={18}/> 생성 완료
                                            </h3>
                                            <div className="relative group rounded-lg overflow-hidden border border-slate-800 bg-black/50">
                                                <img 
                                                    src={`data:image/png;base64,${restorationResultImage}`} 
                                                    alt="Restoration Result" 
                                                    className="w-full h-auto object-contain max-h-[600px] cursor-pointer"
                                                    onClick={() => setLightboxImage(`data:image/png;base64,${restorationResultImage}`)}
                                                />
                                                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={() => setLightboxImage(`data:image/png;base64,${restorationResultImage}`)} className="p-2 bg-black/60 text-white rounded-lg hover:bg-black/80"><Eye size={18}/></button>
                                                    <button onClick={downloadImage} className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-lg"><Download size={18}/></button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : null}
                        </div>
                    )}

                    {/* Video Prompt View */}
                    {activeModule === 'video' && (
                        <div className="animate-in fade-in zoom-in duration-300 bg-[#0a0a10] rounded-2xl border border-slate-800/50 p-6 h-full overflow-y-auto custom-scrollbar space-y-6">
                            <h3 className="text-lg font-bold text-indigo-400 flex items-center gap-2 mb-4">
                                <Video size={20}/> 동영상 생성 프롬프트
                            </h3>
                            {isLoading('video') ? (
                                <div className="flex flex-col items-center justify-center h-48 text-slate-500">
                                    <RefreshCw className="animate-spin mb-4" size={32}/>
                                    <span>비디오 제작을 위한 전문가용 프롬프트를 생성 중입니다...</span>
                                </div>
                            ) : videoPromptResult ? (
                                Object.entries(videoPromptResult).map(([role, content]) => (
                                    <div key={role} className="bg-[#050509] border border-slate-800 rounded-xl p-5">
                                        <div className="flex justify-between items-center mb-3">
                                            <h4 className="text-sm font-bold text-white capitalize">{role} Perspective</h4>
                                            <button onClick={() => copyText(content.english)} className="text-slate-500 hover:text-white flex items-center gap-1 text-xs font-bold"><Copy size={12}/> 전체 복사</button>
                                        </div>
                                        <div className="space-y-3">
                                            <div className="p-3 bg-[#0a0a10] rounded border border-slate-800/50">
                                                <div className="flex justify-between items-center mb-1">
                                                    <div className="text-[10px] text-indigo-400 font-bold uppercase">English Prompt</div>
                                                    <button onClick={() => copyText(content.english)} title="Copy English" className="text-slate-500 hover:text-white"><Copy size={12}/></button>
                                                </div>
                                                <p className="font-mono text-xs text-slate-300">{content.english}</p>
                                            </div>
                                            <div className="p-3 bg-[#0a0a10] rounded border border-slate-800/50">
                                                <div className="flex justify-between items-center mb-1">
                                                    <div className="text-[10px] text-slate-500 font-bold uppercase">Korean Guide</div>
                                                    <button onClick={() => copyText(content.korean)} title="Copy Korean" className="text-slate-500 hover:text-white"><Copy size={12}/></button>
                                                </div>
                                                <p className="text-sm text-slate-400">{content.korean}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            ) : null}
                        </div>
                    )}

                    {/* Expert Analysis View */}
                    {activeModule && Object.values(ExpertPersona).includes(activeModule as ExpertPersona) && (
                        <div className="animate-in fade-in zoom-in duration-300 h-full flex flex-col bg-[#0a0a10] rounded-2xl border border-slate-800/50 p-6">
                             <div className="flex justify-between items-center mb-4 flex-none">
                                <h3 className="text-lg font-bold text-indigo-400 flex items-center gap-2 capitalize">
                                    <User size={20}/> {activeModule} Analysis
                                </h3>
                                {analysisResults[activeModule as ExpertPersona] && <button onClick={() => copyText(analysisResults[activeModule as ExpertPersona]!.korean)} className="text-slate-400 hover:text-white p-2 hover:bg-slate-800 rounded"><Copy size={16}/></button>}
                            </div>
                            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                                {isLoading(activeModule as string) ? (
                                    <div className="flex flex-col items-center justify-center h-48 text-slate-500">
                                        <RefreshCw className="animate-spin mb-4" size={32}/>
                                        <span>전문가 시점의 정밀 분석 보고서를 작성 중입니다...</span>
                                    </div>
                                ) : analysisResults[activeModule as ExpertPersona] ? (
                                    <div className="space-y-4">
                                        <div className="bg-[#050509] border border-slate-800 rounded-xl p-6">
                                            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
                                                <h4 className="text-xs font-bold text-indigo-300 uppercase">Korean Professional Report</h4>
                                                <button onClick={() => copyText(analysisResults[activeModule as ExpertPersona]!.korean)} className="text-slate-500 hover:text-white"><Copy size={14}/></button>
                                            </div>
                                            <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                                                {analysisResults[activeModule as ExpertPersona]!.korean}
                                            </div>
                                        </div>
                                        <div className="bg-[#050509] border border-slate-800 rounded-xl p-6 opacity-80">
                                            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
                                                <h4 className="text-xs font-bold text-slate-500 uppercase">English Report</h4>
                                                <button onClick={() => copyText(analysisResults[activeModule as ExpertPersona]!.english)} className="text-slate-500 hover:text-white"><Copy size={14}/></button>
                                            </div>
                                            <div className="font-mono text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">
                                                {analysisResults[activeModule as ExpertPersona]!.english}
                                            </div>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    )}
                    
                    {error && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-50 rounded-2xl">
                            <div className="bg-[#1a1a24] border border-red-500/30 rounded-xl p-6 max-w-md text-center shadow-2xl">
                                <div className="text-red-400 font-bold mb-2">Analysis Error</div>
                                <p className="text-sm text-slate-300 mb-4">{error}</p>
                                <button onClick={() => updateState({ error: null })} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded text-sm text-white font-bold">확인</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
      </div>

        {/* Lightbox */}
        {lightboxImage && (
            <div 
                className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
                onClick={() => setLightboxImage(null)}
            >
                <button className="absolute top-4 right-4 text-white/50 hover:text-white" onClick={() => setLightboxImage(null)}><X size={32}/></button>
                <img src={lightboxImage} alt="Full View" className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()}/>
            </div>
        )}
    </div>
  );
}

