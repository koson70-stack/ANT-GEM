
import React, { useState, useEffect } from 'react';
import { MenuType, TabState, AspectRatio, ModelType, RealityArchitectState, ImageSize } from './types';
import { MENUS, ASPECT_RATIOS, SYSTEM_PROMPTS } from './constants';
import { ImageUploader } from './components/ImageUploader';
import { generateTransformedImage, verifyApiKey } from './services/geminiService';
import { copyToClipboard } from './utils';

const INITIAL_TAB_STATE: TabState = {
  inputImage: null,
  bgImage: null,
  prompt: '',
  outputImage: null,
  isGenerating: false,
  aspectRatio: '1:1',
  model: 'gemini-2.5-flash-image',
  imageSize: '1K'
};

// UPDATED: Default menu is now Menu 2 (ANIME_TO_REAL)
const INITIAL_STATE: RealityArchitectState = {
  activeMenu: MenuType.ANIME_TO_REAL, 
  tabStates: {
    [MenuType.DRAWING_TO_REAL]: { ...INITIAL_TAB_STATE },
    [MenuType.ANIME_TO_REAL]: { ...INITIAL_TAB_STATE },
    [MenuType.REAL_TO_DRAWING]: { ...INITIAL_TAB_STATE },
    [MenuType.REAL_TO_ANIME]: { ...INITIAL_TAB_STATE },
  }
};

interface RealityArchitectProps {
    state: RealityArchitectState;
    onStateChange: (updater: RealityArchitectState | ((prevState: RealityArchitectState) => RealityArchitectState)) => void;
}

export default function RealityArchitect({ state, onStateChange }: RealityArchitectProps) {
  // Safe Fallback for State to prevent "Cannot read properties of undefined"
  const safeState = state && Object.keys(state).length > 0 ? state : INITIAL_STATE;
  const activeMenu = safeState.activeMenu || INITIAL_STATE.activeMenu;
  const tabStates = safeState.tabStates || INITIAL_STATE.tabStates;

  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [keyStatus, setKeyStatus] = useState<'unknown' | 'valid' | 'invalid'>('unknown');
  
  const handleVerifyKey = async () => {
    if (!process.env.API_KEY) return;
    setIsVerifying(true);
    const isValid = await verifyApiKey(process.env.API_KEY);
    setKeyStatus(isValid ? 'valid' : 'invalid');
    setIsVerifying(false);
    alert(isValid ? 'API 키가 정상적으로 연결되었습니다.' : 'API 키 연결에 실패했습니다. 키를 확인해주세요.');
  };

  const setActiveMenu = (menu: MenuType) => {
      onStateChange(prev => {
        const base = { ...INITIAL_STATE, ...prev };
        return { ...base, activeMenu: menu };
      });
  };

  const updateCurrentTab = (updates: Partial<TabState>) => {
    onStateChange(prev => {
        const base = { ...INITIAL_STATE, ...prev };
        const currentTabs = base.tabStates || INITIAL_STATE.tabStates;
        
        return {
            ...base,
            tabStates: {
                ...currentTabs,
                [activeMenu]: { 
                    ...(currentTabs[activeMenu] || INITIAL_TAB_STATE), 
                    ...updates 
                }
            }
        };
    });
  };

  const [showSourceModal, setShowSourceModal] = useState<boolean>(false);

  const currentTab = tabStates[activeMenu] || INITIAL_TAB_STATE;

  const handleGenerate = async () => {
    if (!currentTab.inputImage) {
      alert('원본 이미지를 첨부해주세요.');
      return;
    }
    
    if (!process.env.API_KEY) {
       alert("API Key configuration missing.");
       return;
    }

    updateCurrentTab({ isGenerating: true });

    try {
      const currentKey = process.env.API_KEY;
      
      const result = await generateTransformedImage(
        currentKey,
        activeMenu,
        currentTab.model,
        currentTab.inputImage,
        currentTab.prompt,
        currentTab.bgImage,
        currentTab.aspectRatio,
        currentTab.imageSize // Pass image size
      );

      updateCurrentTab({ outputImage: result });
    } catch (error: any) {
      alert(`생성 실패: ${error.message}`);
    } finally {
      updateCurrentTab({ isGenerating: false });
    }
  };

  const handleReset = () => {
    if (confirm('현재 작업 내용을 모두 초기화하시겠습니까?')) {
        updateCurrentTab({ ...INITIAL_TAB_STATE, model: currentTab.model, imageSize: currentTab.imageSize }); // Keep model selection
    }
  };

  const copySystemLogic = () => {
    const prompt = SYSTEM_PROMPTS[activeMenu];
    copyToClipboard(prompt);
    alert("시스템 핵심 로직(프롬프트)이 클립보드에 복사되었습니다.");
  };

  return (
    <div className="flex-grow flex flex-col h-full bg-[#0B0F19] text-slate-200 font-sans selection:bg-indigo-500/30 overflow-hidden relative">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Pretendard:wght@300;400;500;600;700&display=swap');
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #475569; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* Background Ambience */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-900/10 rounded-full blur-[120px]"></div>
      </div>

      <div className="relative z-10 flex flex-col h-full">
        {/* Header - Minimal & Brand Focused */}
        <header className="flex-none border-b border-white/5 bg-[#0B0F19]/80 backdrop-blur-xl">
          <div className="max-w-[1800px] mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
               <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20 ring-1 ring-white/10">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
               </div>
               <div>
                 <h1 className="text-lg font-bold text-white tracking-tight">
                   Reality Architect <span className="text-xs font-normal text-slate-500 ml-2 border border-slate-700 px-1.5 py-0.5 rounded">v2.5</span>
                 </h1>
               </div>
            </div>
            
            {/* Right side status or extra links */}
            <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
              <button 
                onClick={() => setShowSourceModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/50 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors border border-white/5"
                title="시스템 로직/소스 보기"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                <span className="hidden sm:inline">System Logic</span>
              </button>
              
              <div className="w-px h-4 bg-white/10 mx-1"></div>

              <span className="hidden sm:flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${process.env.API_KEY ? 'bg-green-500' : 'bg-red-500'}`}></span>
                {process.env.API_KEY ? 'System Operational' : 'API Key Missing'}
                {process.env.API_KEY && (
                  <button 
                    onClick={handleVerifyKey}
                    disabled={isVerifying}
                    className="ml-2 text-[10px] px-2 py-0.5 bg-slate-700 hover:bg-slate-600 text-white rounded-full transition-colors"
                  >
                    {isVerifying ? 'Verifying...' : 'Verify'}
                  </button>
                )}
              </span>
            </div>
          </div>
        </header>

        {/* Navigation Bar - Separated to prevent overlap */}
        <div className="flex-none border-b border-white/5 bg-[#0F131F]">
          <div className="max-w-[1800px] mx-auto">
            <nav className="flex overflow-x-auto no-scrollbar">
              {MENUS.map(menu => (
                <button
                  key={menu.id}
                  onClick={() => setActiveMenu(menu.id)}
                  className={`
                    relative group flex-none px-6 py-4 text-sm font-medium transition-all duration-200 outline-none
                    ${activeMenu === menu.id ? 'text-white' : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'}
                  `}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    {menu.label}
                  </span>
                  {activeMenu === menu.id && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-500 shadow-[0_-2px_10px_rgba(99,102,241,0.5)]"></div>
                  )}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Main Content Area */}
        <main className="flex-1 overflow-hidden">
          <div className="max-w-[1800px] mx-auto h-full flex flex-col lg:flex-row">
            
            {/* Left Column: Controls (Scrollable) */}
            <div className="w-full lg:w-[480px] xl:w-[520px] flex-none border-r border-white/5 bg-[#0B0F19] overflow-y-auto custom-scrollbar">
              <div className="p-6 space-y-8">
                
                {/* Section Header */}
                <div>
                   <h2 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
                     {MENUS.find(m => m.id === activeMenu)?.label}
                   </h2>
                   <p className="text-sm text-slate-400 leading-relaxed">
                     {MENUS.find(m => m.id === activeMenu)?.description}
                   </p>
                </div>
                
                {/* API & Model Settings */}
                <div className="p-4 rounded-xl bg-[#131724] border border-white/5 space-y-4">
                   {/* Model Selection */}
                   <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">AI Model Engine</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => updateCurrentTab({ model: 'gemini-2.5-flash-image' })}
                          className={`
                            relative px-3 py-2.5 rounded-lg text-left border transition-all
                            ${currentTab.model === 'gemini-2.5-flash-image' 
                              ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300' 
                              : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:bg-slate-700/50'
                            }
                          `}
                        >
                          <div className="text-xs font-bold">Nano Banana 2.5</div>
                          <div className="text-[10px] opacity-70">Flash (Fast)</div>
                        </button>
                        
                        <button
                          onClick={() => updateCurrentTab({ model: 'gemini-3-pro-image-preview' })}
                          className={`
                            relative px-3 py-2.5 rounded-lg text-left border transition-all
                            ${currentTab.model === 'gemini-3-pro-image-preview' 
                              ? 'bg-purple-600/20 border-purple-500/50 text-purple-300' 
                              : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:bg-slate-700/50'
                            }
                          `}
                        >
                          <div className="text-xs font-bold">Nano Banana 3.0</div>
                          <div className="text-[10px] opacity-70">Pro (High Quality)</div>
                        </button>
                      </div>
                      
                      {/* Resolution Selector for Pro Model */}
                      {currentTab.model === 'gemini-3-pro-image-preview' && (
                        <div className="mt-3 animate-in fade-in slide-in-from-top-2 duration-300">
                            <label className="text-xs font-bold text-purple-300 uppercase tracking-wider mb-2 block flex items-center gap-1">
                                <span>Output Resolution (Pro Only)</span>
                            </label>
                            <div className="flex bg-[#0f111a] rounded-lg p-1 border border-purple-500/20">
                                {(['1K', '2K', '4K'] as ImageSize[]).map((size) => (
                                    <button
                                        key={size}
                                        onClick={() => updateCurrentTab({ imageSize: size })}
                                        className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${
                                            currentTab.imageSize === size 
                                            ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/50' 
                                            : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                                        }`}
                                    >
                                        {size}
                                    </button>
                                ))}
                            </div>
                        </div>
                      )}
                   </div>
                </div>

                {/* Main Input */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12 9 24l-3-12 15-12z"/></svg>
                      A. 포즈/구도 이미지 (Source)
                    </label>
                    {currentTab.inputImage && (
                      <span className="text-[10px] px-2 py-0.5 bg-green-500/10 text-green-400 rounded-full border border-green-500/20">
                        Image Loaded
                      </span>
                    )}
                  </div>
                  <div className="h-[320px]">
                    <ImageUploader
                      key={activeMenu} 
                      image={currentTab.inputImage}
                      onImageChange={(img) => updateCurrentTab({ inputImage: img })}
                      label="이미지 업로드"
                      placeholderText="여기에 이미지를 드래그하거나 붙여넣으세요"
                      className="border-slate-700/50 bg-[#131724]"
                    />
                  </div>
                </div>

                {/* Control Panel */}
                <div className="space-y-6 pt-6 border-t border-white/5">
                  
                  {/* Aspect Ratio */}
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      종횡비 (ASPECT RATIO)
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {ASPECT_RATIOS.map(ratio => (
                        <button
                          key={ratio}
                          onClick={() => updateCurrentTab({ aspectRatio: ratio })}
                          className={`
                            relative py-2.5 text-xs font-medium rounded-lg border transition-all duration-200
                            ${currentTab.aspectRatio === ratio
                              ? 'bg-indigo-600/10 border-indigo-500/50 text-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.15)]'
                              : 'bg-[#131724] border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-300'
                            }
                          `}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Background Reference */}
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                      <span>B. 모델/의상 참조 (Reference)</span>
                    </label>
                    <div className="h-28">
                      <ImageUploader
                        key={`${activeMenu}-bg`}
                        image={currentTab.bgImage}
                        onImageChange={(img) => updateCurrentTab({ bgImage: img })}
                        label="참조 이미지"
                        placeholderText="배경, 인물, 혹은 스타일 참조용"
                        className="border-slate-800 bg-[#131724]"
                        compact
                      />
                    </div>
                  </div>

                  {/* Prompt */}
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      C. 디테일 보정 프롬프트
                    </label>
                    <div className="relative group">
                      <textarea
                        value={currentTab.prompt}
                        onChange={(e) => updateCurrentTab({ prompt: e.target.value })}
                        placeholder="예: 따뜻한 조명, 시네마틱 톤, 85mm 렌즈 효과..."
                        className="w-full h-28 bg-[#131724] border border-slate-800 rounded-xl p-4 text-sm text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500/50 outline-none resize-none placeholder:text-slate-700 transition-all"
                      />
                      <div className="absolute inset-0 rounded-xl bg-indigo-500/5 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity"></div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-4 sticky bottom-0 bg-[#0B0F19] pb-6 border-t border-white/5 z-20">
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
                        flex-1 py-4 rounded-xl font-bold text-white shadow-lg transition-all transform hover:translate-y-[-1px] active:translate-y-[1px] flex items-center justify-center gap-3
                        ${currentTab.isGenerating
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                          : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-indigo-900/20 border border-white/10'
                        }
                      `}
                   >
                      {currentTab.isGenerating ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>처리중...</span>
                        </>
                      ) : (
                        <>
                          <span className="relative flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                          </span>
                          변환 실행
                        </>
                      )}
                   </button>
                </div>
              </div>
            </div>

            {/* Right Column: Output Preview */}
            <div className="flex-1 bg-[#080a11] relative overflow-hidden flex flex-col">
               {/* Grid Pattern Background */}
               <div className="absolute inset-0 opacity-[0.03]" 
                    style={{ 
                      backgroundImage: `linear-gradient(to right, #808080 1px, transparent 1px), linear-gradient(to bottom, #808080 1px, transparent 1px)`,
                      backgroundSize: '40px 40px' 
                    }}>
               </div>
               
               {/* Content */}
               <div className="relative z-10 w-full h-full flex flex-col">
                  {currentTab.outputImage ? (
                    <div className="flex-1 flex flex-col p-8 items-center justify-center animate-in fade-in zoom-in duration-300">
                      <div className="relative max-w-full max-h-[calc(100vh-200px)] group">
                        <img 
                          src={currentTab.outputImage} 
                          alt="Generated Result" 
                          className="max-w-full max-h-full object-contain rounded-lg shadow-2xl shadow-black ring-1 ring-white/10"
                          style={{ maxHeight: 'calc(100vh - 200px)' }}
                        />
                        {/* Overlay Actions */}
                        <div className="absolute bottom-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                          <a 
                            href={currentTab.outputImage} 
                            download={`reality-architect-${Date.now()}.png`}
                            className="bg-white text-black px-4 py-2 rounded-lg font-bold shadow-lg hover:bg-slate-200 flex items-center gap-2 text-sm"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                            Save
                          </a>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-12 text-center select-none">
                       <div className="w-64 h-64 border border-white/5 rounded-full flex items-center justify-center mb-8 relative">
                          <div className="absolute inset-0 border border-white/5 rounded-full animate-pulse"></div>
                          <div className="w-32 h-32 bg-gradient-to-tr from-indigo-500/10 to-purple-500/10 rounded-full blur-2xl"></div>
                          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-slate-700"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                       </div>
                       <h3 className="text-2xl font-light text-slate-300 mb-3 tracking-wide">
                         결과물이 이곳에 표시됩니다
                       </h3>
                       <p className="text-slate-500 max-w-md font-light leading-relaxed">
                         왼쪽 패널에서 이미지를 업로드하고 변환을 시작하세요.<br/>
                         천재적 통찰 공식이 적용된 고품질 이미지가 생성됩니다.
                       </p>
                    </div>
                  )}
               </div>
            </div>

          </div>
        </main>

        {/* Developer / Logic Source Modal */}
        {showSourceModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#131724] border border-white/10 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[80vh]">
              <div className="flex items-center justify-between p-4 border-b border-white/5">
                <div className="flex items-center gap-3">
                   <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
                     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-400"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                   </div>
                   <div>
                     <h3 className="text-white font-bold">System Logic Viewer</h3>
                     <p className="text-xs text-slate-400">Genius Insight Formula & Core Prompts</p>
                   </div>
                </div>
                <button 
                  onClick={() => setShowSourceModal(false)}
                  className="p-2 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
              
              <div className="flex-1 overflow-auto custom-scrollbar p-6 bg-[#0B0F19]">
                <div className="mb-4 p-4 rounded-lg bg-indigo-900/10 border border-indigo-500/20">
                  <h4 className="text-sm font-bold text-indigo-300 mb-1">Source Logic</h4>
                  <p className="text-xs text-indigo-200/70">
                    현재 선택된 모드 <strong>[{MENUS.find(m => m.id === activeMenu)?.label}]</strong>의 핵심 시스템 프롬프트입니다.<br/>
                    이 코드는 AI 모델이 이미지를 생성할 때 사용하는 실제 '설계도'입니다.
                  </p>
                </div>
                
                <pre className="font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap break-words">
                  {SYSTEM_PROMPTS[activeMenu]}
                </pre>
              </div>

              <div className="p-4 border-t border-white/5 flex justify-end gap-3 bg-[#131724] rounded-b-2xl">
                 <button
                   onClick={() => setShowSourceModal(false)}
                   className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                 >
                   닫기
                 </button>
                 <button
                   onClick={copySystemLogic}
                   className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2"
                 >
                   <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                   로직(소스) 복사하기
                 </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
