
export enum MenuType {
  DRAWING_TO_REAL = 'DRAWING_TO_REAL',
  ANIME_TO_REAL = 'ANIME_TO_REAL',
  REAL_TO_DRAWING = 'REAL_TO_DRAWING',
  REAL_TO_ANIME = 'REAL_TO_ANIME',
}

export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

export type ModelType = 'gemini-2.5-flash-image' | 'gemini-3-pro-image-preview';

export type ImageSize = '1K' | '2K' | '4K';

export interface TabState {
  inputImage: string | null; // Base64
  bgImage: string | null; // Base64
  prompt: string;
  outputImage: string | null; // Base64
  isGenerating: boolean;
  aspectRatio: AspectRatio;
  model: ModelType;
  imageSize: ImageSize;
}

export interface MenuConfig {
  id: MenuType;
  label: string;
  description: string;
}

export interface RealityArchitectState {
  activeMenu: MenuType;
  tabStates: Record<MenuType, TabState>;
}
