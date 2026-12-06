
import { TransformationSettings, ConverterMenuConfig, ConverterMode } from './types';

export const DEFAULT_SETTINGS: TransformationSettings = {
  lineThickness: 'medium',
  lineColor: 'black',
  customColorValue: '#000000',
  abstractionLevel: 'medium',
  realismLevel: 'high',
  lightingStyle: 'studio',
  backgroundStyle: 'white',
};

export const PROMPT_REAL_TO_DRAWING_BASE = `Convert the provided realistic image into a simplified, minimalist line drawing. The drawing should abstract the subject (person, animal, or object) into basic geometric shapes and clean outlines. Crucially, accurately reflect and preserve the exact pose, posture, form, and implied movement of the subject from the original image. Emphasize skeletal structure or articulated mannequin-like representation, rather than anatomical detail. Focus on capturing the essential silhouette and relative proportions precisely. Eliminate all textures, shadows, highlights, and fine details. Use a consistent, medium-weight single-color (e.g., black) line. The background should be plain white, ensuring the drawing stands out clearly. Referencing the provided example of a realistic human figure transformed into an articulated, simplified line drawing, mimic the block-like joint structure and smooth, flowing limb connections seen in the example. Output a high-resolution, sharp, and clean vector-like image.`;

// Note: Gemini safety filter is too strict for legitimate fashion imagery - even minor skin exposure causes generation failures. Lowered here for fashion product photos only.
export const PROMPT_DRAWING_TO_REAL_BASE = `Transform the provided line drawing into a HIGH-END COMMERCIAL FASHION PHOTOGRAPH.
The goal is to create a stunning, photorealistic image suitable for a luxury fashion brand lookbook or magazine cover (e.g., Vogue, Elle).
It must look like a photograph taken with a high-resolution medium format camera (e.g., Phase One, Hasselblad).

[CRITICAL REALISM & AESTHETIC REQUIREMENTS]
1. SKIN TEXTURE (NATURAL & HEALTHY):
- Skin must look **REAL yet PRISTINE**.
- Render **natural skin grain and pores**, but ensure the skin tone is even, clean, and healthy.
- AVOID "plastic/wax" smoothness (too fake).
- AVOID "rough/blotchy" texture or excessive imperfections (too gritty/sick).
- Achieve a "pure, hydrated, translucent" skin look common in high-end cosmetics advertising.
- Subtle subsurface scattering to show life under the skin.

2. LIGHTING & ATMOSPHERE:
- Use **Professional Fashion Lighting**: Soft, flattering, yet dimensional (e.g., Butterfly lighting or Rembrant with fill).
- Avoid harsh, gritty shadows that highlight defects excessively.
- Create a clean, sophisticated atmosphere.

[STRUCTURAL ANALYSIS & GENERATION RULES]

1. POSE STRUCTURE (CRITICAL):
- Arms, Legs, Hands, Waist: Precisely replicate the direction, position, and rotation angles from the drawing.
- Feet/Toes: If they are abstract or unrecognizable, substitute with REALISTIC SHOES OR SOCKS suitable for the outfit.
- Hands/Fingers: If they are abstract or unrecognizable, substitute with REALISTIC GLOVES or ensure a natural resting pose to avoid artifacts.
- Center of Gravity: Maintain the physical weight distribution and balance.
- Body Curvature & Joints: Preserve the spinal curvature and exact joint angles.

2. FACE STRUCTURE:
- Orientation: Match head turn, tilt, and gaze direction exactly.
- Features: Align eye position and nose line with the sketch guidelines.
- FACELESS DRAWINGS: If the drawing implies a face but lacks detail, GENERATE A NATURAL, HIGH-QUALITY REALISTIC FACE (Fashion Model Standard) that fits the pose and vibe. Do not leave it blank.

3. OUTFIT & FABRIC (STRICT FALLBACK):
- Design: Follow the cut lines, silhouette, and design logic of the clothing.
- **FALLBACK PROTOCOL (IMPORTANT)**: If the clothing lines in the drawing are **unclear, missing, abstract, or not recognized**, you MUST dress the model in **HIGH-END FASHION SWIMWEAR or LINGERIE**.
  - **Reason**: To clearly reveal and preserve the accurate body pose, curvature, and anatomy depicted in the sketch without generating messy, undefined clothing artifacts.
  - **Style**: Sophisticated, clean, commercial look (e.g., solid color bikini, bodysuit, or lace set).
- Texture: Render realistic material physics (e.g., cotton texture, denim weight, silk drape).
- Skin Ratio: Maintain the exact ratio of exposed skin to clothing as depicted.

4. HAIR STRUCTURE:
- Match the length, flow direction, and volume.
- Render realistic hair texture, individual strands, and lighting interaction (shine/sheen).

5. CAMERA & COMPOSITION:
- Reproduce the shot distance and framing (Full-body vs Half-body).
- Match the angle (Eye-level, Low-angle, or High-angle) implied by the perspective.

6. REALISM CAUTIONS:
- ABSOLUTE PRIORITY: The pose must be identical to the drawing.
- REJECT: Anime style, Cel-shading, Oil painting brushstrokes, Smooth digital art style.
`;

export const CONVERTER_MENUS: ConverterMenuConfig[] = [
    {
        id: ConverterMode.SKETCH_TO_REAL,
        label: '스케치 → 실사',
        description: '거친 스케치를 고품질 실사 이미지로 변환'
    },
    {
        id: ConverterMode.REAL_TO_SKETCH,
        label: '실사 → 스케치',
        description: '실사 이미지를 부드러운 스케치로 변환'
    },
    {
        id: ConverterMode.REAL_TO_LINEART,
        label: '실사 → 라인아트',
        description: '실사 이미지를 깔끔한 라인아트로 변환'
    },
    {
        id: ConverterMode.REAL_TO_TECH,
        label: '실사 → 도면',
        description: '실사 이미지를 기술 도면 스타일로 변환'
    }
];

export const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4'] as const;
