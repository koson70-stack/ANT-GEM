import React from 'react';
import { Settings, ArrowRightLeft } from 'lucide-react';
import { TransformationSettings, ConversionMode } from '../types';

interface ControlPanelProps {
  mode: ConversionMode;
  setMode: (mode: ConversionMode) => void;
  settings: TransformationSettings;
  setSettings: React.Dispatch<React.SetStateAction<TransformationSettings>>;
  onConvert: () => void;
  isProcessing: boolean;
  disabled: boolean;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  mode,
  setMode,
  settings,
  setSettings,
  onConvert,
  isProcessing,
  disabled
}) => {
  const updateSetting = <K extends keyof TransformationSettings>(key: K, value: TransformationSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6 p-6 bg-white rounded-xl shadow-sm border border-slate-200">
      
      {/* Direction Selection */}
      <div>
        <div className="flex items-center gap-2 mb-3 text-slate-800 font-semibold">
          <ArrowRightLeft size={20} className="text-indigo-600" />
          <h3>변환 방향 선택</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => setMode('realToDrawing')}
            disabled={disabled}
            className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
              mode === 'realToDrawing'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 hover:border-slate-300 text-slate-600'
            }`}
          >
            실사 → 드로잉 변환
          </button>
          <button
            onClick={() => setMode('drawingToReal')}
            disabled={disabled}
            className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
              mode === 'drawingToReal'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 hover:border-slate-300 text-slate-600'
            }`}
          >
            드로잉 → 실사 변환
          </button>
        </div>
      </div>

      {/* Style Settings */}
      <div className="pt-4 border-t border-slate-100">
        <div className="flex items-center gap-2 mb-4 text-slate-800 font-semibold">
          <Settings size={20} className="text-indigo-600" />
          <h3>스타일 설정</h3>
        </div>

        {mode === 'realToDrawing' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm text-slate-600 font-medium">선 두께</label>
              <div className="flex gap-2">
                {['thin', 'medium', 'thick'].map((opt) => (
                  <button
                    key={opt}
                    onClick={() => updateSetting('lineThickness', opt as any)}
                    disabled={disabled}
                    className={`flex-1 py-2 text-xs rounded-md border ${
                      settings.lineThickness === opt
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt === 'thin' ? '얇게' : opt === 'medium' ? '보통' : '두껍게'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-600 font-medium">선 색상</label>
              <div className="flex gap-2 items-center">
                {['black', 'gray', 'custom'].map((opt) => (
                  <button
                    key={opt}
                    onClick={() => updateSetting('lineColor', opt as any)}
                    disabled={disabled}
                    className={`flex-1 py-2 text-xs rounded-md border ${
                      settings.lineColor === opt
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt === 'black' ? '검정' : opt === 'gray' ? '회색' : '사용자 지정'}
                  </button>
                ))}
                {settings.lineColor === 'custom' && (
                  <input
                    type="color"
                    value={settings.customColorValue}
                    onChange={(e) => updateSetting('customColorValue', e.target.value)}
                    disabled={disabled}
                    className="h-9 w-9 p-0 border-0 rounded cursor-pointer"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-600 font-medium">추상화 정도</label>
              <input
                type="range"
                min="0"
                max="2"
                step="1"
                value={settings.abstractionLevel === 'low' ? 0 : settings.abstractionLevel === 'medium' ? 1 : 2}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  updateSetting('abstractionLevel', val === 0 ? 'low' : val === 1 ? 'medium' : 'high');
                }}
                disabled={disabled}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <div className="flex justify-between text-xs text-slate-400">
                <span>낮음</span>
                <span>보통</span>
                <span>높음</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm text-slate-600 font-medium">사실성 정도</label>
              <div className="flex gap-2">
                {['low', 'medium', 'high'].map((opt) => (
                  <button
                    key={opt}
                    onClick={() => updateSetting('realismLevel', opt as any)}
                    disabled={disabled}
                    className={`flex-1 py-2 text-xs rounded-md border ${
                      settings.realismLevel === opt
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt === 'low' ? '낮음' : opt === 'medium' ? '보통' : '높음'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-600 font-medium">조명 스타일</label>
              <select
                value={settings.lightingStyle}
                onChange={(e) => updateSetting('lightingStyle', e.target.value as any)}
                disabled={disabled}
                className="w-full p-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-slate-900"
              >
                <option value="studio" className="bg-white text-slate-900">스튜디오 조명</option>
                <option value="natural" className="bg-white text-slate-900">자연광</option>
                <option value="dark" className="bg-white text-slate-900">어두운 조명</option>
              </select>
            </div>

             <div className="space-y-2">
              <label className="text-sm text-slate-600 font-medium">배경</label>
              <select
                value={settings.backgroundStyle}
                onChange={(e) => updateSetting('backgroundStyle', e.target.value as any)}
                disabled={disabled}
                className="w-full p-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-slate-900"
              >
                <option value="white" className="bg-white text-slate-900">흰 배경</option>
                <option value="solid" className="bg-white text-slate-900">단색 배경</option>
                <option value="interior" className="bg-white text-slate-900">간단한 실내</option>
              </select>
            </div>
          </div>
        )}
      </div>

      <button
        onClick={onConvert}
        disabled={disabled || isProcessing}
        className={`w-full py-3 rounded-xl font-bold text-lg shadow-md transition-all transform active:scale-[0.98] ${
          disabled 
            ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
            : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 hover:shadow-lg'
        }`}
      >
        {isProcessing ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            변환 중...
          </span>
        ) : (
          '변환하기'
        )}
      </button>
    </div>
  );
};

export default ControlPanel;