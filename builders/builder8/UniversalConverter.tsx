
import React, { useState, useEffect } from 'react';
import { ConverterMode, TabState, AspectRatio, UniversalConverterState } from './types';
import { CONVERTER_MENUS, ASPECT_RATIOS } from './constants';
import ImageUploader from './components/ImageUploader';
import { generateConvertedImage } from './services/geminiService';

const INITIAL_TAB_STATE: TabState = {
  inputImage: null,
  prompt: '',
  outputImage: null,
  isGenerating: false,
  aspectRatio: '1:1',
  model: 'gemini-2.5-flash-image'
};

const INITIAL_STATE: UniversalConverterState = {
  activeMode: ConverterMode.SKETCH_TO_REAL,
  tabStates: {
    [ConverterMode.SKETCH_TO_REAL]: { ...INITIAL_TAB_STATE },
    [ConverterMode.REAL_TO_SKETCH]: { ...INITIAL_TAB_STATE },
    [ConverterMode.REAL_TO_LINEART]: { ...INITIAL_TAB_STATE },
    [ConverterMode.REAL_TO_TECH]: { ...INITIAL_TAB_STATE },
  }
};

interface UniversalConverterProps {
    state: UniversalConverterState;
    onStateChange: (updater: UniversalConverterState | ((prevState: UniversalConverterState) => UniversalConverterState)) => void;
}

export default function UniversalConverter({ state, onStateChange }: UniversalConverterProps) {
  // Ensure we have a valid state object
  const safeState = state && Object.keys(state).length > 0 ? state : INITIAL_STATE;
  
  const activeMode = safeState.activeMode || INITIAL_STATE.activeMode;
  const tabStates = safeState.tabStates || INITIAL_STATE.tabStates;

  const setActiveMode = (mode: ConverterMode) => {
      onStateChange(prev => {
        const base = (prev && Object.keys(prev).length > 0) ? prev : INITIAL_STATE;
        return {
          ...base,
          activeMode: mode
        };
      });
  };

  const updateCurrentTab = (updates: Partial<TabState>) => {
    onStateChange(prev => {
        const base = (prev && Object.keys(prev).length > 0) ? prev : INITIAL_STATE;
        const currentTabs = base.tabStates || INITIAL_STATE.tabStates;
        const currentActive = base.activeMode || INITIAL_STATE.activeMode;
        
        return {
            ...base,
            tabStates: {
                ...currentTabs,
                [currentActive]: { 
                    ...(currentTabs[currentActive] || INITIAL_TAB_STATE), 
                    ...updates 
                }
            }
        };
    });
  };

  const [apiKey, setApiKey] = useState<string>('');
  const [hasCustomKey, setHasCustomKey] = useState<boolean>(false);

  useEffect(() => {
    if (process.env.API_KEY) setApiKey(process.env.API_KEY);
    checkKeyStatus();
  }, []);

  const checkKeyStatus = async () => {
    const win = window as any;
    if (win.aistudio && await win.aistudio.hasSelectedApiKey()) {
      setHasCustomKey(true);
      if (process.env.API_KEY) setApiKey(process.env.API_KEY);
    }
  };

  const handleConnectKey = async () => {
    const win = window as any;
    if (win.aistudio) {
      try {
        await win.aistudio.openSelectKey();
        await checkKeyStatus();
      } catch (e) {
        console.error("Failed to select key", e);
      }
    }
  };

  const currentTab = tabStates[activeMode] || INITIAL_TAB_STATE;

  const handleGenerate = async () => {
    if (!currentTab.inputImage) {
      alert('이미지를 업로드해주세요.');
      return;
    }
    
    if (!process.env.API_KEY && !apiKey) {
       alert("API Key missing.");
       return;
    }

    updateCurrentTab({ isGenerating: true });

    try {
      const currentKey = process.env.API_KEY || apiKey;
      
      const result = await generateConvertedImage(
        currentKey,
        activeMode,
        currentTab.model,
        currentTab.inputImage,
        currentTab.prompt,
        currentTab.aspectRatio
      );

      updateCurrentTab({ outputImage: result });
    } catch (error: any) {
      alert(`변환 실패: ${error.message}`);
    } finally {
      updateCurrentTab({ isGenerating: false });
    }
  };

  const handleReset = () => {
    if (confirm('현재 작업을 초기화하시겠습니까?')) {
        updateCurrentTab({ ...INITIAL_TAB_STATE, model: currentTab.model }); 
    }
  };

  return (
    <div className="flex-grow flex flex-col h-full bg-[#051311] text-slate-200 font-sans selection:bg-emerald-500/30 overflow-hidden relative">
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #064e3b; border-radius: 3px; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* Background Ambience */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-emerald-900/10 rounded-full blur-[100px]"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-teal-900/10 rounded-full blur-[100px]"></div>
      </div>

      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <header className="flex-none border-b border-white/5 bg-[#051311]/80 backdrop-blur-xl">
          <div className="max-w-[1800px] mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
               <div className="w-9 h-9 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20 ring-1 ring-white/10">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22v-6"/></svg>
               </div>
               <div>
                 <h1 className="text-lg font-bold text-white tracking-tight">
                   Universal Converter <span className="text-xs font-normal text-emerald-500 ml-2 border border-emerald-900/50 px-1.5 py-0.5 rounded">v1.0</span>
                 </h1>
               </div>
            </div>
            
            <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
              <span className={`w-1.5 h-1.5 rounded-full ${apiKey ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
              {apiKey ? 'Ready' : 'No Key'}
            </div>
          </div>
        </header>

        {/* Navigation */}
        <div className="flex-none border-b border-white/5 bg-[#081a17]">
          <div className="max-w-[1800px] mx-auto">
            <nav className="flex overflow-x-auto no-scrollbar">
              {CONVERTER_MENUS.map(menu => (
                <button
                  key={menu.id}
                  onClick={() => setActiveMode(menu.id)}
                  className={`
                    relative group flex-none px-6 py-4 text-sm font-medium transition-all duration-200 outline-none
                    ${activeMode === menu.id ? 'text-white' : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'}
                  `}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    {menu.label}
                  </span>
                  {activeMode === menu.id && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_-2px_10px_rgba(16,185,129,0.5)]"></div>
                  )}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-hidden">
          <div className="max-w-[1800px] mx-auto h-full flex flex-col lg:flex-row">
            
            {/* Left Controls */}
            <div className="w-full lg:w-[480px] flex-none border-r border-white/5 bg-[#051311] overflow-y-auto custom-scrollbar">
              <div className="p-6 space-y-8">
                
                <div>
                   <h2 className="text-xl font-bold text-white mb-1">
                     {CONVERTER_MENUS.find(m => m.id === activeMode)?.label}
                   </h2>
                   <p className="text-sm text-slate-400">
                     {CONVERTER_MENUS.find(m => m.id === activeMode)?.description}
                   </p>
                </div>
                
                {/* Model Settings */}
                <div className="p-4 rounded-xl bg-[#0a1f1c] border border-white/5 space-y-4">
                   <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-400 uppercase">API Connection</span>
                      <button 
                        onClick={handleConnectKey}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${hasCustomKey ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600'}`}
                      >
                        {hasCustomKey ? 'Secure Key' : 'Connect Key'}
                      </button>
                   </div>
                   <div className="space-y-2 pt-2 border-t border-white/5">
                      <span className="text-xs font-bold text-slate-400 uppercase block">Model</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => updateCurrentTab({ model: 'gemini-2.5-flash-image' })}
                          className={`
                            px-3 py-2.5 rounded-lg text-left border transition-all
                            ${currentTab.model === 'gemini-2.5-flash-image' 
                              ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300' 
                              : 'bg-slate-800/50 border-slate-700/50 text-slate-400'
                            }
                          `}
                        >
                          <div className="text-xs font-bold">2.5 Flash</div>
                          <div className="text-[10px] opacity-70">빠름</div>
                        </button>
                        <button
                          onClick={() => updateCurrentTab({ model: 'gemini-3-pro-image-preview' })}
                          className={`
                            px-3 py-2.5 rounded-lg text-left border transition-all
                            ${currentTab.model === 'gemini-3-pro-image-preview' 
                              ? 'bg-teal-600/20 border-teal-500/50 text-teal-300' 
                              : 'bg-slate-800/50 border-slate-700/50 text-slate-400'
                            }
                          `}
                        >
                          <div className="text-xs font-bold">3.0 Pro</div>
                          <div className="text-[10px] opacity-70">고품질</div>
                        </button>
                      </div>
                   </div>
                </div>

                {/* Input */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12 9 24l-3-12 15-12z"/></svg>
                      Input Image
                    </label>
                  </div>
                  <div className="h-[320px]">
                    <ImageUploader
                      image={currentTab.inputImage}
                      onImageChange={(img) => updateCurrentTab({ inputImage: img })}
                      disabled={currentTab.isGenerating}
                    />
                  </div>
                </div>

                {/* Settings */}
                <div className="space-y-6 pt-6 border-t border-white/5">
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Aspect Ratio
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {ASPECT_RATIOS.map(ratio => (
                        <button
                          key={ratio}
                          onClick={() => updateCurrentTab({ aspectRatio: ratio })}
                          className={`
                            py-2.5 text-xs font-medium rounded-lg border transition-all duration-200
                            ${currentTab.aspectRatio === ratio
                              ? 'bg-emerald-600/10 border-emerald-500/50 text-emerald-400'
                              : 'bg-[#0a1f1c] border-slate-800 text-slate-400 hover:border-slate-600'
                            }
                          `}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Additional Instructions (Optional)
                    </label>
                    <textarea
                      value={currentTab.prompt}
                      onChange={(e) => updateCurrentTab({ prompt: e.target.value })}
                      placeholder="예: 연필 선을 더 진하게, 조명을 부드럽게..."
                      className="w-full h-24 bg-[#0a1f1c] border border-slate-800 rounded-xl p-4 text-sm text-slate-200 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/50 outline-none resize-none placeholder:text-slate-700 transition-all"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4 sticky bottom-0 bg-[#051311] pb-6 border-t border-white/5 z-20">
                   <button 
                      onClick={handleReset}
                      className="px-5 py-4 rounded-xl font-semibold text-slate-500 hover:text-white hover:bg-white/5 transition-colors border border-transparent hover:border-white/10"
                      disabled={currentTab.isGenerating}
                   >
                     초기화
                   </button>
                   <button
                      onClick={handleGenerate}
                      disabled={currentTab.isGenerating || !currentTab.inputImage}
                      className={`
                        flex-1 py-4 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-3
                        ${currentTab.isGenerating
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                          : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-900/20'
                        }
                      `}
                   >
                      {currentTab.isGenerating ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>변환 중...</span>
                        </>
                      ) : (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
                          변환 실행
                        </>
                      )}
                   </button>
                </div>
              </div>
            </div>

            {/* Right Output */}
            <div className="flex-1 bg-[#040d0c] relative overflow-hidden flex flex-col">
               <div className="absolute inset-0 opacity-[0.03]" 
                    style={{ 
                      backgroundImage: `linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)`,
                      backgroundSize: '40px 40px' 
                    }}>
               </div>
               
               <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-8">
                  {currentTab.outputImage ? (
                    <div className="relative max-w-full max-h-full group">
                        <img 
                          src={currentTab.outputImage} 
                          alt="Result" 
                          className="max-w-full max-h-[calc(100vh-100px)] object-contain rounded-lg shadow-2xl shadow-black ring-1 ring-white/10"
                        />
                        <div className="absolute bottom-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                          <a 
                            href={currentTab.outputImage} 
                            download={`converted-${Date.now()}.png`}
                            className="bg-white text-black px-4 py-2 rounded-lg font-bold shadow-lg hover:bg-slate-200 flex items-center gap-2 text-sm"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                            저장
                          </a>
                        </div>
                    </div>
                  ) : (
                    <div className="text-center select-none opacity-50">
                       <div className="w-48 h-48 border border-white/5 rounded-full flex items-center justify-center mb-6 mx-auto relative">
                          <div className="w-24 h-24 bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 rounded-full blur-2xl"></div>
                          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-slate-600"><circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 14.14 14.14"/></svg>
                       </div>
                       <h3 className="text-xl font-light text-slate-400 mb-2">결과 대기 중</h3>
                       <p className="text-slate-600 text-sm">이미지를 업로드하고 변환을 시작하세요</p>
                    </div>
                  )}
               </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
