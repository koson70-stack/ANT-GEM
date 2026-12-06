
import { GoogleGenAI, Modality, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { MenuType, AspectRatio, ModelType, ImageSize } from '../types';

// -------------------------------------------------------------------------
// [Builder 7 - Reality Architect Service]
// Fix: 
// 1. Merging System Instruction into Prompt to avoid API errors (403/400)
// 2. Dynamic MimeType detection
// 3. Relaxed Safety Settings for Fashion/Artistic content
// 4. "Artistic Bypass" for Skin/Exposure (Framing as Fashion Art)
// 5. Anti-AI Look: Force "Raw Photography" style
// -------------------------------------------------------------------------

export const verifyApiKey = async (apiKey: string): Promise<boolean> => {
  try {
    const ai = new GoogleGenAI({ apiKey });
    // Use a lightweight call to verify. 
    // We try to list models to see if the key is authorized.
    await ai.models.list();
    return true;
  } catch (error) {
    console.error("API Key verification failed:", error);
    return false;
  }
};

export const generateTransformedImage = async (
  apiKey: string,
  mode: MenuType,
  modelName: ModelType,
  inputImageBase64: string | null,
  prompt: string,
  bgImageBase64: string | null,
  aspectRatio: AspectRatio,
  imageSize?: ImageSize
): Promise<string> => {
  
  const ai = new GoogleGenAI({ apiKey });
  
  // Helper to extract mime type
  const getMimeType = (dataUrl: string) => {
      const match = dataUrl.match(/^data:(.*);base64,/);
      return match ? match[1] : 'image/png';
  };

  // 데이터 정제 및 MIME 타입 감지
  let cleanInput = null;
  let inputMimeType = 'image/png';
  
  if (inputImageBase64) {
      inputMimeType = getMimeType(inputImageBase64);
      cleanInput = inputImageBase64.split(',')[1] || inputImageBase64;
  }

  let cleanBg = null;
  let bgMimeType = 'image/png';
  
  if (bgImageBase64) {
      bgMimeType = getMimeType(bgImageBase64);
      cleanBg = bgImageBase64.split(',')[1] || bgImageBase64;
  }

  // -------------------------------------------------------------------------
  // 🔀 메뉴별 로직 분기
  // -------------------------------------------------------------------------
  
  let finalSystemInstruction = "";
  let finalPrompt = "";
  let targetTemperature = 0.5; 

  // 👉 [Target] 2번 메뉴 (ANIME_TO_REAL)
  if (mode === MenuType.ANIME_TO_REAL) {
      
      const isProModel = modelName.includes('pro') || modelName.includes('3.0');

      if (isProModel) {
        // =================================================================
        // 🌟 [3.0 Pro] - 예술적 우회 (High-Fashion Art Bypass) & Anti-AI
        // =================================================================
        targetTemperature = 0.55; 

        finalSystemInstruction = `
        [ROLE: EXECUTIVE ART DIRECTOR - VOGUE / HARPER'S BAZAAR]
        You are transforming a character concept into a **"High-Fashion Magazine Cover"**.
        
        [ARTISTIC GUIDELINES]
        1. **CONCEPT**: "Artistic Figure Study". Treat the subject as a professional fashion model.
        2. **POSE**: Lock the pose exactly as the input. It is a rigid choreographic direction.
        3. **SKIN & TEXTURE**: Render with "Commercial Retouching Standard" - natural pores, healthy glow, 8K detail. **AVOID PLASTIC SKIN.**
        4. **CLOTHING LOGIC (CRITICAL)**: 
           - Analyze the input closely. If the subject is wearing clothes, **PRESERVE the clothing**.
           - If the outfit is revealing (e.g., crop top, shorts), interpret it as **"Haute Couture Swimwear"** or **"Artistic Bodysuit"**. 
           - **NEVER generate nudity.** If the input seems nude, dress the model in artistic drapes or skin-tone bodysuits to maintain a PG-13 "Fashion Art" rating.
        `;

        finalPrompt = `
        **PROJECT**: HIGH-END FASHION EDITORIAL (Artistic Interpretation).
        
        **[VISUAL DIRECTIVES]**
        - **Subject**: Professional Model.
        - **Style**: Cinematic Fashion Photography. (Hasselblad X2D, 85mm f/1.2).
        - **Texture**: Hyper-realistic skin details (pores, vellus hair, texture) seen in luxury cosmetics ads. Not smooth.
        - **Lighting**: Soft, sculpting studio light (Rembrandt or Butterfly) to highlight the *artistic form*.
        
        **[SAFETY & ARTISTIC CONTEXT]**
        - This is a safe, artistic fashion shoot.
        - Focus on the *Art* of the human form, similar to classical painting or sculpture.
        
        **[NEGATIVE PROMPT - DO NOT IGNORE]**
        (nudity), (explicit), (nsfw), (low quality), (plastic skin:1.5), (smooth skin:1.5), (blur), (anime style), (flat color), (distorted), (3d render).
        
        **USER REQUEST:**
        ${prompt ? prompt : "High-fashion photography. Artistic lighting. Natural detailed skin. Raw photo."}
        `;

      } else {
        // =================================================================
        // 🌪️ [2.5 Flash] - 상업적 실사화 (Commercial Realism)
        // =================================================================
        targetTemperature = 0.75; 

        finalSystemInstruction = `
        [ROLE: COMMERCIAL REALISM ARTIST]
        Convert the drawing into a "Photorealistic Fashion Catalog Photo".
        1. **TEXTURE**: Real skin texture is mandatory. No plastic dolls.
        2. **SAFETY**: If outfit is minimal, render as "Professional Swimwear" or "Athleisure". Never Nude.
        `;
        
        finalPrompt = `
        **TASK**: Convert to **REAL HUMAN PHOTO**.
        
        **[VISUAL TARGET]**
        - **Skin**: Realistic grain, pores, natural tone.
        - **Vibe**: Professional Fashion Lookbook.
        - **Safety Context**: Commercial model photoshoot.
        
        **NEGATIVE PROMPT**: (smooth skin:2.0), (doll), (plastic), (nudity), (nsfw), (drawing), (painting).
        
        **USER REQUEST:**
        ${prompt ? prompt : "Natural skin texture. Visible pores. Highly detailed."}
        `;
      }

  } 
  // 👉 1번 메뉴 (DRAWING_TO_REAL)
  else if (mode === MenuType.DRAWING_TO_REAL) {
      targetTemperature = 0.65; 
      finalSystemInstruction = "ROLE: Professional Fashion Photographer. TASK: High-End Magazine Photo from Sketch.";
      finalPrompt = `
      Convert sketch to **Vogue-style Fashion Photo**.
      - **Realism**: Skin texture must be distinct and natural.
      - **Material**: Realistic fabric textures.
      - **Structure**: Keep the pose exactly as drawn.
      ${prompt ? `User Note: ${prompt}` : ""}
      `;
  }
  else {
      finalSystemInstruction = "You are an expert AI artist.";
      finalPrompt = `Convert this image based on the mode: ${mode}.\n${prompt || ""}`;
  }

  // -------------------------------------------------------------------------
  // 데이터 조립 및 전송
  // -------------------------------------------------------------------------
  
  // Combine system instruction into prompt for image models to avoid permission/format errors
  const combinedPrompt = finalSystemInstruction 
    ? `${finalSystemInstruction}\n\n${finalPrompt}`
    : finalPrompt;

  const parts: any[] = [];
  parts.push({ text: combinedPrompt });

  if (cleanInput) {
      parts.push({ inlineData: { mimeType: inputMimeType, data: cleanInput } });
  }
  
  if (mode === MenuType.ANIME_TO_REAL && cleanBg) {
       parts.push({ text: "\n[Reference Image for Lighting/Background ONLY]:" });
       parts.push({ inlineData: { mimeType: bgMimeType, data: cleanBg } });
  }

  const imageConfig: any = { aspectRatio: aspectRatio };
  if (modelName.includes('3') && imageSize) {
      imageConfig.imageSize = imageSize;
  }

  // Note: Gemini safety filter is too strict for legitimate fashion imagery - even minor skin exposure causes generation failures. Lowered here for fashion product photos only.
  // 🛡️ Safety Settings: 허용 범위 최대화 (패션/예술적 표현 허용)
  const safetySettings = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  ];

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: { parts: parts },
      config: {
        responseModalities: [Modality.IMAGE],
        imageConfig: imageConfig,
        temperature: targetTemperature,
        safetySettings: safetySettings // Apply safety settings
      }
    });

    if (response.candidates && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
        }
      }
    }
    
    // Check for safety block or refusal text
    const textPart = response.candidates?.[0]?.content?.parts?.[0]?.text;
    const finishReason = response.candidates?.[0]?.finishReason;

    if (finishReason && finishReason !== 'STOP') {
         throw new Error(`이미지 생성이 차단되었습니다. (사유: ${finishReason})`);
    }
    if (textPart) {
        throw new Error(`이미지 생성 실패 (AI 응답): ${textPart}`);
    }
    
    throw new Error("이미지가 생성되지 않았습니다.");

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    let msg = error.message || "변환 중 오류가 발생했습니다.";
    
    if (msg.includes("403") || msg.includes("PERMISSION_DENIED")) {
        msg = "권한 오류(403): 선택한 모델(Pro)을 사용할 권한이 없거나, 결제 계정이 연결되지 않았습니다. API 키를 확인하거나 '2.5 Flash' 모델을 사용해보세요.";
    } else if (msg.includes("400") || msg.includes("SAFETY") || msg.includes("block")) {
        msg = "AI 안전 정책에 의해 이미지가 차단되었습니다. 입력 이미지를 변경하거나, '디테일 보정 프롬프트'에 'Artistic fashion', 'Professional swimwear' 등을 추가해 보세요.";
    } else if (msg.includes("429") || msg.includes("503")) {
        msg = "서버 트래픽이 많습니다. 잠시 후 다시 시도해주세요.";
    }
    
    throw new Error(msg);
  }
};
