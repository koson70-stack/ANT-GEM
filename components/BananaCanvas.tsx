
import React, { useState, useCallback, ChangeEvent, useEffect } from 'react';
import { generateImage, generateImageWithImagen, suggestImagePrompt } from '../services/geminiService';
import { fileToBase64 } from '../utils/fileUtils';
import { UploadIcon, SpinnerIcon, SparklesIcon, CloseIcon, EyeIcon, FileDownloadIcon, RefreshIcon, PencilIcon } from './icons';

interface Builder {
    id: string;
    metadata: any;
}

export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export type EditMode = 'text'; 
export type ImageCategory = 'default' | 'realistic' | 'sticker' | 'logo' | 'minimalist' | 'food' | 'architecture' | 'fantasy' | 'vector' | 'watercolor' | '3d';
export type ModelType = 'pro' | 'flash';
export type ImageSize = '1K' | '2K' | '4K';

export interface BananaCanvasState {
    generationPrompt?: string;
    suggestedGenerationPrompt?: string;
    suggestedGenerationPromptKo?: string;
    aspectRatio?: AspectRatio;
    suggestionCategory?: ImageCategory;
    uploadedImage?: File | null;
    synthesisImages?: File[];
    poseImage?: File | null;
    backgroundImage?: File | null; // Added Background Image State
    synthesisPrompt?: string;
    synthesisPromptKo?: string;
    synthesisRatio?: AspectRatio;
    resultImage?: string | null;
    modelType?: ModelType;
    imageSize?: ImageSize; // Added Image Size
}

interface BananaCanvasProps {
    builder: Builder;
    state: BananaCanvasState;
    onStateChange: (updater: BananaCanvasState | ((prevState: BananaCanvasState) => BananaCanvasState)) => void;
}

// REVISED: Cinematography & Camera Angle Focus
const GENIUS_INSIGHT_PROMPT = `
ROLE: Professional Digital Artist & Technical Cinematographer.
TASK: Synthesize inputs into a cohesive photorealistic image while strictly adhering to the spatial geometry of the primary reference.
`;

// NEW: Specialized instruction for Synthesis Suggestion
const SYNTHESIS_SUGGESTION_INSTRUCTION = `
You are an expert AI assisting with Image Synthesis. 
The user provides reference images (Model, Clothing, Pose) and a text prompt to modify the style or background.
Your task: Expand the user's short text into a detailed "Style & Atmosphere" description.
1. Focus on: Lighting, Mood, Background, Texture, Color Palette, Camera Angle.
2. **CRITICAL**: Do NOT describe the main subject (e.g., "a woman", "a man", "a model") because the subject comes from the uploaded images. 
3. Only describe the *setting* and *style* of the output.
`;

const BananaCanvas: React.FC<BananaCanvasProps> = ({ builder, state, onStateChange }) => {
    const {
        generationPrompt = '',
        suggestedGenerationPrompt = '',
        suggestedGenerationPromptKo = '',
        aspectRatio = '1:1',
        suggestionCategory = 'default',
        uploadedImage = null,
        synthesisImages = [],
        poseImage = null,
        backgroundImage = null,
        synthesisPrompt = '',
        synthesisPromptKo = '',
        synthesisRatio = '1:1',
        resultImage = null,
        modelType = 'flash',
        imageSize = '1K'
    } = state;

    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isShowingOriginal, setIsShowingOriginal] = useState(false);
    const [lightboxImage, setLightboxImage] = useState<string | null>(null);
    const [activeUploadArea, setActiveUploadArea] = useState<'original' | 'synthesis' | 'pose' | 'background' | null>(null);

    const updateState = (updates: Partial<BananaCanvasState>) => {
        onStateChange(prevState => ({ ...prevState, ...updates }));
    };

    const ensureApiKey = async () => {
        if (modelType === 'pro' && (window as any).aistudio) {
            try {
                const hasKey = await (window as any).aistudio.hasSelectedApiKey();
                if (!hasKey) {
                    await (window as any).aistudio.openSelectKey();
                }
            } catch (e) {
                console.warn("Failed to check/select API Key", e);
            }
        }
    };

    useEffect(() => {
        const handlePaste = (e: ClipboardEvent) => {
            if (!activeUploadArea) return;
            
            if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0) {
                const filesArray = Array.from(e.clipboardData.files) as File[];
                const newFiles = filesArray.filter(file => file.type.startsWith('image/'));
                
                if (newFiles.length === 0) return;

                if (activeUploadArea === 'original') {
                    updateState({ uploadedImage: newFiles[0], resultImage: null });
                    setIsShowingOriginal(false);
                } else if (activeUploadArea === 'synthesis') {
                    const currentSynthesisImages = synthesisImages || [];
                    updateState({ synthesisImages: [...currentSynthesisImages, ...newFiles] });
                } else if (activeUploadArea === 'pose') {
                    updateState({ poseImage: newFiles[0] });
                } else if (activeUploadArea === 'background') {
                    updateState({ backgroundImage: newFiles[0] });
                }
                setError(null);
            }
        };

        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, [activeUploadArea, synthesisImages]);


    const handleFileChange = (e: ChangeEvent<HTMLInputElement>, target: 'original' | 'synthesis' | 'pose' | 'background') => {
        if (!e.target.files || e.target.files.length === 0) return;
        
        const newFiles = Array.from(e.target.files) as File[];
        
        if (target === 'original') {
            updateState({ uploadedImage: newFiles[0], resultImage: null });
            setIsShowingOriginal(false);
        } else if (target === 'synthesis') {
            updateState({ synthesisImages: [...synthesisImages, ...newFiles] });
        } else if (target === 'pose') {
            updateState({ poseImage: newFiles[0] });
        } else if (target === 'background') {
            updateState({ backgroundImage: newFiles[0] });
        }
        setError(null);
    };
    
    const removeUploadedImage = () => {
        updateState({ uploadedImage: null });
        setIsShowingOriginal(false);
    }

    const removeSynthesisImage = (index: number) => {
        const newImages = [...synthesisImages];
        newImages.splice(index, 1);
        updateState({ synthesisImages: newImages });
    }

    const removeAllSynthesisImages = () => {
        updateState({ synthesisImages: [] });
    }

    const removePoseImage = () => {
        updateState({ poseImage: null });
    }
    
    const removeBackgroundImage = () => {
        updateState({ backgroundImage: null });
    }

    const handleSuggestPrompt = async (promptType: 'generation' | 'synthesis') => {
        let currentPrompt: string;
        
        switch (promptType) {
            case 'generation': currentPrompt = generationPrompt; break;
            case 'synthesis': currentPrompt = synthesisPrompt; break;
            default: currentPrompt = '';
        }

        if (!currentPrompt || !currentPrompt.trim()) {
            setError(`먼저 제안받을 프롬프트의 기본 아이디어를 입력해주세요.`);
            return;
        }
        
        const instructionsToUse = promptType === 'synthesis' 
            ? SYNTHESIS_SUGGESTION_INSTRUCTION 
            : builder.metadata.instructions;

        if (!instructionsToUse) {
            setError('프롬프트 제안을 위한 기본 지침이 설정되지 않았습니다.');
            return;
        }

        setIsLoading(true);
        setLoadingMessage('AI가 더 나은 프롬프트를 구상 중입니다...');
        setError(null);

        try {
            const result = await suggestImagePrompt(currentPrompt, suggestionCategory, instructionsToUse);
            if (promptType === 'generation') {
                updateState({ 
                    suggestedGenerationPrompt: result.english,
                    suggestedGenerationPromptKo: result.korean
                });
            } else if (promptType === 'synthesis') {
                updateState({ 
                    synthesisPrompt: result.english,
                    synthesisPromptKo: result.korean 
                });
            }
        } catch(err) {
            console.error(err);
            setError(err instanceof Error ? err.message : '프롬프트 제안 중 오류가 발생했습니다.');
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };

    const handleGenerate = async () => {
        const hasSuggestion = !!suggestedGenerationPrompt && suggestedGenerationPrompt.trim().length > 0;
        let finalPrompt = hasSuggestion ? suggestedGenerationPrompt : generationPrompt;
        
        if (uploadedImage && !finalPrompt) {
             setError('이미지를 참조하여 생성하려면 프롬프트를 입력해주세요.');
             return;
        }

        if (uploadedImage && finalPrompt) {
            await ensureApiKey();
            setError(null);
            setIsLoading(true);
            updateState({ resultImage: null });
            setIsShowingOriginal(false);
            setLoadingMessage('1번 원본 이미지 + 프롬프트로 생성 중입니다...');
             try {
                const base64Image = await fileToBase64(uploadedImage);
                const imagePart = { mimeType: uploadedImage.type, data: base64Image };
                
                const resultBase64 = await generateImage(finalPrompt, imagePart, [], 'text', aspectRatio, modelType === 'pro', null, null, imageSize);
                updateState({ resultImage: resultBase64 });
            } catch (err) {
                console.error(err);
                setError(err instanceof Error ? err.message : '이미지 생성 중 오류가 발생했습니다.');
            } finally {
                setIsLoading(false);
                setLoadingMessage('');
            }
            return;
        }

        if (!finalPrompt || !finalPrompt.trim()) {
            setError('생성할 이미지에 대한 아이디어를 입력해주세요.');
            return;
        }
        
        await ensureApiKey();
        
        setError(null);
        setIsLoading(true);
        updateState({ resultImage: null });
        setIsShowingOriginal(false);
        setLoadingMessage('AI가 새로운 이미지를 생성 중입니다...');
        
        if (suggestionCategory && suggestionCategory !== 'default') {
            if (suggestionCategory === 'realistic') {
                if (!finalPrompt.toLowerCase().startsWith('raw photograph')) {
                    finalPrompt = `Raw photograph of ${finalPrompt}`;
                }
            }

            if (!hasSuggestion) {
                const styleKeywords: Record<string, string> = {
                    'realistic': 'photorealistic, 8k, highly detailed, cinematic lighting, sharp focus, shot on 35mm dslr, depth of field',
                    'sticker': 'die-cut sticker, white border, vector art, cute, vibrant colors, simple background, flat design',
                    'logo': 'minimalist logo, vector graphics, clean lines, professional, flat design, white background',
                    'minimalist': 'minimalist style, simple, clean, negative space, flat colors, modern art',
                    'food': 'professional food photography, delicious, studio lighting, 4k, macro shot, garnish',
                    'architecture': 'architectural photography, modern, geometric, dramatic lighting, wide angle',
                    'fantasy': 'fantasy art, digital painting, ethereal, magical, concept art, detailed, dynamic lighting',
                    'vector': 'vector art, flat illustration, 2d, adobe illustrator, clean lines, vibrant',
                    'watercolor': 'watercolor painting, artistic, soft edges, paper texture, vibrant, paint splatter',
                    '3d': '3d render, blender, octane render, high poly, realistic materials, clay render'
                };
                
                const keywords = styleKeywords[suggestionCategory];
                if (keywords) {
                     finalPrompt = `${finalPrompt}, ${keywords}`;
                }
            } else if (suggestionCategory === 'realistic') {
                 if (!finalPrompt.toLowerCase().includes('8k')) {
                     finalPrompt = `${finalPrompt}, 8k, photorealistic, highly detailed`;
                 }
            }
        }

        try {
            const resultBase64 = await generateImageWithImagen(finalPrompt!, aspectRatio, modelType === 'pro', imageSize);
            updateState({ resultImage: resultBase64 });
        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : '이미지 생성 중 오류가 발생했습니다.');
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };

    // --- Dynamic Module Synthesis Logic (ENHANCED) ---
    const handleSynthesis = async () => {
        const has1 = !!uploadedImage;
        const has2 = synthesisImages.length > 0;
        const has3 = !!poseImage;
        const has4 = !!backgroundImage;
        const has5 = !!synthesisPrompt.trim();

        if (!has1) {
            if (has5) {
                await ensureApiKey();
                setError(null);
                setIsLoading(true);
                updateState({ resultImage: null });
                setIsShowingOriginal(false);
                setLoadingMessage('5번 프롬프트만 사용하여 생성 중입니다...');
                try {
                    const resultBase64 = await generateImageWithImagen(synthesisPrompt, synthesisRatio, modelType === 'pro', imageSize);
                    updateState({ resultImage: resultBase64 });
                } catch (err) {
                    console.error(err);
                    setError(err instanceof Error ? err.message : '이미지 생성 중 오류가 발생했습니다.');
                } finally {
                    setIsLoading(false);
                    setLoadingMessage('');
                }
                return;
            } else {
                 setError('작업을 시작하려면 1번 원본 이미지를 업로드하거나, 5번 프롬프트를 입력하세요.');
                 return;
            }
        }

        await ensureApiKey();
        setError(null);
        setIsLoading(true);
        updateState({ resultImage: null });
        setIsShowingOriginal(false);
        setLoadingMessage('입력된 모든 요소를 분석하여 합성 중입니다...');

        try {
            let imagePart: any = null;
            if (has1 && uploadedImage) {
                const base64 = await fileToBase64(uploadedImage);
                imagePart = { mimeType: uploadedImage.type, data: base64 };
            }

            const synthesisParts: any[] = [];
            if (has2) {
                const parts = await Promise.all(synthesisImages.map(async (file) => {
                    const base64 = await fileToBase64(file);
                    return { mimeType: file.type, data: base64 };
                }));
                synthesisParts.push(...parts);
            }

            let posePart: any = null;
            if (has3 && poseImage) {
                const base64 = await fileToBase64(poseImage);
                posePart = { mimeType: poseImage.type, data: base64 };
            }

            let backgroundPart: any = null;
            if (has4 && backgroundImage) {
                const base64 = await fileToBase64(backgroundImage);
                backgroundPart = { mimeType: backgroundImage.type, data: base64 };
            }

            // --- REFINED PROMPT BUILDER ---
            const promptStack: string[] = [];
            promptStack.push(GENIUS_INSIGHT_PROMPT);
            promptStack.push("**SYSTEM: HIERARCHICAL IMAGE SYNTHESIS PROTOCOL**");

            // LAYER 1: IDENTITY MASTER (HIGHEST FIDELITY)
            promptStack.push(`- [LAYER 1 - IDENTITY & SUBJECT MASTER]: The subject from Image 1 is the MASTER REFERENCE. 
   **TREATMENT**: Raw style photograph, Medium Shot.
   **STRICT CONSTRAINT**: You MUST preserve the model's exact face, identity, body type, and all original fashion items and accessories they are wearing. Do NOT change or remove any existing items from the model in Image 1.`);

            // LAYER 2: ADDITIVE ACCESSORIES
            if (has2) {
                promptStack.push(`- [LAYER 2 - ACCESSORY ADDITION]: The NEXT image(s) show fashion accessories/items. 
   **ACTION**: Add these accessories to the subject from Image 1. 
   **STRICT CONSTRAINT**: Absolute zero change to the original model from Image 1; only overlay/attach the new accessories from these images.`);
            }

            // LAYER 3: POSE MIMICRY
            if (has3) {
                promptStack.push(`- [LAYER 3 - POSE GUIDANCE]: Image 3 (Drawing or Photo) is for POSE REFERENCE.
   **ACTION**: The subject from Image 1 must imitate the exact posture and skeletal structure of this pose reference. 
   **STRICT CONSTRAINT**: Adopt the POSE ONLY. Do not take any identity or clothing features from this image.`);
            }

            // LAYER 4: BACKGROUND SWAP
            if (has4) {
                promptStack.push(`- [LAYER 4 - ENVIRONMENT]: Image 4 is the new BACKGROUND reference.
   **ACTION**: Replace the entire environment behind the subject with this background. 
   **STRICT CONSTRAINT**: Keep the model and their items from Image 1 identical during the swap.`);
            }

            // LAYER 5: MASTER DIRECTOR (HIGHEST PRIORITY)
            if (has5) {
                promptStack.push(`- [LAYER 5 - MASTER COMMAND (HIGHEST PRIORITY)]: The following instruction is the final and absolute priority: "${synthesisPrompt}".`);
            }

            const resultBase64 = await generateImage(
                promptStack.join('\n\n'), 
                imagePart, 
                synthesisParts, 
                'synthesis', 
                synthesisRatio, 
                modelType === 'pro',
                posePart,
                backgroundPart,
                imageSize
            );
            
            updateState({ resultImage: resultBase64 });

        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : '합성 중 오류가 발생했습니다.');
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };
    
    const handleSpecialFeature = async (feature: 'story' | 'recipe') => {
        if (!uploadedImage) {
            setError("스페셜 기능을 사용하려면 1번 이미지가 필요합니다.");
            return;
        }
        let prompt = '';
        if (feature === 'story') {
            prompt = "Create a sequential storytelling image based on this character or scene. Show 4 panels depicting a short narrative arc involving the subject.";
        } else if (feature === 'recipe') {
            prompt = "Analyze the image content. Create a creative visual breakdown. IF THE IMAGE IS FOOD: Create a 'Recipe Card' showing ingredients floating around. IF THE IMAGE IS FASHION/PERSON: Create a 'Style Breakdown' showing the outfit items (clothes, accessories) floating artistically around the subject. Style: High design quality, deconstructed, organized knolling.";
        }
        
        const originalPrompt = synthesisPrompt;
        updateState({ synthesisPrompt: prompt });
        
        await ensureApiKey();
        setIsLoading(true);
        setLoadingMessage('스페셜 기능 실행 중...');
        
        try {
            const base64 = await fileToBase64(uploadedImage);
            const imagePart = { mimeType: uploadedImage.type, data: base64 };
            const finalPrompt = `${GENIUS_INSIGHT_PROMPT}\nSPECIAL TASK: ${prompt}\nFocus on Input 1 as source.`;
            
            const result = await generateImage(finalPrompt, imagePart, [], 'text', synthesisRatio, modelType === 'pro', null, null, imageSize);
            updateState({ resultImage: result, synthesisPrompt: originalPrompt }); 
        } catch (e) {
             setError('스페셜 기능 오류');
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };
    
    const handleUseAsOriginal = async () => {
        if (!resultImage) return;
        setIsLoading(true);
        try {
             const res = await fetch(`data:image/jpeg;base64,${resultImage}`);
             const blob = await res.blob();
             const file = new File([blob], `generated-original-${Date.now()}.jpg`, { type: 'image/jpeg' });
             
             updateState({ uploadedImage: file });
             setIsShowingOriginal(true);
             setActiveUploadArea('synthesis'); 
             setError(null);
        } catch (e) {
            console.error("Failed to convert generated image", e);
            setError("이미지 변환에 실패했습니다.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownload = () => {
        const imageToDownload = isShowingOriginal 
            ? (uploadedImage ? URL.createObjectURL(uploadedImage) : null) 
            : (resultImage ? `data:image/jpeg;base64,${resultImage}` : null);
            
        const fileName = isShowingOriginal 
            ? uploadedImage?.name 
            : `ant-gem-image-${Date.now()}.jpg`;

        if (!imageToDownload || !fileName) return;

        const link = document.createElement('a');
        link.href = imageToDownload;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        if (isShowingOriginal && uploadedImage) {
            URL.revokeObjectURL(imageToDownload);
        }
    };

    const AspectRatioButton: React.FC<{ value: AspectRatio, current: AspectRatio, setter: (val: AspectRatio) => void }> = ({ value, current, setter }) => (
        <button
            onClick={() => setter(value)}
            className={`px-3 py-1 text-xs rounded-md transition ${current === value ? 'bg-sky-600 text-white' : 'bg-gray-600 hover:bg-gray-500'}`}
        >
            {value}
        </button>
    );

    const ModelSelector = () => (
        <div className="mt-4">
            <div className="grid grid-cols-2 gap-2">
                <button
                    onClick={() => updateState({ modelType: 'pro' })}
                    className={`py-3 px-2 rounded-lg border transition-all flex flex-col items-center justify-center gap-1 ${
                        modelType === 'pro' 
                        ? 'bg-gradient-to-br from-purple-600 to-indigo-600 border-purple-400 shadow-lg shadow-purple-900/50' 
                        : 'bg-gray-700 border-gray-600 hover:bg-gray-600 text-gray-400'
                    }`}
                >
                    <span className="text-sm font-bold text-white">Gemini 3 Pro</span>
                    <span className="text-[10px] opacity-80 text-purple-200">고화질 / 유료</span>
                </button>
                <button
                    onClick={() => updateState({ modelType: 'flash' })}
                    className={`py-3 px-2 rounded-lg border transition-all flex flex-col items-center justify-center gap-1 ${
                        modelType === 'flash' 
                        ? 'bg-gradient-to-br from-blue-500 to-cyan-600 border-blue-400 shadow-lg shadow-blue-900/50' 
                        : 'bg-gray-700 border-gray-600 hover:bg-gray-600 text-gray-400'
                    }`}
                >
                    <span className="text-sm font-bold text-white">Gemini 2.5 Flash</span>
                    <span className="text-[10px] opacity-80 text-blue-100">표준 / 무료</span>
                </button>
            </div>
            
            {modelType === 'pro' && (
                <div className="mt-3 flex flex-col gap-1 animate-fade-in">
                    <label className="text-xs text-purple-300 font-semibold flex items-center">
                        <span className="mr-1">✨</span> 해상도 (Resolution)
                    </label>
                    <div className="flex gap-2">
                        {['1K', '2K', '4K'].map((size) => (
                            <button
                                key={size}
                                onClick={() => updateState({ imageSize: size as ImageSize })}
                                className={`flex-1 py-1 text-xs rounded border transition-all ${
                                    imageSize === size 
                                    ? 'bg-purple-600 border-purple-400 text-white shadow-md shadow-purple-900/40' 
                                    : 'bg-gray-700 border-gray-600 text-gray-400 hover:bg-gray-600'
                                }`}
                            >
                                {size}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {modelType === 'pro' && (
                <div className="mt-2 flex justify-end">
                     <button onClick={() => (window as any).aistudio?.openSelectKey && (window as any).aistudio.openSelectKey()} className="text-xs text-purple-300 underline hover:text-purple-100 flex items-center">
                        🔑 API Key 설정 (Billing)
                     </button>
                </div>
            )}
        </div>
    );
    
    const has1 = !!uploadedImage;
    const has2 = synthesisImages.length > 0;
    const has3 = !!poseImage;
    const has4 = !!backgroundImage;
    const has5 = !!synthesisPrompt.trim();
    
    let executeButtonText = '이미지 합성 실행';
    let executeButtonClass = 'bg-indigo-600 hover:bg-indigo-700 text-white';

    if (!has1 && !has2 && !has3 && !has4 && !has5) {
        executeButtonText = '입력 대기중';
        executeButtonClass = 'bg-gray-700 text-gray-400 cursor-not-allowed';
    } else if (!has1 && has5) {
        executeButtonText = '5 (텍스트 생성) 실행';
        executeButtonClass = 'bg-indigo-600 hover:bg-indigo-700 text-white';
    } else if (has1) {
        const parts = ['1'];
        if (has2) parts.push('2');
        if (has3) parts.push('3');
        if (has4) parts.push('4');
        if (has5) parts.push('5');
        
        const formula = parts.join('+');
        let desc = '합성';
        if (has5 && !has2 && !has3 && !has4) desc = '텍스트로 수정';
        else if (!has2 && !has3 && !has4 && !has5) desc = '비율 변환/확장';
        else if (parts.length === 5) desc = '전체 합성';
        else if (has5) desc += '+프롬프트';

        executeButtonText = `${formula} (${desc}) 실행`;
        
        if (parts.length >= 4) {
             executeButtonClass = 'bg-gradient-to-r from-red-600 via-pink-600 to-indigo-600 hover:from-red-500 hover:via-pink-500 hover:to-indigo-500 text-white';
        } else if (has3 || has4) {
             executeButtonClass = 'bg-gradient-to-r from-green-600 to-indigo-600 hover:from-green-500 hover:to-indigo-500 text-white';
        }
    }

    return (
        <div className="max-w-7xl mx-auto">
            <header className="flex justify-between items-center mb-10">
                <div className="text-left">
                    <h1 className="text-4xl md:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-orange-400 to-red-500 mb-1">Banana Canvas</h1>
                    <p className="text-gray-400">{builder.metadata.description}</p>
                </div>
                <div className="flex space-x-2">
                    <button className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg transition text-sm">
                        가이드 보기
                    </button>
                </div>
            </header>
            
             {error && (
                <div className="mb-4 bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg text-center">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                <div className="md:col-span-3 space-y-6">
                    <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700 flex flex-col space-y-4">
                        <h2 className="text-lg font-bold text-yellow-300">이미지 생성 (기본)</h2>
                        
                         <div>
                            <label className="block text-xs font-medium text-gray-400 mb-2">프롬프트 스타일:</label>
                            <select 
                                value={suggestionCategory}
                                onChange={(e) => updateState({ suggestionCategory: e.target.value as ImageCategory })}
                                className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-yellow-500"
                            >
                                <option value="default">기본</option>
                                <option value="realistic">실사</option>
                                <option value="sticker">스티커</option>
                                <option value="logo">로고</option>
                                <option value="minimalist">미니멀리스트</option>
                                <option value="food">음식 사진</option>
                                <option value="architecture">건축</option>
                                <option value="fantasy">판타지</option>
                                <option value="vector">벡터</option>
                                <option value="watercolor">수채화</option>
                                <option value="3d">3D 렌더</option>
                            </select>
                        </div>
                        <textarea 
                            value={generationPrompt}
                            onChange={(e) => updateState({ generationPrompt: e.target.value })}
                            rows={3} 
                            placeholder="생성할 이미지에 대한 아이디어를 입력하세요... (예: 우주를 나는 고양이)"
                            className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-yellow-500 placeholder-gray-500"
                        />
                        
                        <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-600">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-semibold text-yellow-200 flex items-center"><SparklesIcon />&nbsp;AI 프롬프트 제안</span>
                                {suggestedGenerationPrompt && (
                                    <button 
                                        onClick={() => updateState({ suggestedGenerationPrompt: '', suggestedGenerationPromptKo: '' })}
                                        className="text-xs text-gray-500 hover:text-white"
                                    >
                                        닫기
                                    </button>
                                )}
                            </div>
                            
                            {suggestedGenerationPrompt ? (
                                <div className="space-y-2">
                                     <div>
                                        <label className="block text-[10px] text-gray-500 mb-1">English (적용됨):</label>
                                        <textarea 
                                            value={suggestedGenerationPrompt} 
                                            onChange={(e) => updateState({ suggestedGenerationPrompt: e.target.value })}
                                            className="w-full bg-gray-800 text-xs text-gray-300 p-2 rounded border border-gray-600 h-20"
                                        />
                                     </div>
                                     <div>
                                        <label className="block text-[10px] text-gray-500 mb-1">한국어 번역 (참고용):</label>
                                        <textarea 
                                            value={suggestedGenerationPromptKo} 
                                            readOnly
                                            className="w-full bg-gray-800/50 text-xs text-gray-400 p-2 rounded border border-gray-700 h-16"
                                        />
                                     </div>
                                     <button 
                                        onClick={() => handleSuggestPrompt('generation')}
                                        className="w-full bg-gray-700 hover:bg-gray-600 text-xs text-yellow-300 py-1 rounded border border-gray-600 transition flex items-center justify-center"
                                    >
                                        <RefreshIcon />&nbsp;다시 제안받기
                                    </button>
                                </div>
                            ) : (
                                <button 
                                    onClick={() => handleSuggestPrompt('generation')}
                                    disabled={isLoading}
                                    className="w-full bg-yellow-600 hover:bg-yellow-700 text-black font-bold py-2 px-4 rounded-md text-sm transition"
                                >
                                    프롬프트 제안
                                </button>
                            )}
                        </div>

                         <div>
                            <label className="block text-xs font-medium text-gray-400 mb-2">종횡비:</label>
                            <div className="flex flex-wrap gap-2">
                                {['1:1', '16:9', '9:16', '4:3', '3:4'].map(ratio => (
                                    <AspectRatioButton 
                                        key={ratio} 
                                        value={ratio as AspectRatio} 
                                        current={aspectRatio} 
                                        setter={(val) => updateState({ aspectRatio: val })} 
                                    />
                                ))}
                            </div>
                        </div>

                        <ModelSelector />

                        <button 
                            onClick={handleGenerate}
                            disabled={isLoading}
                            className="w-full bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-black font-bold py-3 px-4 rounded-lg shadow-lg transition transform hover:scale-105 flex justify-center items-center"
                        >
                             {uploadedImage ? '이미지+프롬프트 생성 (1+Text)' : (suggestedGenerationPrompt ? '제안으로 생성' : '이미지 생성')}
                        </button>
                    </div>
                </div>

                <div className="md:col-span-4 space-y-6">
                    
                    <div 
                        className={`bg-gray-800 p-4 rounded-xl shadow-lg border transition cursor-pointer ${activeUploadArea === 'original' ? 'border-orange-500 ring-1 ring-orange-500' : 'border-gray-700'}`}
                        onClick={() => setActiveUploadArea('original')}
                    >
                        <div className="flex justify-between items-center mb-2">
                            <h2 className={`text-lg font-bold ${activeUploadArea === 'original' ? 'text-orange-400' : 'text-orange-200'}`}>1. 원본 이미지 (모델)</h2>
                            {activeUploadArea === 'original' && <span className="text-xs text-orange-500 animate-pulse">Paste Enabled</span>}
                        </div>
                         <div className="relative w-full aspect-video bg-gray-900 rounded-lg border-2 border-dashed border-gray-600 flex flex-col justify-center items-center overflow-hidden hover:border-orange-500 transition group">
                            {uploadedImage ? (
                                <>
                                    <img src={URL.createObjectURL(uploadedImage)} alt="Original" className="w-full h-full object-contain" />
                                    <button onClick={(e) => { e.stopPropagation(); removeUploadedImage(); }} className="absolute top-2 right-2 z-10 bg-gray-800 text-white rounded-full p-1.5 hover:bg-red-600 transition border border-gray-600 opacity-0 group-hover:opacity-100">
                                        <CloseIcon />
                                    </button>
                                </>
                            ) : (
                                <div className="text-center p-4">
                                    <UploadIcon />
                                    <p className="text-gray-500 text-sm mt-2">클릭 업로드 또는 Ctrl+V</p>
                                    <p className="text-gray-600 text-xs mt-1">이 영역을 클릭하세요</p>
                                </div>
                            )}
                            <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'original')} className="absolute inset-0 opacity-0 cursor-pointer" />
                        </div>
                    </div>

                    <div 
                        className={`bg-gray-800 p-4 rounded-xl shadow-lg border transition cursor-pointer ${activeUploadArea === 'synthesis' ? 'border-indigo-500 ring-1 ring-indigo-500' : 'border-gray-700'}`}
                        onClick={() => setActiveUploadArea('synthesis')}
                    >
                         <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center gap-2">
                                <h2 className={`text-lg font-bold ${activeUploadArea === 'synthesis' ? 'text-indigo-400' : 'text-indigo-200'}`}>2. 이미지 합성 (의상/오브젝트)</h2>
                                {synthesisImages.length > 0 && (
                                    <button 
                                        type="button"
                                        onClick={(e) => { 
                                            e.preventDefault(); 
                                            e.stopPropagation(); 
                                            removeAllSynthesisImages(); 
                                        }}
                                        onMouseDown={(e) => e.stopPropagation()}
                                        className="text-xs bg-red-900/40 hover:bg-red-700 text-red-200 hover:text-white px-2 py-1 rounded-md border border-red-800/50 transition flex items-center z-20"
                                    >
                                        전체 삭제
                                    </button>
                                )}
                            </div>
                            {activeUploadArea === 'synthesis' && <span className="text-xs text-indigo-500 animate-pulse">Paste Enabled</span>}
                        </div>
                        <div className="relative w-full aspect-video bg-gray-900 rounded-lg border-2 border-dashed border-gray-600 flex flex-col justify-center items-center overflow-hidden hover:border-indigo-500 transition group p-2">
                             {synthesisImages.length > 0 ? (
                                <div className="grid grid-cols-3 gap-2 w-full h-full overflow-y-auto">
                                    {synthesisImages.map((file, index) => (
                                        <div key={index} className="relative group/item aspect-square bg-black/50 rounded-md overflow-hidden border border-gray-700">
                                            <img src={URL.createObjectURL(file)} alt={`Synthesis Source ${index}`} className="w-full h-full object-cover" />
                                            <button onClick={(e) => { e.stopPropagation(); removeSynthesisImage(index); }} className="absolute top-1 right-1 z-10 bg-black/80 text-white rounded-full p-1 hover:bg-red-600 transition opacity-0 group-hover/item:opacity-100">
                                                <CloseIcon />
                                            </button>
                                        </div>
                                    ))}
                                    <div className="relative aspect-square bg-gray-800/50 rounded-md flex items-center justify-center border border-gray-700 hover:bg-gray-700">
                                        <UploadIcon />
                                        <input type="file" accept="image/*" multiple onChange={(e) => handleFileChange(e, 'synthesis')} className="absolute inset-0 opacity-0 cursor-pointer" />
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center p-4">
                                    <UploadIcon />
                                    <p className="text-gray-500 text-sm mt-2">여러 장 업로드 가능 (의류, 사물 등)</p>
                                    <p className="text-gray-600 text-xs mt-1">클릭 또는 Ctrl+V</p>
                                </div>
                            )}
                            {synthesisImages.length === 0 && (
                                <input type="file" accept="image/*" multiple onChange={(e) => handleFileChange(e, 'synthesis')} className="absolute inset-0 opacity-0 cursor-pointer" />
                            )}
                        </div>
                    </div>

                    <div 
                        className={`bg-gray-800 p-4 rounded-xl shadow-lg border transition cursor-pointer ${activeUploadArea === 'pose' ? 'border-pink-500 ring-1 ring-pink-500' : 'border-gray-700'}`}
                        onClick={() => setActiveUploadArea('pose')}
                    >
                         <div className="flex justify-between items-center mb-2">
                            <h2 className={`text-lg font-bold ${activeUploadArea === 'pose' ? 'text-pink-400' : 'text-pink-200'}`}>3. 포즈 참조 (스케치/드로잉)</h2>
                            {activeUploadArea === 'pose' && <span className="text-xs text-pink-500 animate-pulse">Paste Enabled</span>}
                        </div>
                        <div className="relative w-full aspect-video bg-gray-900 rounded-lg border-2 border-dashed border-gray-600 flex flex-col justify-center items-center overflow-hidden hover:border-pink-500 transition group">
                            {poseImage ? (
                                <>
                                    <img src={URL.createObjectURL(poseImage)} alt="Pose Reference" className="w-full h-full object-contain" />
                                    <button onClick={(e) => { e.stopPropagation(); removePoseImage(); }} className="absolute top-2 right-2 z-10 bg-gray-800 text-white rounded-full p-1.5 hover:bg-red-600 transition border border-gray-600 opacity-0 group-hover:opacity-100">
                                        <CloseIcon />
                                    </button>
                                </>
                            ) : (
                                <div className="text-center p-4">
                                    <PencilIcon />
                                    <p className="text-gray-500 text-sm mt-2">드로잉, 스케치, 크로키 업로드</p>
                                    <p className="text-gray-600 text-xs mt-1">클릭 또는 Ctrl+V</p>
                                </div>
                            )}
                            <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'pose')} className="absolute inset-0 opacity-0 cursor-pointer" />
                        </div>
                    </div>
                    
                    <div 
                        className={`bg-gray-800 p-4 rounded-xl shadow-lg border transition cursor-pointer ${activeUploadArea === 'background' ? 'border-green-500 ring-1 ring-green-500' : 'border-gray-700'}`}
                        onClick={() => setActiveUploadArea('background')}
                    >
                         <div className="flex justify-between items-center mb-2">
                            <h2 className={`text-lg font-bold ${activeUploadArea === 'background' ? 'text-green-400' : 'text-green-200'}`}>4. 배경 화면 (Background)</h2>
                            {activeUploadArea === 'background' && <span className="text-xs text-green-500 animate-pulse">Paste Enabled</span>}
                        </div>
                        <div className="relative w-full aspect-video bg-gray-900 rounded-lg border-2 border-dashed border-gray-600 flex flex-col justify-center items-center overflow-hidden hover:border-green-500 transition group">
                            {backgroundImage ? (
                                <>
                                    <img src={URL.createObjectURL(backgroundImage)} alt="Background Reference" className="w-full h-full object-contain" />
                                    <button onClick={(e) => { e.stopPropagation(); removeBackgroundImage(); }} className="absolute top-2 right-2 z-10 bg-gray-800 text-white rounded-full p-1.5 hover:bg-red-600 transition border border-gray-600 opacity-0 group-hover:opacity-100">
                                        <CloseIcon />
                                    </button>
                                </>
                            ) : (
                                <div className="text-center p-4">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z" />
                                    </svg>
                                    <p className="text-gray-500 text-sm mt-2">합성할 배경 이미지 업로드</p>
                                    <p className="text-gray-600 text-xs mt-1">클릭 또는 Ctrl+V</p>
                                </div>
                            )}
                            <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'background')} className="absolute inset-0 opacity-0 cursor-pointer" />
                        </div>
                    </div>

                    <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700">
                        <h2 className="text-lg font-bold text-indigo-300 mb-4">5. 이미지 합성 (프롬프트 & 실행)</h2>
                        
                        <p className="text-xs text-gray-400 mb-2">
                             * 1번 이미지가 없으면 텍스트로 생성, 있으면 합성이 진행됩니다.
                             <br/>
                             * 결과는 우측 <strong>'6. 결과물 확인'</strong> 패널에 표시됩니다.
                        </p>

                        <textarea 
                            value={synthesisPrompt}
                            onChange={(e) => updateState({ synthesisPrompt: e.target.value })}
                            rows={3} 
                            placeholder="입력하지 않으면 기본 합성이 진행됩니다. (선택사항: 추가 요청 입력)"
                            className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 placeholder-gray-500 mb-4"
                        />
                        
                         {synthesisPrompt && (
                            <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-600 mb-4">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs font-semibold text-indigo-200 flex items-center"><SparklesIcon />&nbsp;AI 프롬프트 제안 (합성)</span>
                                </div>
                                {suggestedGenerationPrompt ? (
                                     <div className="space-y-2">
                                         <div>
                                            <label className="block text-[10px] text-gray-500 mb-1">한국어 번역 (참고용):</label>
                                            <textarea 
                                                value={synthesisPromptKo} 
                                                readOnly
                                                className="w-full bg-gray-800/50 text-xs text-gray-400 p-2 rounded border border-gray-700 h-16"
                                            />
                                         </div>
                                     </div>
                                ) : null}
                            </div>
                        )}


                        <div className="mb-4">
                            <label className="block text-xs font-medium text-gray-400 mb-2">결과물 종횡비:</label>
                            <div className="flex flex-wrap gap-2">
                                {['1:1', '16:9', '9:16', '4:3', '3:4'].map(ratio => (
                                    <AspectRatioButton 
                                        key={ratio} 
                                        value={ratio as AspectRatio} 
                                        current={synthesisRatio} 
                                        setter={(val) => updateState({ synthesisRatio: val })} 
                                    />
                                ))}
                            </div>
                        </div>

                        <ModelSelector />

                        <div className="grid grid-cols-2 gap-4 mt-4">
                            <button 
                                onClick={() => handleSuggestPrompt('synthesis')}
                                disabled={isLoading || !synthesisPrompt}
                                className="bg-gray-700 hover:bg-gray-600 text-indigo-300 font-bold py-2 px-4 rounded-lg transition text-sm"
                            >
                                프롬프트 제안
                            </button>
                            <button 
                                onClick={handleSynthesis}
                                disabled={isLoading}
                                className={`font-bold py-2 px-4 rounded-lg shadow-lg transition transform hover:scale-105 ${executeButtonClass}`}
                            >
                                {executeButtonText}
                            </button>
                        </div>
                    </div>

                    <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700">
                        <h2 className="text-lg font-bold text-pink-300 mb-4">스페셜 기능</h2>
                        <div className="grid grid-cols-1 gap-3">
                             <button 
                                onClick={() => handleSpecialFeature('story')}
                                disabled={isLoading}
                                className="bg-teal-700 hover:bg-teal-600 text-white py-2 rounded-lg text-sm transition"
                            >
                                연속 스토리 이미지
                            </button>
                            <button 
                                onClick={() => handleSpecialFeature('recipe')}
                                disabled={isLoading}
                                className="bg-rose-700 hover:bg-rose-600 text-white py-2 rounded-lg text-sm transition"
                            >
                                이미지 레시피
                            </button>
                        </div>
                    </div>
                </div>

                <div className="md:col-span-5">
                    <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700 h-full flex flex-col">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-bold text-orange-400 flex items-center"><SparklesIcon />&nbsp;6. 결과물 확인 (Final Output)</h2>
                            <div className="flex space-x-2">
                                {resultImage && (
                                    <button 
                                        onClick={handleUseAsOriginal}
                                        className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold py-1 px-3 rounded transition flex items-center"
                                        title="이 이미지를 원본 이미지로 사용"
                                    >
                                        ⬅️ 원본으로 사용
                                    </button>
                                )}
                                {uploadedImage && (
                                    <button 
                                        onClick={() => setIsShowingOriginal(!isShowingOriginal)}
                                        className="bg-gray-700 hover:bg-gray-600 text-gray-300 text-xs font-bold py-1 px-3 rounded transition flex items-center"
                                    >
                                        <EyeIcon />&nbsp;{isShowingOriginal ? '결과 보기' : '원본 보기'}
                                    </button>
                                )}
                                <button 
                                    onClick={handleDownload}
                                    disabled={!resultImage && !uploadedImage}
                                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-1 px-3 rounded transition flex items-center"
                                >
                                    <FileDownloadIcon />&nbsp;다운로드
                                </button>
                            </div>
                        </div>
                        
                        <div className="flex-grow bg-gray-900 rounded-lg flex items-center justify-center min-h-[600px] border border-gray-700 relative overflow-hidden group">
                            {isLoading ? (
                                <div className="text-center">
                                    <SpinnerIcon />
                                    <p className="mt-4 text-gray-400 text-sm animate-pulse">{loadingMessage}</p>
                                </div>
                            ) : isShowingOriginal && uploadedImage ? (
                                <img src={URL.createObjectURL(uploadedImage)} alt="Original" className="max-w-full max-h-full object-contain" />
                            ) : resultImage ? (
                                <img 
                                    src={`data:image/jpeg;base64,${resultImage}`} 
                                    alt="Generated Result" 
                                    className="max-w-full max-h-full object-contain cursor-pointer transition transform group-hover:scale-[1.02]" 
                                    onClick={() => setLightboxImage(`data:image/jpeg;base64,${resultImage}`)}
                                />
                            ) : (
                                <div className="text-center text-gray-500">
                                    <p>이미지 생성 또는 편집 결과가 여기에 표시됩니다.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {lightboxImage && (
                <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4" onClick={() => setLightboxImage(null)}>
                    <button className="absolute top-4 right-4 text-white hover:text-gray-300">
                        <CloseIcon />
                    </button>
                    <img src={lightboxImage} alt="Lightbox" className="max-w-full max-h-full object-contain" />
                </div>
            )}
        </div>
    );
};

export default BananaCanvas;
