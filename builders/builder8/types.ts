
export type ConversionMode = 'realToDrawing' | 'drawingToReal';

export interface TransformationSettings {
  // Real -> Drawing options
  lineThickness: 'thin' | 'medium' | 'thick';
  lineColor: 'black' | 'gray' | 'custom';
  customColorValue: string;
  abstractionLevel: 'low' | 'medium' | 'high';

  // Drawing -> Real options
  realismLevel: 'low' | 'medium' | 'high';
  lightingStyle: 'studio' | 'natural' | 'dark';
  backgroundStyle: 'white' | 'solid' | 'interior';
}

export interface GenerateImageResult {
  imageBase64: string;
  mimeType: string;
}

export interface AppState {
  inputImage: string | null; // Data URL
  outputImage: string | null; // Data URL
  isProcessing: boolean;
  error: string | null;
  mode: ConversionMode;
  settings: TransformationSettings;
}

// --- Universal Converter Types ---
export enum ConverterMode {
  SKETCH_TO_REAL = 'SKETCH_TO_REAL',
  REAL_TO_SKETCH = 'REAL_TO_SKETCH',
  REAL_TO_LINEART = 'REAL_TO_LINEART',
  REAL_TO_TECH = 'REAL_TO_TECH',
}

export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export type ModelType = 'gemini-3.1-flash-image-preview' | 'gemini-3-pro-image-preview';

export interface TabState {
  inputImage: string | null;
  prompt: string;
  outputImage: string | null;
  isGenerating: boolean;
  aspectRatio: AspectRatio;
  model: ModelType;
}

export interface UniversalConverterState {
  activeMode: ConverterMode;
  tabStates: Record<ConverterMode, TabState>;
}

export interface ConverterMenuConfig {
    id: ConverterMode;
    label: string;
    description: string;
}
