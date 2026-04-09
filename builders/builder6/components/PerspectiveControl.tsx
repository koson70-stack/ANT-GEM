
import React from 'react';
import type { PerspectiveParams } from '../types';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

const ControlSlider: React.FC<SliderProps> = ({ label, value, min, max, step, onChange }) => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between items-center">
        <label className="text-sm text-gray-400">{label}</label>
        <span className="text-sm font-mono bg-gray-900/50 px-2 py-1 rounded-md">{value.toFixed(1)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer range-thumb"
      />
    </div>
  );
};

interface PerspectiveControlProps {
  params: PerspectiveParams;
  setParams: React.Dispatch<React.SetStateAction<PerspectiveParams>>;
  onReset: () => void;
}

export const PerspectiveControl: React.FC<PerspectiveControlProps> = ({ params, setParams, onReset }) => {
  const handleParamChange = (param: keyof PerspectiveParams, value: number) => {
    setParams(prev => ({ ...prev, [param]: value }));
  };

  return (
    <div className="bg-[#1a2035] border border-gray-700/50 rounded-lg p-6 flex flex-col gap-6">
      <style>{`
        .range-thumb::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          background: #8b5cf6;
          cursor: pointer;
          border-radius: 50%;
          border: 2px solid #fff;
        }
        .range-thumb::-moz-range-thumb {
          width: 20px;
          height: 20px;
          background: #8b5cf6;
          cursor: pointer;
          border-radius: 50%;
          border: 2px solid #fff;
        }
      `}</style>
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-blue-300">시점 조정</h2>
        <button onClick={onReset} className="text-sm text-gray-400 hover:text-white transition-colors">초기화</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
        <ControlSlider
          label="Pitch (상하)"
          value={params.pitch}
          min={-90}
          max={90}
          step={1}
          onChange={(v) => handleParamChange('pitch', v)}
        />
        <ControlSlider
          label="Yaw (좌우)"
          value={params.yaw}
          min={-180}
          max={180}
          step={1}
          onChange={(v) => handleParamChange('yaw', v)}
        />
        <ControlSlider
          label="Roll (회전)"
          value={params.roll}
          min={-180}
          max={180}
          step={1}
          onChange={(v) => handleParamChange('roll', v)}
        />
        <ControlSlider
          label="Distance (거리)"
          value={params.distance}
          min={0.5}
          max={5}
          step={0.1}
          onChange={(v) => handleParamChange('distance', v)}
        />
      </div>
    </div>
  );
};
