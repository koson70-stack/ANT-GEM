
export interface PerspectiveParams {
  pitch: number; // Vertical rotation (X-axis)
  yaw: number;   // Horizontal rotation (Y-axis)
  roll: number;  // Barrel roll (Z-axis)
  distance: number; // Camera distance from subject
}

export interface AspectRatio {
  name: string;
  value: string; // 'original', '1:1', '16:9', etc.
}
