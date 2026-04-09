
import { GoogleGenAI, Modality } from "@google/genai";

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

// Use a factory function to ensure we always use the latest API_KEY from process.env
const getAi = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

const GENIUS_INSIGHT_FRAMEWORKS = `
## 1. 천재적 통찰 도출 공식 (Genius Insight Formula)
GI = (O × C × P × S) / (A + B)
- O(Observation): 관찰의 깊이, C(Connection): 연결의 독창성, P(Pattern): 패턴 인식 능력, S(Synthesis): 종합적 사고
- A(Assumption): 고정관념 수준, B(Bias): 편향 정도

## 2. 다차원적 분석 프레임워크
MDA = Σ[Di × Wi × Ii]
- D1(시간), D2(공간), D3(추상), D4(인과), D5(계층)

## 3. 창의적 연결 매트릭스
CC = |A ∩ B| + |A ⊕ B| + f(A→B)
- 직접적, 간접적, 역설적, 메타포적, 시스템적 연결 탐색

## 4. 문제 재정의 알고리즘
PR = P₀ × T(θ) × S(φ) × M(ψ)
- 관점 회전, 범위 조정, 메타 레벨 이동

## 5. 혁신적 솔루션 생성 공식
IS = Σ[Ci × Ni × Fi × Vi] / Ri
- 새로운 조합, 차용, 제약 활용, 역방향 사고

## 6. 인사이트 증폭 공식
IA = I₀ × (1 + r)ⁿ × C × Q
- Why 5번 반복, What if, How might we 질문

## 7. 사고의 진화 방정식
TE = T₀ + ∫[L(t) + E(t) + R(t)]dt
- 학습, 경험, 반성적 사고의 축적

## 8. 복잡성 해결 매트릭스
CS = det|M| × Σ[Si/Ci] × ∏[Ii]
- 분해, 관계 매핑, 레버리지 포인트 식별

## 9. 직관적 도약 공식
IL = (S × E × T) / (L × R)
- 정적 사고, 경험 축적, 직관 신뢰

## 10. 통합적 지혜 공식
IW = (K + U + W + C + A) × H × E
- 지식, 이해, 지혜, 공감, 실행, 겸손, 윤리
`;

export const suggestImagePrompt = async (
    idea: string,
    category: string,
    baseInstructions: string
): Promise<{ english: string; korean: string }> => {
    try {
        const ai = getAi();
        const prompt = `
You are a world-class professional photographer, art director, and expert AI prompt engineer.

**Thinking Framework:**
Apply the following "Genius Insight Formulas" to brainstorm the visual concept:
${GENIUS_INSIGHT_FRAMEWORKS}

**User's Core Idea:** "${idea}"
**Desired Style Category:** "${category}"

**Reference Knowledge (Lighting - Soft Light):**
"소프트 라이트(soft light)는 부드러운 그림자를 만드는 조명으로, 얼굴을 부드럽고 자연스럽게 보이게 하는 효과를 줍니다."

**Your Task:**
Transform the user's simple idea into a highly detailed, professional image generation prompt.

**Output Format:**
You must output the result in JSON format with exactly two keys:
1. "english": The final consolidated prompt string.
2. "korean": A natural Korean translation of the "english" prompt.
`;

        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
            }
        });

        const text = response.text;
        if (!text) throw new Error("No response from AI");
        
        try {
            return JSON.parse(text);
        } catch (e) {
            // Extract JSON from potential markdown code blocks or raw text
            const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*?\}/);
            if (!jsonMatch) throw new Error("No JSON found in response");
            
            const jsonString = jsonMatch[1] || jsonMatch[0];
            return JSON.parse(jsonString);
        }

    } catch (error) {
        console.error("Error suggesting prompt:", error);
        throw error;
    }
};

export const generateImage = async (
    prompt: string,
    imagePart: { mimeType: string; data: string } | null,
    synthesisParts: { mimeType: string; data: string }[] | null,
    editMode: string,
    aspectRatio: string,
    isPro: boolean = false,
    posePart: { mimeType: string; data: string } | null = null,
    backgroundPart: { mimeType: string; data: string } | null = null,
    imageSize: string = '1K'
): Promise<string> => {
    try {
        const ai = getAi();
        const model = isPro ? 'gemini-3-pro-image-preview' : 'gemini-3.1-flash-image-preview';
        
        const parts: any[] = [];
        
        // CRITICAL UPDATE: Strict Order Enforcement for 1 -> 2 -> 3 -> 4
        // The model pays most attention to the first image as the "Base" or "Subject".
        
        // 1. Add Main Image (Model/Subject) - Input 1
        if (imagePart) {
            parts.push({
                inlineData: {
                    mimeType: imagePart.mimeType === 'image/apng' ? 'image/png' : imagePart.mimeType,
                    data: imagePart.data
                }
            });
        }

        // 2. Add Synthesis Images (Clothing/Objects) - Input 2
        if (synthesisParts && synthesisParts.length > 0) {
            synthesisParts.forEach(part => {
                parts.push({
                    inlineData: {
                        mimeType: part.mimeType === 'image/apng' ? 'image/png' : part.mimeType,
                        data: part.data
                    }
                });
            });
        }
        
        // 3. Add Pose Image (Reference) - Input 3
        if (posePart) {
            parts.push({
                inlineData: {
                    mimeType: posePart.mimeType === 'image/apng' ? 'image/png' : posePart.mimeType,
                    data: posePart.data
                }
            });
        }

        // 4. Add Background Image (Reference) - Input 4
        if (backgroundPart) {
             parts.push({
                inlineData: {
                    mimeType: backgroundPart.mimeType === 'image/apng' ? 'image/png' : backgroundPart.mimeType,
                    data: backgroundPart.data
                }
            });
        }

        // 5. Add Text Prompt - Input 5
        parts.push({ text: prompt });

        // Aspect Ratio Config
        const imageConfig: any = {};
        if (aspectRatio && aspectRatio !== 'original') {
            imageConfig.aspectRatio = aspectRatio;
        }
        
        // Image Size Config (Only for Pro)
        if (isPro && imageSize) {
            imageConfig.imageSize = imageSize;
        }

        const response = await ai.models.generateContent({
            model: model,
            contents: { parts },
            config: {
                // CRITICAL: Force image modality to prevent text chat responses
                responseModalities: [Modality.IMAGE], 
                imageConfig
            },
        });

        if (response.candidates && response.candidates.length > 0) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    return part.inlineData.data;
                }
            }
        }
        
        // Check for refusal text
        const textResponse = response.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textResponse) {
             throw new Error(`AI가 이미지를 생성하지 못했습니다: ${textResponse}`);
        }

        throw new Error("API did not return an image.");

    } catch (error) {
        console.error("Error calling Gemini API for image generation:", error);
        let errorMessage = "이미지 생성에 실패했습니다.";
        if (error instanceof Error) {
            if (error.message.includes('SAFETY')) {
                errorMessage = "이미지 생성이 중단되었습니다 (사유: SAFETY). 입력 이미지가 너무 선정적이거나, 프롬프트가 안전 정책을 위반했을 수 있습니다.";
            } else if (error.message.includes('429') || error.message.includes('Quota')) {
                errorMessage = "API 호출 할당량이 초과되었습니다.";
            } else {
                errorMessage = error.message;
            }
        }
        throw new Error(errorMessage);
    }
};

export const generateImageWithImagen = async (
    prompt: string,
    aspectRatio: string,
    isPro: boolean = false,
    imageSize: string = '1K'
): Promise<string> => {
    try {
        const ai = getAi();
        // Fallback to gemini-3.1-flash-image-preview if Imagen is not desired, 
        // but typically 'generateImages' is for Imagen. 
        // Here we use generateContent with image modality for consistency with the new Gemini Nano Banana models.
        // If specific Imagen model is needed: 'imagen-3.0-generate-001' (if available)
        
        const model = isPro ? 'gemini-3-pro-image-preview' : 'gemini-3.1-flash-image-preview';
        
        const imageConfig: any = {};
        if (aspectRatio && aspectRatio !== 'original') {
            imageConfig.aspectRatio = aspectRatio;
        }
        
        // Image Size Config (Only for Pro)
        if (isPro && imageSize) {
            imageConfig.imageSize = imageSize;
        }

        const response = await ai.models.generateContent({
            model: model,
            contents: { parts: [{ text: prompt }] },
            config: {
                responseModalities: [Modality.IMAGE],
                imageConfig
            }
        });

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

        throw new Error("API did not return an image.");

    } catch (error) {
        console.error("Error calling Gemini API for text-to-image:", error);
        throw error;
    }
};

export const generateStrategy = async (
    prompt: string,
    mediaParts: { mimeType: string; data: string }[],
    analysisMode: string,
    useSearchGrounding: boolean,
    responseSchema?: any
): Promise<string> => {
    try {
        const ai = getAi();
        // Select Model
        let model = 'gemini-3-flash-preview'; // Standard (UPGRADED to 3.0 Flash)
        if (analysisMode === 'quick') model = 'gemini-2.0-flash'; // Quick mode uses 2.0 Flash
        if (analysisMode === 'deep') model = 'gemini-3-pro-preview'; // Standard Deep is 3.0 Pro

        const parts: any[] = [];
        mediaParts.forEach(part => {
            parts.push({
                inlineData: {
                    mimeType: part.mimeType === 'image/apng' ? 'image/png' : part.mimeType,
                    data: part.data
                }
            });
        });
        parts.push({ text: prompt });

        const tools: any[] = [];
        if (useSearchGrounding) {
            tools.push({ googleSearch: {} });
        }

        const config: any = {
            tools: tools.length > 0 ? tools : undefined,
        };

        if (responseSchema) {
            config.responseMimeType = "application/json";
            config.responseSchema = responseSchema;
        }
        
        const response = await ai.models.generateContent({
            model: model,
            contents: { parts },
            config: config
        });

        return response.text || "분석 결과를 생성하지 못했습니다.";
    } catch (error) {
        console.error("Strategy generation error:", error);
        throw error;
    }
};

export const translateToKorean = async (text: string): Promise<string> => {
    try {
        const ai = getAi();
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Translate the following text to natural, professional Korean. Maintain the markdown format:\n\n${text}`
        });
        return response.text || text;
    } catch (error) {
        return text;
    }
};
