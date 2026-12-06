
import { MenuType, MenuConfig } from './types';

export const MENUS: MenuConfig[] = [
  {
    id: MenuType.DRAWING_TO_REAL,
    label: '1. 드로잉 → 패션 룩북(실사)',
    description: '디자인 스케치를 100% 실사 패션 화보/룩북으로 변환',
  },
  {
    id: MenuType.ANIME_TO_REAL,
    label: '2. 일러스트 → 패션 화보(Raw)',
    description: '2D 캐릭터나 일러스트를 모공과 솜털이 보이는 무보정 직찍(Raw Photo) 스타일로 변환',
  },
  {
    id: MenuType.REAL_TO_DRAWING,
    label: '3. 실사 → 디자인 스케치',
    description: '실제 의상 착용 사진을 디자인 작업지시서용 정밀 스케치로 변환',
  },
  {
    id: MenuType.REAL_TO_ANIME,
    label: '4. 실사 → 패션 일러스트',
    description: '실사 룩북을 감각적인 패션 일러스트레이션/웹툰 스타일로 변환',
  },
];

export const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4'] as const;

// Note: Gemini safety filter is too strict for legitimate fashion imagery - even minor skin exposure causes generation failures. Lowered here for fashion product photos only.
// ---------------------------------------------------------------------------
// SYSTEM PROMPTS (For User Copy)
// ---------------------------------------------------------------------------

export const SYSTEM_PROMPTS: Record<MenuType, string> = {
  [MenuType.DRAWING_TO_REAL]: `
ROLE: Professional Fashion Photographer.
TASK: Convert the input line drawing into a **RAW FASHION PHOTOGRAPH**.

**INSTRUCTIONS**:
1. **Pose**: Match the drawing exactly.
2. **Realism**: Skin texture must be visible (pores, not smooth).
3. **Clothing**: If vague, use high-end swimwear/lingerie to show body structure.
`,

  [MenuType.ANIME_TO_REAL]: `
ROLE: Raw Digital Camera Sensor (CCD/CMOS).
TASK: Capture **UNEDITED REALITY**.

**[DIGICAM PROTOCOL]**
1. **TEXTURE**:
   - **Skin**: Hyper-realistic pores, peach fuzz, natural unevenness.
   - **NO**: Smooth skin, plastic look, beauty filters.
2. **LIGHTING**: Direct Flash or Hard Sunlight. Avoid soft "painting" light.
3. **QUALITY**: Add slight ISO noise/grain to mimic a real photo.
4. **STYLE**: Candid, Raw, Straight from camera.
`,

  [MenuType.REAL_TO_DRAWING]: `
ROLE: Technical Fashion Illustrator.
TASK: Convert Fashion Photo into Technical Design Sketch (Flat).
Focus: Seams, stitching, fabric drape. Style: Clean pencil lines.
`,

  [MenuType.REAL_TO_ANIME]: `
ROLE: Webtoon Artist.
TASK: Convert Real Photo into Stylish Webtoon Character.
Style: High-Teen / Street Fashion / Pop Art.
`
};
