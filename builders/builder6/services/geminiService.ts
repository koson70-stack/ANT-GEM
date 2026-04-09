
import { GoogleGenAI, Modality } from "@google/genai";
import { fileToBase64 } from '../utils/fileUtils';
import type { PerspectiveParams } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// [Helper Logic] 수학적 각도를 AI가 이해하는 촬영 감독의 언어로 변환
const describeCameraAngle = (params: PerspectiveParams): string => {
    const { pitch, yaw, distance } = params;
    let descriptions: string[] = [];

    // 1. Pitch (상하 각도) 해석
    if (pitch > 15) descriptions.push("High-angle shot looking down from above");
    else if (pitch < -15) descriptions.push("Low-angle shot looking up from below");
    else descriptions.push("Eye-level shot");

    // 2. Yaw (좌우 회전) 해석
    if (yaw > 15) descriptions.push("viewing the subject's right profile (camera rotated left)");
    else if (yaw < -15) descriptions.push("viewing the subject's left profile (camera rotated right)");
    else descriptions.push("front view");

    // 3. Distance (거리) 해석
    if (distance < 2.0) descriptions.push("Close-up shot");
    else if (distance > 3.0) descriptions.push("Wide shot");
    
    return descriptions.join(", ");
};

export const generateTransformedImage = async (
    imageFile: File,
    params: PerspectiveParams
): Promise<string> => {
    try {
        // [Model Check] 이미지 생성 능력이 가장 뛰어난 모델 사용 권장 (Imagen 3 기반 등)
        // 'gemini-2.0-flash-exp' does not support image output. Using 'gemini-2.5-flash-image'.
        const model = 'gemini-2.5-flash-image'; 
        
        const base64Image = await fileToBase64(imageFile);
        
        // [Logic Upgrade] 각도를 '설명'으로 변환
        const angleDescription = describeCameraAngle(params);

        // [Prompt Logic Update] 각도별 특수 프롬프트 블록 조합
        let specializedBlock = "";
        let negativePrompts = ["flat image", "bad quality"];

        // 1. Extreme High Angle (Pitch > 60)
        if (params.pitch > 60) {
            specializedBlock += `
            [High Angle Block - MANDATORY]
            "(extreme high angle:1.5), (top-down view:1.4), (zenith view), (bird's eye view), looking directly down at subject, (strong foreshortening:1.3), focus on top of head, dramatic composition"
            `;
            negativePrompts.push("eye level view", "normal angle", "low angle", "worm's eye view");
        }

        // 2. Extreme Low Angle (Pitch < -30) - 조건 완화 및 프롬프트 강화
        if (params.pitch < -30) {
            specializedBlock += `
            [Low Angle Block - MANDATORY]
            "(extreme low angle:1.6), (ground level shot:1.5), (camera on the floor), 
            low horizon line, sky taking up 70% of background, 
            (shoes close to camera:1.4), legs appear very long, 
            looking up at giant subject, dramatic perspective, 
            (nadir view)"
            `;
            negativePrompts.push("eye level view", "normal angle", "high angle", "bird's eye view");
        }

        // 3. Back View (Yaw > 150 or Yaw < -150)
        if (Math.abs(params.yaw) > 150) {
            specializedBlock += `
            [Back View Block - MANDATORY]
            "(view from behind:1.5), (back turned to camera:1.4), (dorsal view), showing back of the head, showing back of the jacket, no face visible, mysterious atmosphere, walking away from camera"
            `;
            // 백뷰일 때는 얼굴이 절대 나오면 안 됨 (Face visible 금지)
            negativePrompts.push("(face visible:1.5)", "(profile view)", "front view", "side view");
        }

        const negativePromptBlock = `
        [Negative Prompt - AVOID THESE]
        "${negativePrompts.join(", ")}"
        `;

        // [Prompt Engineering] 2D 변형이 아닌 '3D 재구성'을 위한 프롬프트
        const prompt = `
        You are an expert VFX artist and AI photographer specializing in "Novel View Synthesis".
        
        [Task]
        Re-imagine the provided image as if the camera has moved to a new position. 
        Do NOT just skew or rotate the 2D image plane. You must RECONSTRUCT the subject in 3D space.
        
        [Camera Settings]
        - Target View: ${angleDescription}
        - Technical Specs: Pitch: ${params.pitch.toFixed(1)}°, Yaw: ${params.yaw.toFixed(1)}°, Roll: ${params.roll.toFixed(1)}°
        
        ${specializedBlock}

        ${negativePromptBlock}

        [Critical Instructions]
        1. **Depth Awareness**: Understand the 3D volume of the subject. If rotating to the side or back, generate the hidden parts (e.g., back of head, back of clothes) based on context.
        2. **Inpainting**: You are ALLOWED to generate new visual information (occluded parts) required by the new angle.
        3. **Consistency**: Keep the subject's identity, lighting, and clothing texture consistent with the original image.
        4. **Background**: If the background was flat, extend it naturally. If complex, blur it slightly to focus on the subject's 3D rotation.
        
        Generate the photorealistic result.
        `;

        const imagePart = {
            inlineData: {
                data: base64Image,
                mimeType: imageFile.type
            }
        };
        
        const textPart = { text: prompt };

        const response = await ai.models.generateContent({
            model: model,
            contents: { parts: [imagePart, textPart] },
            config: {
                responseModalities: [Modality.IMAGE],
                // temperature를 약간 낮춰서 원본 일관성을 유지
                temperature: 0.4
            },
        });

        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
        }
        
        const textResponse = response.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textResponse) {
            throw new Error(`AI가 이미지를 생성하지 못했습니다: ${textResponse}`);
        }

        throw new Error("API did not return an image.");

    } catch (error) {
        let errorMessage = "Failed to generate transformed image from Gemini API.";
        if (error instanceof Error) {
             const detailedMsg = error.message || "";
             if (detailedMsg.includes('429') || detailedMsg.includes('Quota') || detailedMsg.includes('RESOURCE_EXHAUSTED')) {
                errorMessage = "API 호출 할당량이 초과되었습니다. 잠시 후 다시 시도하거나, 내일 다시 이용해주세요.";
             } else if (detailedMsg.includes('modalities')) {
                errorMessage = "선택한 모델이 이미지 생성을 지원하지 않습니다. 모델 설정을 확인하세요.";
             } else {
                 errorMessage = detailedMsg;
             }
        }
        console.error("Error calling Gemini API for image transformation:", error);
        throw new Error(errorMessage);
    }
};
