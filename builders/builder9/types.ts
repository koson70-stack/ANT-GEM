
export enum ImageSize {
  SIZE_1K = '1K',
  SIZE_2K = '2K',
  SIZE_4K = '4K',
}

export enum AspectRatio {
  RATIO_1_1 = '1:1',
  RATIO_2_3 = '2:3',
  RATIO_3_2 = '3:2',
  RATIO_3_4 = '3:4',
  RATIO_4_3 = '4:3',
  RATIO_9_16 = '9:16',
  RATIO_16_9 = '16:9',
  RATIO_21_9 = '21:9',
}

export enum ExpertPersona {
  PHOTOGRAPHER = 'PHOTOGRAPHER',
  CAMERA_ENGINEER = 'CAMERA_ENGINEER',
  FASHION_DESIGNER = 'FASHION_DESIGNER',
  FASHION_MODEL = 'FASHION_MODEL',
}

export interface AnalysisResult {
  english: string;
  korean: string;
}

export interface VideoPromptResult {
  photographer: AnalysisResult;
  engineer: AnalysisResult;
  designer: AnalysisResult;
  model: AnalysisResult;
}

export interface ReversePromptResult {
  english: string;
  korean: string;
  features: string;
}

export type ActiveModule = 'metadata' | 'reverse' | 'video' | ExpertPersona | null;

export interface NanoStudioState {
  // Inputs
  inputImage: string | null; // Data URL
  synthesisImage: string | null; // Data URL (Optional subject for synthesis)
  additionalInfo: string; // Text input
  
  // UI State
  activeModule: ActiveModule;
  
  // Module Processing Status (true if running)
  loadingModules: Record<string, boolean>; 
  
  // Results (Persisted until reset)
  metadataResult: string | null;
  reversePromptResult: ReversePromptResult | null;
  videoPromptResult: VideoPromptResult | null;
  analysisResults: Record<ExpertPersona, AnalysisResult | null>;
  
  // Restoration Generation Settings & Result
  restorationSettings: {
    language: 'english' | 'korean';
    aspectRatio: AspectRatio;
    model: 'gemini-2.5-flash-image' | 'gemini-3-pro-image-preview';
  };
  restorationResultImage: string | null;
  
  error: string | null;
}
