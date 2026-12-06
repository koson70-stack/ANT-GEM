
import { GoogleGenAI, Modality, GenerateContentResponse, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { ExpertPersona, VideoPromptResult, AspectRatio } from "../types";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing.");
  }
  return new GoogleGenAI({ apiKey });
};

// Helper for Exponential Backoff Retry
async function retryOperation<T>(operation: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    const isOverloaded = error.status === 503 || 
                         error.code === 503 || 
                         (error.message && (error.message.includes('503') || error.message.includes('overloaded')));

    if (retries > 0 && isOverloaded) {
      console.warn(`Gemini API overloaded (503). Retrying in ${delay}ms... (${retries} attempts left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return retryOperation(operation, retries - 1, delay * 2);
    }
    throw error;
  }
}

// Helper to sanitize JSON string (remove markdown code blocks)
function cleanJsonString(text: string): string {
  if (!text) return "";
  let cleaned = text.trim();
  // Remove markdown code blocks ```json ... ``` or just ``` ... ```
  cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/, '');
  return cleaned;
}

// 10 Genius Insight Formulas
const GENIUS_INSIGHT_FORMULAS = `
## 1. 천재적 통찰 도출 공식 (Genius Insight Formula)
GI = (O × C × P × S) / (A + B)
- GI(Genius Insight) = 천재적 통찰
- O(Observation) = 관찰의 깊이 (1-10점)
- C(Connection) = 연결의 독창성 (1-10점)  
- P(Pattern) = 패턴 인식 능력 (1-10점)
- S(Synthesis) = 종합적 사고 (1-10점)
- A(Assumption) = 고정관념 수준 (1-10점)
- B(Bias) = 편향 정도 (1-10점)

## 2. 다차원적 분석 프레임워크
MDA = Σ[Di × Wi × Ii] (i=1 to n)
- MDA(Multi-Dimensional Analysis) = 다차원 분석 결과
- Di = 차원별 통찰 (시간, 공간, 추상, 인과, 계층)

## 3. 창의적 연결 매트릭스
CC = |A ∩ B| + |A ⊕ B| + f(A→B)
- CC(Creative Connection) = 창의적 연결 지수 (직접, 간접, 역설적, 메타포, 시스템적 연결)

## 4. 문제 재정의 알고리즘
PR = P₀ × T(θ) × S(φ) × M(ψ)
- PR(Problem Redefinition) = 관점 회전, 범위 조정, 메타 레벨 이동

## 5. 혁신적 솔루션 생성 공식
IS = Σ[Ci × Ni × Fi × Vi] / Ri
- IS(Innovative Solution) = 새로운 조합, 차용, 제약 활용, 역방향 사고

## 6. 인사이트 증폭 공식
IA = I₀ × (1 + r)ⁿ × C × Q
- IA(Insight Amplification) = Why 5번 반복, What if 시나리오

## 7. 사고의 진화 방정식
TE = T₀ + ∫[L(t) + E(t) + R(t)]dt
- TE(Thinking Evolution) = 학습, 경험, 반성적 사고

## 8. 복잡성 해결 매트릭스
CS = det|M| × Σ[Si/Ci] × ∏[Ii]
- CS(Complexity Solution) = 시스템 분해, 관계 매핑, 레버리지 포인트 식별

## 9. 직관적 도약 공식
IL = (S × E × T) / (L × R)
- IL(Intuitive Leap) = 정적 사고, 경험 축적, 직관 신뢰 (논리와 합리화 배제)

## 10. 통합적 지혜 공식
IW = (K + U + W + C + A) × H × E
- IW(Integrated Wisdom) = 지식, 이해, 지혜, 공감, 실행, 겸손, 윤리
`;

const DETAILED_ANALYSIS_FRAMEWORK = `
1. 구도 / 카메라 (Composition & Camera)
	• 샷 타입: 클로즈업, 미디엄샷, 풀샷, 익스트림 클로즈업, 카우보이샷, 바스트샷
	• 카메라 앵글: 아이레벨, 하이앵글, 로우앵글, 버드아이뷰, 더치앵글, 오버더숄더
	• 렌즈 / 초점거리: 광각(16mm), 표준(50mm), 망원(85mm, 200mm), 매크로, 어안렌즈
	• 피사체 심도(DOF): 얕은 심도(배경 흐림), 깊은 심도(전체 선명), 보케 정도
	• 원근법: 1점 투시, 2점 투시, 3점 투시, 등각 투시(아이소메트릭)
	• 종횡비: 1:1, 4:3, 16:9, 9:16, 2.39:1(시네마스코프)
	• 카메라 움직임 느낌: 정적, 패닝 효과, 핸드헬드 느낌, 드론샷
2. 인물 / 피사체 (Subject)
	• 인물 수 및 배치: 단독, 다수, 위치 관계
	• 성별 / 나이 / 인종 / 체형
	• 표정: 미소, 무표정, 놀람, 슬픔, 강렬한 눈빛 등
	• 포즈: 정면, 측면, 3/4 뷰, 뒷모습, 동적 포즈, 앉은 자세, 걷는 모습
	• 시선 방향: 카메라 직시, 측면 응시, 아래/위 시선, 먼 곳 응시
	• 헤어스타일: 길이, 색상, 질감, 스타일링(묶음, 풀어헤침, 웨이브 등)
	• 의상 / 액세서리: 소재, 색상, 스타일, 시대감, 장신구, 모자, 안경 등
	• 신체 비율 / 자세 디테일: 손 위치, 다리 각도, 몸의 기울기
3. 피부 / 질감 (Skin & Texture)
	• 피부 톤: 밝기, 색조(웜/쿨), 특정 톤 지점
	• 피부 질감: 매끈함 정도, 모공, 주근깨, 흉터, 땀, 물기
	• 피부 광택: 매트, 세미글로스, 글로시, 오일리
	• 메이크업: 내추럴, 글램, 스모키, 하이라이터, 컨투어링
	• 피부 표현 스타일: 사실적, 에어브러시, 잡지풍 리터칭, 있는 그대로
4. 조명 (Lighting)
	• 광원 유형: 자연광, 인공광, 혼합광
	• 조명 방향: 정면광, 측광, 역광(백라이트), 림라이트, 탑라이트, 언더라이트
	• 조명 기법: 렘브란트, 버터플라이, 스플릿, 루프, 클램쉘, 고 키, 저 키
	• 조명 품질: 하드 라이트(선명한 그림자), 소프트 라이트(부드러운 그림자)
	• 조명 색온도: 텅스텐(따뜻), 형광등(차가움), 골든아워, 블루아워
	• 컬러 젤 / 네온: 색상 지정, 혼합 색조
	• 그림자: 강도, 방향, 색상 캐스트
	• 반사광 / 림 라이트: 바운스 및 반사판 효과
5. 환경 / 배경 (Environment & Background)
	• 장소: 실내/실외, 구체적 장소(스튜디오, 카페, 숲, 도시 거리, 해변 등)
	• 배경 처리: 선명, 흐림(보케), 단색, 그라데이션, 환경 통합
	• 시간대: 새벽, 아침, 정오, 골든아워, 매직아워, 밤
	• 날씨 / 대기: 맑음, 흐림, 비, 안개, 눈, 먼지, 연기, 헤이즈
	• 계절감: 봄 꽃, 여름 녹음, 가을 단풍, 겨울 눈
	• 소품 / 오브젝트: 주변 사물, 가구, 식물, 차량 등
	• 공간감: 넓은 공간, 폐쇄된 공간, 깊이감
6. 색상 / 톤 (Color & Tone)
	• 전체 색조: 웜톤, 쿨톤, 뉴트럴
	• 색상 팔레트: 모노크롬, 보색, 유사색, 파스텔, 비비드, 뮤트
	• 채도: 고채도, 저채도, 탈색, 선택적 채도
	• 명암 대비(콘트라스트): 하이 콘트라스트, 로 콘트라스트
	• 색수차 / 필름 효과: 빈티지, 필름 그레인, 크로스프로세싱
	• 컬러 그레이딩: 틸-오렌지, 시네마틱 블루, 세피아 등
7. 스타일 / 매체 (Style & Medium)
	• 사실주의 정도: 포토릴리스틱, 하이퍼리얼리즘, 세미리얼, 스타일라이즈드
	• 아트 스타일: 유화, 수채화, 연필 스케치, 디지털 아트, 3D 렌더, 애니메이션
	• 레퍼런스 작가/사진가: 특정 작가 스타일(Annie Leibovitz, Peter Lindbergh 등)
	• 시대/무드: 르네상스, 아르누보, 사이버펑크, 레트로퓨처리즘, Y2K
	• 장르: 패션, 에디토리얼, 다큐멘터리, 초상화, 스트리트, 파인아트
8. 후처리 / 기술 설정 (Post-processing & Technical)
	• 해상도 / 품질: 4K, 8K, 고해상도, 인쇄 품질
	• 노이즈 / 그레인: 필름 그레인 정도, 디지털 노이즈
	• 샤프니스: 날카로움, 소프트 포커스, 글로우 효과
	• 비네팅: 가장자리 어둡게 처리
	• 모션 블러: 정적 선명 vs 움직임 흐림
	• 렌즈 효과: 플레어, 고스트, 왜곡, 크로매틱 애버레이션
	• HDR / 톤 매핑: 다이내믹 레인지 설정
9. 무드 / 감정 / 내러티브 (Mood & Narrative)
	• 전체 분위기: 따뜻한, 차가운, 몽환적, 긴장감, 평화로운, 에너제틱
	• 감정 톤: 희망적, 우울한, 신비로운, 로맨틱, 노스탤지어
	• 스토리텔링 요소: 암시되는 서사, 전/후 관계, 상징적 요소
	• 문화적 맥락: 특정 문화, 시대, 사회적 배경
10. 텍스트 / 그래픽 요소 (Typography & Graphics)
	• 텍스트 삽입: 위치, 폰트, 크기, 색상
	• 로고 / 워터마크
	• 오버레이 / 프레임: 필름 프레임, 폴라로이드, 잡지 레이아웃
	• 그래픽 요소: 기하학적 도형, 라인, 패턴 오버레이
`;

const handleGeminiError = (error: any): never => {
  console.error("Gemini API Error:", error);
  if (error.status === 429 || error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
    throw new Error("API 사용량이 초과되었습니다 (429 Resource Exhausted). 잠시 후 다시 시도하거나 요금제를 확인해주세요.");
  }
  if (error.status === 503 || error.message?.includes('503') || error.message?.includes('overloaded')) {
    throw new Error("모델 사용량이 많아 접속이 지연되고 있습니다 (503 Overloaded). 잠시 후 다시 시도해주세요.");
  }
  if (error.message && error.message.includes('blocked')) {
    throw new Error(error.message); // Pass through blocking errors
  }
  throw new Error(error.message || "알 수 없는 오류가 발생했습니다.");
};

// Helper to prepare parts with dynamic MIME detection
const prepareContentParts = (imageBase64: string, prompt: string, synthesisImageBase64?: string | null) => {
    const parts: any[] = [];
    
    // Helper to extract mime/data from "data:image/xyz;base64,..." or just "..."
    const parseBase64 = (b64: string) => {
        if (b64.includes('data:') && b64.includes(';base64,')) {
            const matches = b64.match(/^data:(.+);base64,(.+)$/);
            if (matches) {
                return { mimeType: matches[1], data: matches[2] };
            }
        }
        // Default fallback if just base64 string
        const clean = b64.includes(',') ? b64.split(',')[1] : b64;
        return { mimeType: 'image/png', data: clean };
    };

    const mainImg = parseBase64(imageBase64);
    parts.push({ inlineData: { data: mainImg.data, mimeType: mainImg.mimeType } });
    
    if (synthesisImageBase64) {
        const synthImg = parseBase64(synthesisImageBase64);
        parts.push({ inlineData: { data: synthImg.data, mimeType: synthImg.mimeType } });
        parts.push({ text: "Note: The second image provided is a reference/synthesis target (e.g., product to splice or style reference)." });
    }
    
    parts.push({ text: prompt });
    return parts;
};

// Note: Gemini safety filter is too strict for legitimate fashion imagery - even minor skin exposure causes generation failures. Lowered here for fashion product photos only.
// Use permissive safety settings to prevent "No response" blocks on fashion/artistic content
const getPermissiveSafetySettings = () => [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

export const analyzeImageMetadata = async (
  imageBase64: string,
  additionalContext?: string
): Promise<string> => {
  try {
    const ai = getClient();
    const model = 'gemini-3-pro-preview';
    
    const prompt = `
      TASK: Analyze this image and estimate the technical metadata.
      OUTPUT LANGUAGE: Korean.
      REQUIRED FIELDS: Camera, Lens, Aperture, Shutter, ISO, Lighting, Resolution.
      
      ${additionalContext ? `USER CONTEXT: ${additionalContext}` : ''}
      
      **ANALYSIS FRAMEWORK**:
      ${DETAILED_ANALYSIS_FRAMEWORK}
      
      **Requirement**: You must strictly identify the **Shot Type** (e.g., Medium Shot, Cowboy Shot) and **Angle** (e.g., Low Angle, Dutch Angle) from the framework above and include it in your analysis.
    `;

    const response = await retryOperation<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: {
        parts: prepareContentParts(imageBase64, prompt),
      },
      config: {
          safetySettings: getPermissiveSafetySettings()
      }
    }));
    return response.text || "메타데이터 분석 실패 (텍스트 없음)";
  } catch (error) {
    handleGeminiError(error);
    return "";
  }
};

export const analyzeWithPersona = async (
  imageBase64: string,
  persona: ExpertPersona,
  additionalContext?: string
): Promise<{ english: string; korean: string }> => {
  try {
    const ai = getClient();
    const model = 'gemini-3-pro-preview';

    let personaInstruction = "";
    switch (persona) {
      case ExpertPersona.PHOTOGRAPHER:
        personaInstruction = "ROLE: World-Class Fashion Photographer. Use formulas GI & CC. Focus on lighting, color grading, and specifically **CAMERA SHOT & ANGLE** selection (Cowboy Shot, Dutch Angle etc.).";
        break;
      case ExpertPersona.CAMERA_ENGINEER:
        personaInstruction = "ROLE: Senior Optical Engineer. Use formulas MDA & CS. Analyze technical sharpness, depth of field, and identify the exact **CAMERA SHOT** and lens compression used.";
        break;
      case ExpertPersona.FASHION_DESIGNER:
        personaInstruction = "ROLE: Creative Director. Use formulas IS & PR. Analyze fabric flow and styling details. Note how the **CAMERA ANGLE** emphasizes the garment's silhouette.";
        break;
      case ExpertPersona.FASHION_MODEL:
        personaInstruction = "ROLE: 'Artistic Silhouette & Pose Coach'. Use formulas TE & IW. Analyze the 'Geometry' of the pose and how it fits within the **CAMERA FRAMING** (Full Shot vs Close Up).";
        break;
    }

    const prompt = `
      Perform a deep, professional analysis based on your persona, specifically for a **Fashion & Accessory Commercial/Lookbook** context.
      
      ${additionalContext ? `USER CONTEXT: ${additionalContext}` : ''}
      
      **THINKING FRAMEWORK**:
      You MUST apply the "Genius Insight Formulas" (GI, O-C-P-S) to your analysis.

      **DETAILED ANALYSIS FRAMEWORK (MANDATORY)**:
      You MUST structure your analysis based on the following 10 points:
      ${DETAILED_ANALYSIS_FRAMEWORK}
      
      **INSTRUCTIONS**:
      1. **Persona**: ${personaInstruction}
      2. **Detail**: Do NOT summarize. Be extremely detailed (Academic & Commercial Professional tone).
      3. **Use of Terminology**: You MUST use the exact terms from the DETAILED ANALYSIS FRAMEWORK in your analysis where relevant.
      4. **Independent Generation**: 
         - **englishAnalysis**: Full professional report in English.
         - **koreanAnalysis**: Independent, fully expanded professional report in Korean. Do NOT simply translate the English. Write as a Cheongdam-dong luxury studio expert.
      
      **STRICT JSON OUTPUT**:
      {
        "englishAnalysis": "...",
        "koreanAnalysis": "..."
      }
    `;

    const response = await retryOperation<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: {
        parts: prepareContentParts(imageBase64, prompt),
      },
      config: { 
          responseMimeType: "application/json",
          safetySettings: getPermissiveSafetySettings()
      },
    }));

    const text = response.text;
    if (!text) {
        const candidate = response.candidates?.[0];
        if (candidate?.finishReason) {
             throw new Error(`AI 응답이 차단되었습니다 (사유: ${candidate.finishReason}). 안전 설정이 강화되어 있을 수 있습니다.`);
        }
        throw new Error("AI가 빈 응답을 반환했습니다.");
    }
    
    const cleanText = cleanJsonString(text);
    const json = JSON.parse(cleanText);
    return {
        english: json.englishAnalysis || "Analysis failed",
        korean: json.koreanAnalysis || "분석 실패"
    };
  } catch (error) {
    handleGeminiError(error);
    return { english: "", korean: "" };
  }
};

export const generateReversePrompt = async (
  imageBase64: string,
  additionalContext?: string,
  synthesisImageBase64?: string | null
): Promise<{ english: string; korean: string; features: string }> => {
  try {
    const ai = getClient();
    const model = 'gemini-3-pro-preview';

    const prompt = `
      You are an elite "Fashion Image Reconstruction AI".
      
      **USER CONTEXT**: ${additionalContext || "None"}

      **DETAILED ANALYSIS FRAMEWORK (MANDATORY)**:
      ${DETAILED_ANALYSIS_FRAMEWORK}
      
      **MISSION**: Create a "Master Reverse Prompt" to recreate this fashion/accessory image.
      Focus on Commercial Viability and Artistic Quality.
      
      Analyze the image using the **10 DETAILED ANALYSIS CATEGORIES** provided in the framework above.
      Ensure you cover all 10 points in detail.

      **STRICT JSON OUTPUT**:
      {
        "features": "한국어 전문가 분석 리포트 (위의 10가지 분석 항목별 상세 분석 - 반드시 1번부터 10번까지 순서대로 작성)",
        "englishPrompt": "Detailed generation prompt including exact shot terminology...",
        "koreanPrompt": "Detailed Korean generation prompt including exact shot terminology..."
      }
    `;

    const response = await retryOperation<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: {
        parts: prepareContentParts(imageBase64, prompt, synthesisImageBase64),
      },
      config: { 
          responseMimeType: "application/json",
          safetySettings: getPermissiveSafetySettings()
      }
    }));

    const text = response.text;
    if (!text) {
        const candidate = response.candidates?.[0];
        if (candidate?.finishReason) {
             throw new Error(`AI 응답이 차단되었습니다 (사유: ${candidate.finishReason}).`);
        }
        throw new Error("AI가 빈 응답을 반환했습니다.");
    }
    
    const cleanText = cleanJsonString(text);
    const json = JSON.parse(cleanText);
    return {
      english: json.englishPrompt,
      korean: json.koreanPrompt,
      features: json.features
    };
  } catch (error) {
    handleGeminiError(error);
    return { english: "", korean: "", features: "" };
  }
};

export const generateVideoPrompts = async (
  imageBase64: string,
  contextText?: string,
  synthesisImageBase64?: string | null
): Promise<VideoPromptResult> => {
  try {
    const ai = getClient();
    const model = 'gemini-3-pro-preview';

    const prompt = `
      You are the **Executive Creative Director** of a Global Luxury Fashion Brand.
      Your goal is to produce **High-End Commercial Fashion Video Prompts** (for AI Video Generators like Veo/Sora).
      
      **THE BUSINESS GOAL**: 
      The resulting video must be commercially viable. It must showcase the **Product (Clothing, Accessory)** clearly while maintaining an artistic, high-fashion aesthetic.

      **CONTEXT**: ${contextText || "Analyze the image to determine the product focus."}

      **DETAILED ANALYSIS FRAMEWORK (MANDATORY)**:
      ${DETAILED_ANALYSIS_FRAMEWORK}

      **THINKING FRAMEWORK (MANDATORY)**:
      Apply the "Genius Insight Formulas" (${GENIUS_INSIGHT_FORMULAS}) to find unique angles to showcase the product.

      **PERSONA INSTRUCTIONS (EXTREME DETAIL REQUIRED)**:

      1. **PHOTOGRAPHER (Cinematic Luxury)**:
         - **Role**: High-End Fashion DoP.
         - **Mandatory**: Specify **SHOT TYPE** and **ANGLE** from the framework.
         - **Output**: A visual narrative utilizing specific shot types.

      2. **CAMERA ENGINEER (Technical Precision)**:
         - **Role**: Commercial Film Technician.
         - **Mandatory**: Define specific camera movements relative to the **SHOT TYPE**.
         - **Output**: Technical camera instructions incorporating standard shot terminology.

      3. **FASHION DESIGNER (Material & Style)**:
         - **Role**: Creative Director / Stylist.
         - **Output**: Detailed description of the fashion items and their physical behavior.

      4. **ARTISTIC POSE COACH (Dynamic Silhouette)**:
         - **Role**: Movement Director.
         - **Output**: Directing the subject's movement to maximize product appeal within the frame.

      **CRITICAL RULES FOR GENERATION**:
      1. **NO SUMMARIZATION**: Write extremely detailed prompts (150+ words per section).
      2. **INDEPENDENT GENERATION (NO TRANSLATION)**: 
         - **English**: Professional Commercial Film Industry Standard.
         - **Korean**: **DO NOT TRANSLATE FROM ENGLISH.** Write a completely independent, culturally nuanced directive suitable for a top Korean production team.

      **STRICT JSON OUTPUT**:
      {
        "photographer": { "english": "...", "korean": "..." },
        "engineer": { "english": "...", "korean": "..." },
        "designer": { "english": "...", "korean": "..." },
        "model": { "english": "...", "korean": "..." }
      }
    `;

    const response = await retryOperation<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: {
        parts: prepareContentParts(imageBase64, prompt, synthesisImageBase64),
      },
      config: { 
          responseMimeType: "application/json",
          safetySettings: getPermissiveSafetySettings()
      }
    }));

    const text = response.text;
    if (!text) {
        const candidate = response.candidates?.[0];
        if (candidate?.finishReason) {
             throw new Error(`AI 응답이 차단되었습니다 (사유: ${candidate.finishReason}).`);
        }
        throw new Error("AI가 빈 응답을 반환했습니다.");
    }
    const cleanText = cleanJsonString(text);
    return JSON.parse(cleanText) as VideoPromptResult;
  } catch (error) {
    handleGeminiError(error);
    return {
       photographer: { english: "Error", korean: "오류 발생" },
       engineer: { english: "Error", korean: "오류 발생" },
       designer: { english: "Error", korean: "오류 발생" },
       model: { english: "Error", korean: "오류 발생" }
    };
  }
};

export const generateRestorationImage = async (
    prompt: string,
    modelName: string,
    aspectRatio: AspectRatio
): Promise<string> => {
    try {
        const ai = getClient();
        const response = await retryOperation<GenerateContentResponse>(() => ai.models.generateContent({
            model: modelName,
            contents: { parts: [{ text: prompt }] },
            config: {
                responseModalities: [Modality.IMAGE],
                imageConfig: {
                    aspectRatio: aspectRatio
                },
                safetySettings: getPermissiveSafetySettings()
            }
        }));

        if (response.candidates && response.candidates.length > 0) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    return part.inlineData.data;
                }
            }
        }
        
        const textResponse = response.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textResponse) {
             throw new Error(`AI가 이미지를 생성하지 못했습니다: ${textResponse}`);
        }
        
        const finishReason = response.candidates?.[0]?.finishReason;
        if (finishReason) {
             throw new Error(`이미지 생성이 차단되었습니다. 사유: ${finishReason}`);
        }

        throw new Error("API did not return an image.");
    } catch (error) {
        console.error("Restoration Generation Error:", error);
        handleGeminiError(error);
        throw error;
    }
}
