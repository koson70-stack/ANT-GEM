
import React, { useState, useEffect, useCallback, ChangeEvent, useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { generateStrategy, translateToKorean } from './services/geminiService';
import { fileToBase64 } from './utils/fileUtils';
import { exportToPptx } from './utils/pptxGenerator';
import { UploadIcon, SpinnerIcon, CloseIcon, SparklesIcon, WandIcon, CopyIcon, FileDownloadIcon, EyeIcon, TrashIcon, PencilIcon, PlusIcon, RefreshIcon } from './components/icons';
import BananaCanvas, { BananaCanvasState } from './components/BananaCanvas';
import PerspectiveApp, { PerspectiveAppState } from './builders/builder6/PerspectiveApp';
import RealityArchitect from './builders/builder7/RealityArchitect';
import { RealityArchitectState } from './builders/builder7/types';
import DrawingRealismConverter from './builders/builder8/DrawingRealismConverter';
import { AppState as DrawingRealismConverterState } from './builders/builder8/types';
import NanoStudio from './builders/builder9/NanoStudio';
import { NanoStudioState } from './builders/builder9/types';


const MAX_IMAGES_BUILDER_1_2 = 40;
const MAX_IMAGES_BUILDER_3 = 10;
const MAX_FILE_SIZE_MB = 4;

const BUILDERS_STORAGE_KEY = 'gemini-app-builders-v2'; // Cache-busting key
const SELECTED_BUILDER_ID_STORAGE_KEY = 'gemini-app-selected-builder-id';


type AnalysisMode = 'quick' | 'standard' | 'deep';
type OutputView = 'result' | 'prompt';

interface MetadataInput {
    name: string;
    type: 'text' | 'image' | 'select' | 'checkbox' | 'textarea';
    label?: string;
    placeholder?: string;
    description?: string;
    optional?: boolean;
    options?: string[];
}

interface MetadataOutputTab {
    label: string;
    content: string;
}

interface MetadataOutput {
    layout: 'tabs' | 'default';
    tabs: MetadataOutputTab[];
}

interface Metadata {
    name: string;
    description: string;
    instructions: string;
    action_label?: string;
    inputs: MetadataInput[];
    response_schema?: any;
    output?: MetadataOutput;
    output_format?: string;
    output_type?: 'text' | 'image' | 'custom_ui';
}

interface Builder {
    id: string;
    metadata: Metadata;
}

interface EditingBuilderState {
    id: string;
    name: string;
    description: string;
    instructions: string;
    output_format: string;
    response_schema_string: string;
}


const App: React.FC = () => {
    const [builders, setBuilders] = useState<Builder[]>([]);
    const [selectedBuilderId, setSelectedBuilderId] = useState<string | null>(() => {
        return localStorage.getItem(SELECTED_BUILDER_ID_STORAGE_KEY) || null;
    });
    
    const [inputValues, setInputValues] = useState<Record<string, Record<string, any>>>({});
    const [productImages, setProductImages] = useState<Record<string, File[]>>({});
    const [videoFile, setVideoFile] = useState<Record<string, File | null>>({});
    
    const [analysisResult, setAnalysisResult] = useState<Record<string, any>>({});
    const [error, setError] = useState<Record<string, string | null>>({});
    const [lastGeneratedPrompt, setLastGeneratedPrompt] = useState<Record<string, string>>({});
    const [analysisMode, setAnalysisMode] = useState<Record<string, AnalysisMode>>({});
    const [outputView, setOutputView] = useState<Record<string, OutputView>>({});
    const [useSearchGrounding, setUseSearchGrounding] = useState<Record<string, boolean>>({});
    const [activeTabs, setActiveTabs] = useState<Record<string, string>>({});
    
    const [customBuilderState, setCustomBuilderState] = useState<Record<string, any>>({});


    const [loadingBuilderId, setLoadingBuilderId] = useState<string | null>(null);
    const [loadingMessage, setLoadingMessage] = useState<string>('');
    const [isPptLoading, setIsPptLoading] = useState<boolean>(false);
    const [copySuccess, setCopySuccess] = useState<boolean>(false);
    const [isBuilderPromptVisible, setIsBuilderPromptVisible] = useState<boolean>(false);
    const [showPptEditInfo, setShowPptEditInfo] = useState<boolean>(false);
    
    const [editingBuilder, setEditingBuilder] = useState<EditingBuilderState | null>(null);

    // Refs for Builder 1 Custom Uploader
    const fileInputRef = useRef<HTMLInputElement>(null);
    const dropZoneRef = useRef<HTMLDivElement>(null);

    const setDefaultBuilder4Step = useCallback(() => {
        setInputValues(prev => {
            const builder4Values = prev['builder4'] || {};
            if (!Object.prototype.hasOwnProperty.call(builder4Values, '실행단계')) {
                return {
                    ...prev,
                    ['builder4']: {
                        ...builder4Values,
                        '실행단계': '모든 단계 한번에 분석',
                    },
                };
            }
            return prev;
        });
    }, []);

    const updateBuildersInStateAndStorage = (newBuilders: Builder[]) => {
        setBuilders(newBuilders);
        localStorage.setItem(BUILDERS_STORAGE_KEY, JSON.stringify(newBuilders));
    };

    useEffect(() => {
        const loadBuilders = async () => {
            try {
                const storedBuilders = localStorage.getItem(BUILDERS_STORAGE_KEY);
                if (storedBuilders) {
                    const parsedBuilders = JSON.parse(storedBuilders);
                    setBuilders(parsedBuilders);
                     if (!selectedBuilderId || !parsedBuilders.some((b: Builder) => b.id === selectedBuilderId)) {
                        const newId = parsedBuilders.length > 0 ? parsedBuilders[0].id : null;
                        setSelectedBuilderId(newId);
                    }
                } else {
                    const builderIds = ['builder1', 'builder2', 'builder3', 'builder4', 'builder5', 'builder6', 'builder7', 'builder8', 'builder9'];
                    const builderPromises = builderIds.map(async (id) => {
                        try {
                            const response = await fetch(`./builders/${id}/metadata.json`);
                            if (!response.ok) return null; // Gracefully handle missing builders
                            const metadata = await response.json();
                            return { id, metadata };
                        } catch (e) {
                            console.warn(`Could not load metadata for builder: ${id}`);
                            return null;
                        }

                    });
                    const loadedBuilders = (await Promise.all(builderPromises)).filter(b => b !== null) as Builder[];
                    updateBuildersInStateAndStorage(loadedBuilders);
                    if (!selectedBuilderId) {
                        setSelectedBuilderId('builder1');
                    }
                }
            } catch (e) {
                console.error("Failed to load builder configurations:", e);
                setError({ global: "빌더 설정 파일들을 불러오는 데 실패했습니다." });
            }
        };
        loadBuilders();
    }, []);

    useEffect(() => {
        if (selectedBuilderId) {
            localStorage.setItem(SELECTED_BUILDER_ID_STORAGE_KEY, selectedBuilderId);
        } else {
            localStorage.removeItem(SELECTED_BUILDER_ID_STORAGE_KEY);
        }
    }, [selectedBuilderId]);

    useEffect(() => {
        if (selectedBuilderId === 'builder4') {
            setDefaultBuilder4Step();
        }
    }, [selectedBuilderId, setDefaultBuilder4Step]);


    const selectedBuilder = useMemo(() => {
        return builders.find(b => b.id === selectedBuilderId);
    }, [builders, selectedBuilderId]);
    
    useEffect(() => {
        if (selectedBuilder?.metadata?.output?.layout === 'tabs' && selectedBuilder.metadata.output.tabs.length > 0) {
             if(!activeTabs[selectedBuilder.id]) {
                setActiveTabs(prev => ({ ...prev, [selectedBuilder.id]: selectedBuilder.metadata.output.tabs[0].label }));
             }
        }
    }, [selectedBuilder, activeTabs]);

    const currentInputValues = useMemo(() => (selectedBuilderId ? inputValues[selectedBuilderId] : {}) || {}, [inputValues, selectedBuilderId]);
    const currentProductImages = useMemo(() => (selectedBuilderId ? productImages[selectedBuilderId] : []) || [], [productImages, selectedBuilderId]);
    const currentVideoFile = useMemo(() => (selectedBuilderId ? videoFile[selectedBuilderId] : null) || null, [videoFile, selectedBuilderId]);
    const currentAnalysisResult = useMemo(() => (selectedBuilderId ? analysisResult[selectedBuilderId] : null) || null, [analysisResult, selectedBuilderId]);
    const currentError = useMemo(() => (selectedBuilderId ? error[selectedBuilderId] : null) || error.global || null, [error, selectedBuilderId]);
    const currentLastGeneratedPrompt = useMemo(() => (selectedBuilderId ? lastGeneratedPrompt[selectedBuilderId] : '') || '', [lastGeneratedPrompt, selectedBuilderId]);
    const currentAnalysisMode = useMemo(() => (selectedBuilderId ? analysisMode[selectedBuilderId] : 'standard') || 'standard', [analysisMode, selectedBuilderId]);
    const currentOutputView = useMemo(() => (selectedBuilderId ? outputView[selectedBuilderId] : 'result') || 'result', [outputView, selectedBuilderId]);
    const currentUseSearchGrounding = useMemo(() => (selectedBuilderId ? useSearchGrounding[selectedBuilderId] : false) || false, [useSearchGrounding, selectedBuilderId]);
    const currentActiveTab = useMemo(() => (selectedBuilderId ? activeTabs[selectedBuilderId] : null), [activeTabs, selectedBuilderId]);


    const handleAddNewBuilder = () => {
        const defaultBuilder = builders.find(b => b.id === 'builder1') || builders[0];
        if (!defaultBuilder) {
            alert('새 빌더를 생성하기 위한 기본 템플릿이 없습니다.');
            return;
        }
        const newBuilder = JSON.parse(JSON.stringify(defaultBuilder)); 
        newBuilder.id = `builder-${Date.now()}`;
        newBuilder.metadata.name = `${defaultBuilder.metadata.name} (복사본)`;
        
        const newBuilders = [...builders, newBuilder];
        updateBuildersInStateAndStorage(newBuilders);
        setSelectedBuilderId(newBuilder.id);
    };

    const handleDeleteBuilder = (idToDelete: string) => {
        const builderName = builders.find(b => b.id === idToDelete)?.metadata.name;
        if (!window.confirm(`'${builderName}' 빌더를 정말 삭제하시겠습니까?`)) {
            return;
        }

        const newBuilders = builders.filter(b => b.id !== idToDelete);
        updateBuildersInStateAndStorage(newBuilders);
        
        const cleanup = (setter: React.Dispatch<React.SetStateAction<Record<string, any>>>) => {
            setter(prev => {
                const { [idToDelete]: _, ...rest } = prev;
                return rest;
            });
        };
        cleanup(setInputValues);
        cleanup(setProductImages);
        cleanup(setVideoFile);
        cleanup(setAnalysisResult);
        cleanup(setError);
        cleanup(setLastGeneratedPrompt);
        cleanup(setAnalysisMode);
        cleanup(setOutputView);
        cleanup(setUseSearchGrounding);

        if (selectedBuilderId === idToDelete) {
            const newSelectedId = newBuilders.length > 0 ? newBuilders[0].id : null;
            setSelectedBuilderId(newSelectedId);
        }
    };
    
    const handleResetBuildersToDefault = () => {
        if (window.confirm('모든 빌더를 기본 설정으로 초기화하시겠습니까? 앱을 처음 실행했을 때의 상태로 돌아가며, 추가하거나 수정한 내용은 모두 사라집니다.')) {
            localStorage.removeItem(BUILDERS_STORAGE_KEY);
            localStorage.removeItem(SELECTED_BUILDER_ID_STORAGE_KEY);
            window.location.reload();
        }
    };

    const handleOpenEditModal = (builderToEdit: Builder) => {
        setEditingBuilder({
            id: builderToEdit.id,
            name: builderToEdit.metadata.name,
            description: builderToEdit.metadata.description,
            instructions: builderToEdit.metadata.instructions || '',
            output_format: builderToEdit.metadata.output_format || '',
            response_schema_string: builderToEdit.metadata.response_schema 
                ? JSON.stringify(builderToEdit.metadata.response_schema, null, 2) 
                : '',
        });
    };
    
    const handleSaveBuilderChanges = () => {
        if (!editingBuilder) return;

        let parsedSchema;
        let isJsonValid = true;
        if (editingBuilder.response_schema_string.trim()) {
            try {
                parsedSchema = JSON.parse(editingBuilder.response_schema_string);
            } catch (e) {
                isJsonValid = false;
                alert('입력한 출력 형식 JSON이 유효하지 않습니다. 확인 후 다시 시도해주세요.');
            }
        }

        if (!isJsonValid) return;

        const updatedBuilders = builders.map(b => {
            if (b.id === editingBuilder.id) {
                return {
                    ...b,
                    metadata: {
                        ...b.metadata,
                        name: editingBuilder.name,
                        description: editingBuilder.description,
                        instructions: editingBuilder.instructions,
                        output_format: editingBuilder.output_format,
                        response_schema: parsedSchema,
                    }
                };
            }
            return b;
        });

        updateBuildersInStateAndStorage(updatedBuilders);
        setEditingBuilder(null);
    };

    const supportsVideo = useMemo(() => {
        if (!selectedBuilder) return false;
        return (selectedBuilder.metadata.inputs || []).some(
            input => input.description?.toLowerCase().includes('동영상')
        );
    }, [selectedBuilder]);
    
    const handleSetOutputView = (view: OutputView) => {
        if (!selectedBuilderId) return;
        setOutputView(prev => ({ ...prev, [selectedBuilderId]: view }));
    };

    const handleAnalysisModeChange = (mode: AnalysisMode) => {
        if (!selectedBuilderId) return;
        setAnalysisMode(prev => ({...prev, [selectedBuilderId]: mode}));
    }
    
    const handleUseSearchGroundingChange = (value: boolean) => {
        if (!selectedBuilderId) return;
        setUseSearchGrounding(prev => ({...prev, [selectedBuilderId]: value}));
    }

    const handleBuilderSelect = (id: string) => {
        setSelectedBuilderId(id);
        handleSetOutputView('result'); 
    };
    
    const handleReset = useCallback(() => {
        if (!selectedBuilderId) return;

        setInputValues(prev => ({ ...prev, [selectedBuilderId]: {} }));
        setProductImages(prev => ({ ...prev, [selectedBuilderId]: [] }));
        setVideoFile(prev => ({ ...prev, [selectedBuilderId]: null }));
        setAnalysisResult(prev => ({ ...prev, [selectedBuilderId]: null }));
        setLastGeneratedPrompt(prev => ({ ...prev, [selectedBuilderId]: '' }));
        setError(prev => ({ ...prev, [selectedBuilderId]: null }));

        if (selectedBuilderId === 'builder5' || selectedBuilderId === 'builder6' || selectedBuilderId === 'builder7' || selectedBuilderId === 'builder8' || selectedBuilderId === 'builder9') {
          setCustomBuilderState(prev => {
            const newState = { ...prev };
            delete newState[selectedBuilderId];
            return newState;
          });
        }
    }, [selectedBuilderId]);


    const handleInputChange = (name: string, value: string | string[]) => {
        if (!selectedBuilderId) return;
        setInputValues(prev => ({
            ...prev,
            [selectedBuilderId]: {
                ...(prev[selectedBuilderId] || {}),
                [name]: value,
            },
        }));
    };

    const handleCheckboxChange = (name: string, option: string, checked: boolean) => {
        if (!selectedBuilderId) return;
        const currentValues: string[] = currentInputValues[name] || [];
        const newValues = checked
            ? [...currentValues, option]
            : currentValues.filter(item => item !== option);
        handleInputChange(name, newValues);
    };


    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || !selectedBuilderId) return;
        
        const newFiles: File[] = Array.from(e.target.files);
        // Reset the input value to allow selecting the same file again
        e.target.value = '';

        if (newFiles.length === 0) return;
        
        setError(prev => ({ ...prev, [selectedBuilderId]: null }));
        
        for (const file of newFiles) {
            if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
                setError(prev => ({...prev, [selectedBuilderId]: `'${file.name}' 파일이 너무 큽니다. (최대 ${MAX_FILE_SIZE_MB}MB)`}));
                return;
            }
        }
        
        const MAX_IMAGES = selectedBuilderId === 'builder3' ? Infinity : MAX_IMAGES_BUILDER_1_2;

        if (supportsVideo) {
            const videos = newFiles.filter(f => f.type.startsWith('video/'));
            const images = newFiles.filter(f => f.type.startsWith('image/'));

            if (videos.length > 0) {
                if (videos.length > 1 || images.length > 0) {
                    setError(prev => ({ ...prev, [selectedBuilderId]: '동영상은 1개만 업로드할 수 있으며, 이미지와 함께 업로드할 수 없습니다.' }));
                    return;
                }
                setVideoFile(prev => ({...prev, [selectedBuilderId]: videos[0] }));
                setProductImages(prev => ({...prev, [selectedBuilderId]: [] }));
            } else if (images.length > 0) {
                 if (currentProductImages.length + images.length > MAX_IMAGES) {
                    setError(prev => ({ ...prev, [selectedBuilderId]: `이미지는 최대 ${MAX_IMAGES}장까지 업로드할 수 있습니다.` }));
                    return;
                }
                setVideoFile(prev => ({...prev, [selectedBuilderId]: null }));
                setProductImages(prev => ({...prev, [selectedBuilderId]: [...currentProductImages, ...images] }));
            }
        } else {
            if (currentProductImages.length + newFiles.length > MAX_IMAGES) {
                setError(prev => ({ ...prev, [selectedBuilderId]: `최대 ${MAX_IMAGES}장까지 이미지를 업로드할 수 있습니다.` }));
                return;
            }
            setProductImages(prev => ({ ...prev, [selectedBuilderId]: [...currentProductImages, ...newFiles]}));
        }
    };

    // --- Custom Handlers for Builder 1 Drop/Paste ---
    const handleDragOverForBuilder1 = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDropForBuilder1 = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (selectedBuilderId !== 'builder1') return;

        const files: File[] = Array.from(e.dataTransfer.files);
        const imageFiles = files.filter(f => f.type.startsWith('image/'));
        
        if (imageFiles.length > 0) {
             const MAX_IMAGES = 40; 
             for (const file of imageFiles) {
                if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
                    setError(prev => ({...prev, [selectedBuilderId]: `'${file.name}' 파일이 너무 큽니다. (최대 ${MAX_FILE_SIZE_MB}MB)`}));
                    return;
                }
            }

            if (currentProductImages.length + imageFiles.length > MAX_IMAGES) {
                setError(prev => ({ ...prev, [selectedBuilderId]: `최대 ${MAX_IMAGES}장까지 이미지를 업로드할 수 있습니다.` }));
                return;
            }
            setProductImages(prev => ({ ...prev, [selectedBuilderId]: [...currentProductImages, ...imageFiles]}));
            setError(prev => ({ ...prev, [selectedBuilderId]: null }));
        }
    }, [selectedBuilderId, currentProductImages]);

    const handlePasteForBuilder1 = useCallback((e: React.ClipboardEvent) => {
        if (selectedBuilderId !== 'builder1') return;
        
        const items = e.clipboardData.items;
        const files: File[] = [];
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                const blob = items[i].getAsFile();
                if (blob) files.push(blob);
            }
        }
        
        if (files.length > 0) {
            e.preventDefault();
            const MAX_IMAGES = 40;
             for (const file of files) {
                if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
                    setError(prev => ({...prev, [selectedBuilderId]: `'${file.name}' 파일이 너무 큽니다. (최대 ${MAX_FILE_SIZE_MB}MB)`}));
                    return;
                }
            }

            if (currentProductImages.length + files.length > MAX_IMAGES) {
                setError(prev => ({ ...prev, [selectedBuilderId]: `최대 ${MAX_IMAGES}장까지 이미지를 업로드할 수 있습니다.` }));
                return;
            }
            setProductImages(prev => ({ ...prev, [selectedBuilderId]: [...currentProductImages, ...files]}));
            setError(prev => ({ ...prev, [selectedBuilderId]: null }));
        }
    }, [selectedBuilderId, currentProductImages]);
    
    const removeImage = (indexToRemove: number) => {
        if (!selectedBuilderId) return;
        setProductImages(prev => ({ ...prev, [selectedBuilderId]: currentProductImages.filter((_, index) => index !== indexToRemove) }));
    };
    
    const removeVideo = () => {
        if (!selectedBuilderId) return;
        setVideoFile(prev => ({ ...prev, [selectedBuilderId]: null }));
    };
    
    const handleGenerate = useCallback(async () => {
        if (!selectedBuilder || !selectedBuilderId) {
            setError(prev => ({ ...prev, global: '빌더가 선택되지 않았습니다.' }));
            return;
        }

        setLoadingBuilderId(selectedBuilderId);
        setError(prev => ({ ...prev, [selectedBuilderId]: null }));
        setCopySuccess(false);
        handleSetOutputView('result');

        // --- Logic for Text-based builders ---
        const isBuilder3 = (selectedBuilder.metadata.inputs || []).some(input => input.name === '타겟 키워드');

        if (isBuilder3) {
             if (!currentInputValues['상품 정보']?.trim() || !currentInputValues['타겟 키워드']?.trim()) {
                setError(prev => ({ ...prev, [selectedBuilderId]: '상품 정보와 타겟 키워드를 모두 입력해주세요.' }));
                setLoadingBuilderId(null);
                return;
            }
        } else if (!selectedBuilder.metadata.response_schema) { // Legacy builders
            if (currentProductImages.length === 0 && !currentVideoFile) {
                // Builder 7, 8, 9 and potentially others might be text-only, so let's check input requirements more flexibly
                const hasRequiredTextInput = (selectedBuilder.metadata.inputs || []).some(input => !input.optional && input.type !== 'image');
                if (hasRequiredTextInput && !Object.values(currentInputValues).some(v => v)) {
                   // If text is required but empty, let it fail naturally or add validation.
                   // But for now, if it's image-heavy builder:
                   if (selectedBuilder.id !== 'builder7' && selectedBuilder.id !== 'builder8' && selectedBuilder.id !== 'builder9') { 
                      setError(prev => ({ ...prev, [selectedBuilderId]: '최소 1장 이상의 이미지 또는 1개의 동영상을 업로드해야 합니다.' }));
                      setLoadingBuilderId(null);
                      return;
                   }
                }
            }
        }

        let finalUseSearchGrounding = currentUseSearchGrounding;
        if (selectedBuilderId === 'builder1' || selectedBuilderId === 'builder2') {
            finalUseSearchGrounding = currentAnalysisMode === 'standard';
        }
        
        setAnalysisResult(prev => ({ ...prev, [selectedBuilderId]: '' }));
        setLastGeneratedPrompt(prev => ({ ...prev, [selectedBuilderId]: '' }));

        try {
            let mediaParts: { mimeType: string; data: string }[] = [];

            if (currentVideoFile && supportsVideo) {
                setLoadingMessage('동영상을 처리하고 있습니다...');
                const base64Video = await fileToBase64(currentVideoFile);
                mediaParts.push({ mimeType: currentVideoFile.type, data: base64Video });
            } else if (currentProductImages.length > 0) {
                setLoadingMessage('이미지를 처리하고 있습니다...');
                const imagePromises = currentProductImages.map(file => fileToBase64(file));
                const base64Images = await Promise.all(imagePromises);
                mediaParts = base64Images.map((data, index) => ({
                    mimeType: currentProductImages[index].type,
                    data
                }));
            }
            
            setLoadingMessage('GEM이 전략을 분석하고 있습니다...');
            const metadata = selectedBuilder.metadata;
            
            const textInputs = (metadata.inputs || [])
                .filter(input => input.type !== 'image')
                .map(input => {
                    const value = currentInputValues[input.name];
                    let displayValue;
                    if (Array.isArray(value)) {
                        displayValue = value.join(', ');
                    } else {
                        displayValue = value || (input.name === '목표' ? '스마트스토어 등록용' : '제공되지 않음');
                    }
                    return `- ${input.label || input.name}: ${displayValue}`;
                })
                .join('\n');
            
            const userInputSection = textInputs;
            
            const currentStep = currentInputValues['실행단계'];
            const isBuilder4MarkdownMode = selectedBuilderId === 'builder4' && 
                (currentStep === '6단계: 종합 카피 보고서 생성' || currentStep === '모든 단계 한번에 분석');

            const isMarkdownOutput = isBuilder4MarkdownMode || (metadata.output_format && !metadata.response_schema);

            const outputFormatInstruction = isMarkdownOutput
                ? `결과는 반드시 아래의 지정된 Markdown 형식으로만 출력해주세요. 각 항목에 대해 구체적이고 실행 가능한 전략을 제시해야 합니다.\n${metadata.output_format}`
                : '응답 스키마에 따라 JSON 형식으로 결과를 제공해주세요.';

            const prompt = `
# INSTRUCTIONS
${metadata.instructions}

# USER_INPUT
${userInputSection}

# OUTPUT_FORMAT
${outputFormatInstruction}
`;
            setLastGeneratedPrompt(prev => ({...prev, [selectedBuilderId]: prompt}));

            const schemaForApi = isMarkdownOutput ? undefined : metadata.response_schema;

            const result = await generateStrategy(prompt, mediaParts, currentAnalysisMode, finalUseSearchGrounding, schemaForApi);
            
            if (schemaForApi) {
                try {
                     const parsedResult = JSON.parse(result);
                     setAnalysisResult(prev => ({...prev, [selectedBuilderId]: parsedResult}));
                } catch (e) {
                    console.error("Failed to parse JSON response:", e);
                    // If parsing fails, it might be markdown that was returned unexpectedly.
                    // Try to render it as is.
                    setAnalysisResult(prev => ({...prev, [selectedBuilderId]: result}));
                }
            } else {
                setLoadingMessage('분석 결과를 한국어로 번역하고 있습니다...');
                const translatedResult = await translateToKorean(result);
                setAnalysisResult(prev => ({...prev, [selectedBuilderId]: translatedResult}));
            }

        } catch (err) {
            console.error(err);
            setError(prev => ({...prev, [selectedBuilderId]: '전략 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.'}));
        } finally {
            setLoadingBuilderId(null);
            setLoadingMessage('');
        }
    }, [selectedBuilder, selectedBuilderId, currentProductImages, currentVideoFile, currentInputValues, currentAnalysisMode, supportsVideo, currentUseSearchGrounding]);

    const handleCopy = () => {
        if (!currentAnalysisResult) return;
        const textToCopy = typeof currentAnalysisResult === 'string'
            ? currentAnalysisResult
            : JSON.stringify(currentAnalysisResult, null, 2);

        navigator.clipboard.writeText(textToCopy).then(() => {
            setCopySuccess(true);
            setTimeout(() => setCopySuccess(false), 2000);
        }).catch(err => {
            console.error('클립보드 복사 실패:', err);
            setError(prev => ({...prev, [selectedBuilderId!]: '결과를 복사하지 못했습니다.'}));
        });
    };
    
    const handlePptExport = async () => {
        if (typeof currentAnalysisResult !== 'string' && typeof currentAnalysisResult !== 'object' || !currentAnalysisResult || !selectedBuilderId) return;
        setIsPptLoading(true);
        setError(prev => ({ ...prev, [selectedBuilderId!]: null }));
        setShowPptEditInfo(false);
        try {
            await exportToPptx(currentAnalysisResult, selectedBuilderId);
            setShowPptEditInfo(true);
            setTimeout(() => setShowPptEditInfo(false), 6000);
        } catch (err) {
            console.error('PPT 생성 실패:', err);
            setError(prev => ({...prev, [selectedBuilderId!]: 'PPT 파일을 생성하지 못했습니다.'}));
        } finally {
            setIsPptLoading(false);
        }
    };
    
    const analysisModeConfig: Record<AnalysisMode, { label: string, description: string }> = useMemo(() => {
        const isBuilder1 = selectedBuilderId === 'builder1';
        return {
            quick: { 
                label: isBuilder1 ? 'a. 빠른 분석' : '빠른 분석', 
                description: 'gemini-3.0-flash: 최신 고속 모델로 신속한 결과가 필요할 때 사용합니다.' 
            },
            standard: { 
                label: isBuilder1 ? 'b. 표준 분석' : '표준 분석', 
                description: 'gemini-3.0-flash: 표준 분석 모드, Google 검색으로 최신 정보를 반영합니다.' 
            },
            deep: { 
                label: isBuilder1 ? 'c. 심층 분석' : '심층 분석', 
                description: isBuilder1 
                    ? 'gemini-3.0-pro: 가장 정밀하고 깊이 있는 분석을 제공하는 최신 모델입니다.' 
                    : 'gemini-3.0-pro: 복잡한 추론과 분석을 위한 최상위 모드입니다.' 
            },
        };
    }, [selectedBuilderId]);

    const renderContentWithPlaceholders = (template: string, data: any): string => {
        if (typeof data !== 'object' || data === null) return "결과 데이터가 올바르지 않습니다.";

        return template.replace(/{{(.*?)}}/g, (match, key) => {
            const trimmedKey = key.trim();
            const value = data[trimmedKey];

            if (value === undefined || value === null) {
                return `[${trimmedKey} 없음]`;
            }
            if (typeof value === 'object') {
                const content = Object.entries(value)
                    .map(([k, v]) => `**${k}:** ${v}`)
                    .join('\n');
                return content;
            }
            return String(value);
        });
    };

    const onStateChangeForBuilder5 = useCallback((updater: BananaCanvasState | ((prevState: BananaCanvasState) => BananaCanvasState)) => {
        setCustomBuilderState(prev => {
            const builderId = 'builder5';
            const currentBuilderState = prev[builderId] || {};
            const newBuilderState = typeof updater === 'function' ? updater(currentBuilderState) : updater;
            return { ...prev, [builderId]: newBuilderState };
        });
    }, []);

    const onStateChangeForBuilder6 = useCallback((updater: PerspectiveAppState | ((prevState: PerspectiveAppState) => PerspectiveAppState)) => {
        setCustomBuilderState(prev => {
            const builderId = 'builder6';
            const currentBuilderState = prev[builderId] || {};
            const newBuilderState = typeof updater === 'function' ? updater(currentBuilderState) : updater;
            return { ...prev, [builderId]: newBuilderState };
        });
    }, []);

    const onStateChangeForBuilder7 = useCallback((updater: RealityArchitectState | ((prevState: RealityArchitectState) => RealityArchitectState)) => {
        setCustomBuilderState(prev => {
            const builderId = 'builder7';
            const currentBuilderState = prev[builderId] || {};
            const newBuilderState = typeof updater === 'function' ? updater(currentBuilderState) : updater;
            return { ...prev, [builderId]: newBuilderState };
        });
    }, []);

    const onStateChangeForBuilder8 = useCallback((updater: DrawingRealismConverterState | ((prevState: DrawingRealismConverterState) => DrawingRealismConverterState)) => {
        setCustomBuilderState(prev => {
            const builderId = 'builder8';
            const currentBuilderState = prev[builderId] || {};
            const newBuilderState = typeof updater === 'function' ? updater(currentBuilderState) : updater;
            return { ...prev, [builderId]: newBuilderState };
        });
    }, []);

    const onStateChangeForBuilder9 = useCallback((updater: NanoStudioState | ((prevState: NanoStudioState) => NanoStudioState)) => {
        setCustomBuilderState(prev => {
            const builderId = 'builder9';
            const currentBuilderState = prev[builderId] || {};
            const newBuilderState = typeof updater === 'function' ? updater(currentBuilderState) : updater;
            return { ...prev, [builderId]: newBuilderState };
        });
    }, []);


    if (builders.length === 0 && !currentError) {
        return (
            <div className="flex items-center justify-center h-screen bg-gray-900">
                <SpinnerIcon />
                <span className="ml-3 text-gray-300">빌더를 불러오는 중...</span>
            </div>
        );
    }
    
    const acceptTypes = supportsVideo ? "image/*,video/*" : "image/png,image/jpeg,image/gif";
    const isLoadingCurrentBuilder = loadingBuilderId === selectedBuilderId;

    const renderSelectedBuilder = () => {
        if (!selectedBuilder) return null;
    
        if (selectedBuilder.id === 'builder6') {
            const state = customBuilderState[selectedBuilder.id] || {};
            return <PerspectiveApp state={state} onStateChange={onStateChangeForBuilder6} />;
        }
    
        if (selectedBuilder.metadata.output_type === 'image') { // This is builder 5
            const state = customBuilderState[selectedBuilder.id] || {};
            return <BananaCanvas builder={selectedBuilder} state={state} onStateChange={onStateChangeForBuilder5} />;
        }

        if (selectedBuilder.id === 'builder7') {
            const state = customBuilderState[selectedBuilder.id] || {};
            return <RealityArchitect state={state} onStateChange={onStateChangeForBuilder7} />;
        }

        if (selectedBuilder.id === 'builder8') {
             const state = customBuilderState[selectedBuilder.id] || {};
            return <DrawingRealismConverter state={state} onStateChange={onStateChangeForBuilder8} />;
        }

        if (selectedBuilder.id === 'builder9') {
             const state = customBuilderState[selectedBuilder.id] || {};
            return <NanoStudio state={state} onStateChange={onStateChangeForBuilder9} />;
        }
    
        const isBuilder1 = selectedBuilder.id === 'builder1' || selectedBuilder.metadata.name.includes('ANT 제품 소싱');
        const isCompactBuilder = true;

        return (
            <div className="max-w-7xl mx-auto">
                <header className={`text-center ${isCompactBuilder ? 'mb-6' : 'mb-10'}`}>
                    <h1 className={`${isCompactBuilder ? 'text-2xl md:text-3xl' : 'text-4xl md:text-5xl'} font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-sky-400 to-indigo-500 mb-2`}>{selectedBuilder.metadata.name.replace(/^\d+\.\s*/, '')}</h1>
                    <p className="text-gray-400 max-w-3xl mx-auto">{selectedBuilder.metadata.description}</p>
                </header>
                
                <div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-2xl font-semibold flex items-center">
                                    <WandIcon />&nbsp;
                                    {isBuilder1 ? '1. 분석 정보 입력' : '분석 정보 입력'}
                                </h2>
                                <button onClick={handleReset} className="flex items-center space-x-2 bg-gray-700 hover:bg-red-800/50 text-sm text-gray-300 hover:text-red-400 font-bold py-2 px-3 rounded-lg transition" aria-label="입력 초기화">
                                    <TrashIcon /> <span>초기화</span>
                                </button>
                            </div>
                            <div className="space-y-6">
                                {selectedBuilder.metadata.inputs.map((input, index) => {
                                    const label = input.label || input.name;
                                    const placeholder = input.placeholder || input.description || '';
                                    const value = currentInputValues[input.name] || '';
                                    const prefix = isBuilder1 ? `${String.fromCharCode(97 + index)}. ` : '';

                                    switch (input.type) {
                                        case 'textarea':
                                            return (
                                                <div key={input.name}>
                                                    <label htmlFor={input.name} className="block text-sm font-medium text-gray-300 mb-2">{prefix}{label} {input.optional && '(선택)'}</label>
                                                    <textarea id={input.name} rows={2} value={value} onChange={(e) => handleInputChange(input.name, e.target.value)} placeholder={placeholder} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"/>
                                                </div>
                                            );
                                        case 'select':
                                            return (
                                                <div key={input.name}>
                                                    <label htmlFor={input.name} className="block text-sm font-medium text-gray-300 mb-2">{prefix}{label}</label>
                                                    <select id={input.name} value={value} onChange={(e) => handleInputChange(input.name, e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition">
                                                        <option value="">선택하세요...</option>
                                                        {input.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                                    </select>
                                                </div>
                                            );
                                        case 'checkbox':
                                            return (
                                                <div key={input.name}>
                                                    <label className="block text-sm font-medium text-gray-300 mb-2">{prefix}{label}</label>
                                                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                                                        {input.options?.map(opt => (
                                                            <label key={opt} className="flex items-center space-x-2 cursor-pointer">
                                                                <input type="checkbox" checked={(value as string[]).includes(opt)} onChange={(e) => handleCheckboxChange(input.name, opt, e.target.checked)} className="h-4 w-4 rounded border-gray-500 bg-gray-700 text-sky-600 focus:ring-sky-600"/>
                                                                <span>{opt}</span>
                                                            </label>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        case 'image':
                                            const currentCount = currentProductImages.length || (currentVideoFile ? 1: 0);
                                            let countDisplay;
                                            if (selectedBuilderId === 'builder3') {
                                                countDisplay = `(${currentCount})`;
                                            } else {
                                                const maxImages = MAX_IMAGES_BUILDER_1_2;
                                                countDisplay = `(${currentCount} / ${supportsVideo ? '1 video or' : ''} ${maxImages} images)`;
                                            }

                                            // Specialized Image Uploader for Builder 1
                                            if (isBuilder1) {
                                                return (
                                                    <div key={input.name}>
                                                        <label className="block text-sm font-medium text-gray-300 mb-2">{prefix}{label} {countDisplay}</label>
                                                        <div 
                                                            ref={dropZoneRef}
                                                            className={`mt-2 flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-600 hover:border-sky-500 transition focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none ${currentProductImages.length > 0 ? 'p-4' : 'px-4 py-6 min-h-[150px]'}`}
                                                            onDragOver={handleDragOverForBuilder1}
                                                            onDrop={handleDropForBuilder1}
                                                            onPaste={handlePasteForBuilder1}
                                                            tabIndex={0}
                                                            onClick={() => currentProductImages.length === 0 && dropZoneRef.current?.focus()}
                                                        >
                                                            {currentProductImages.length > 0 ? (
                                                                <div className="w-full">
                                                                    <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-5 gap-2 w-full max-h-[300px] overflow-y-auto custom-scrollbar p-1">
                                                                        {currentProductImages.map((file, index) => (
                                                                            <div key={index} className="relative group aspect-square">
                                                                                <img src={URL.createObjectURL(file)} alt={`preview ${index}`} className="w-full h-full object-cover rounded-md border border-gray-600" />
                                                                                <button 
                                                                                    onClick={(e) => { e.stopPropagation(); removeImage(index); }} 
                                                                                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-lg hover:bg-red-600 transition-colors z-10"
                                                                                    title="삭제"
                                                                                >
                                                                                    <CloseIcon />
                                                                                </button>
                                                                            </div>
                                                                        ))}
                                                                        <label htmlFor="file-upload-b1" className="flex flex-col items-center justify-center border-2 border-dashed border-gray-600 rounded-md aspect-square hover:border-sky-500 hover:bg-gray-800 transition cursor-pointer group">
                                                                            <PlusIcon className="h-6 w-6 text-gray-500 group-hover:text-sky-500" />
                                                                            <span className="text-xs text-gray-500 group-hover:text-sky-500 mt-1">추가</span>
                                                                        </label>
                                                                    </div>
                                                                    <div className="mt-2 flex justify-between items-center text-xs text-gray-500">
                                                                         <span>드래그 또는 클릭하여 추가</span>
                                                                         <span>{currentProductImages.length} / 40</span>
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="text-center">
                                                                    <button 
                                                                        type="button"
                                                                        onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                                                                        className="mx-auto block p-2 rounded-full hover:bg-gray-700 transition"
                                                                    >
                                                                        <UploadIcon />
                                                                    </button>
                                                                    <div className="mt-4 flex flex-col text-sm leading-6 text-gray-400 select-none">
                                                                        <label htmlFor="file-upload-b1" className="relative cursor-pointer rounded-md font-semibold text-sky-400 hover:text-sky-500">
                                                                            <span>파일 선택</span>
                                                                        </label>
                                                                        <p className="mt-2">또는 이곳을 클릭 후 <span className="font-bold text-sky-300">Ctrl+V</span> (붙여넣기) 하거나 드래그하세요</p>
                                                                    </div>
                                                                    <p className="text-xs leading-5 text-gray-500 mt-2">PNG, JPG, GIF up to 4MB</p>
                                                                </div>
                                                            )}
                                                            
                                                            <input 
                                                                id="file-upload-b1" 
                                                                ref={fileInputRef} 
                                                                name="file-upload-b1" 
                                                                type="file" 
                                                                className="sr-only" 
                                                                multiple 
                                                                accept={acceptTypes} 
                                                                onChange={handleFileChange} 
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            }

                                            return (
                                                <div key={input.name}>
                                                    <label className="block text-sm font-medium text-gray-300 mb-2">{prefix}{label} {countDisplay}</label>
                                                    <div className="mt-2 flex justify-center rounded-lg border-2 border-dashed border-gray-600 px-6 py-10 hover:border-sky-500 transition">
                                                        <div className="text-center">
                                                            <UploadIcon />
                                                            <div className="mt-4 flex text-sm leading-6 text-gray-400">
                                                                <label htmlFor="file-upload" className="relative cursor-pointer rounded-md font-semibold text-sky-400 focus-within:outline-none focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2 focus-within:ring-offset-gray-900 hover:text-sky-500">
                                                                    <span>파일 선택</span>
                                                                    <input id="file-upload" name="file-upload" type="file" className="sr-only" multiple accept={acceptTypes} onChange={handleFileChange} />
                                                                </label>
                                                                <p className="pl-1">또는 드래그 앤 드롭</p>
                                                            </div>
                                                            <p className="text-xs leading-5 text-gray-500">{supportsVideo ? 'Video or ' : ''}PNG, JPG, GIF up to 10MB</p>
                                                        </div>
                                                    </div>
                                                    {currentVideoFile && (
                                                        <div className="mt-4 grid grid-cols-1 gap-2">
                                                            <div className="relative group aspect-video">
                                                                <video src={URL.createObjectURL(currentVideoFile)} controls className="w-full h-full object-contain rounded-md bg-black"></video>
                                                                <button onClick={removeVideo} className="absolute top-1 right-1 bg-black bg-opacity-60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                    <CloseIcon />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                    {currentProductImages.length > 0 && (
                                                        <div className="mt-4 grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-5 gap-2">
                                                            {currentProductImages.map((file, index) => (
                                                                <div key={index} className="relative group aspect-square">
                                                                    <img src={URL.createObjectURL(file)} alt={`preview ${index}`} className="w-full h-full object-cover rounded-md" />
                                                                    <button onClick={() => removeImage(index)} className="absolute top-1 right-1 bg-black bg-opacity-60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                        <CloseIcon />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        case 'text':
                                        default:
                                            return (
                                                <div key={input.name}>
                                                    <label htmlFor={input.name} className="block text-sm font-medium text-gray-300 mb-2">{prefix}{label} {input.optional && '(선택)'}</label>
                                                    <input type="text" id={input.name} value={value} onChange={(e) => handleInputChange(input.name, e.target.value)} placeholder={placeholder} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" />
                                                </div>
                                            );
                                    }
                                })}
                            </div>
                        </div>

                        <div className="bg-gray-800 p-6 rounded-xl shadow-lg flex flex-col h-full border border-gray-700">
                            <h2 className="text-2xl font-semibold mb-4 flex items-center">
                                <SparklesIcon />&nbsp;
                                {isBuilder1 ? '3. 분석 결과' : '분석 결과'}
                            </h2>
                            {currentAnalysisResult && (
                                <div className="flex justify-between items-center mb-4">
                                    <div className="flex space-x-1 border border-gray-600 rounded-lg p-1">
                                        <button onClick={() => handleSetOutputView('result')} className={`px-3 py-1 text-sm rounded-md transition ${currentOutputView === 'result' ? 'bg-sky-600 text-white' : 'hover:bg-gray-700'}`}>
                                            분석 결과
                                        </button>
                                        <button onClick={() => handleSetOutputView('prompt')} className={`px-3 py-1 text-sm rounded-md transition ${currentOutputView === 'prompt' ? 'bg-sky-600 text-white' : 'hover:bg-gray-700'}`}>
                                            프롬프트 보기
                                        </button>
                                    </div>
                                    {currentOutputView === 'result' && (
                                        <div className="flex items-center space-x-2">
                                            <button onClick={handleCopy} className="flex items-center space-x-2 bg-gray-700 hover:bg-gray-600 text-white font-bold py-2 px-3 rounded-lg transition" disabled={copySuccess}>
                                                <CopyIcon />
                                                <span>{copySuccess ? '복사 완료!' : '복사'}</span>
                                            </button>
                                            
                                            <div className="relative">
                                                <button onClick={handlePptExport} className="flex items-center space-x-2 bg-orange-600 hover:bg-orange-700 text-white font-bold py-2 px-3 rounded-lg transition" disabled={isPptLoading}>
                                                    {isPptLoading ? <SpinnerIcon /> : <FileDownloadIcon />}
                                                    <span>{isPptLoading ? 'PPT 생성중...' : 'PPT 저장'}</span>
                                                </button>
                                                {showPptEditInfo && (
                                                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 bg-gray-700 text-white text-sm rounded-lg p-3 shadow-lg z-10 border border-gray-500">
                                                        <p className="font-semibold text-center text-sky-300">✅ 다운로드 완료!</p>
                                                        <p className="mt-1 text-center text-gray-200">파일을 열 때 상단의 <strong className="text-yellow-300">'편집 사용'</strong> 버튼을 클릭해야 수정할 수 있습니다.</p>
                                                    </div>
                                                )}
                                            </div>
                                            
                                        </div>
                                    )}
                                </div>
                            )}
                            <div className="flex-grow bg-gray-900 rounded-lg overflow-y-auto" style={{ minHeight: '300px' }}>
                                {isLoadingCurrentBuilder ? (
                                    <div className="flex flex-col items-center justify-center h-full p-4">
                                        <SpinnerIcon />
                                        <p className="mt-4 text-gray-400">{loadingMessage}</p>
                                    </div>
                                ) : currentError ? (
                                    <div className="text-red-400 p-4 bg-red-900/20 rounded-md">{currentError}</div>
                                ) : currentAnalysisResult ? (
                                    currentOutputView === 'result' ? (
                                        (selectedBuilder.metadata.output?.layout === 'tabs' && typeof currentAnalysisResult === 'object') ? (
                                            <div>
                                                <div className="border-b border-gray-700">
                                                    <nav className="-mb-px flex space-x-4 px-4" aria-label="Tabs">
                                                        {selectedBuilder.metadata.output.tabs.map(tab => (
                                                            <button key={tab.label} onClick={() => setActiveTabs(p => ({...p, [selectedBuilderId]: tab.label}))}
                                                                className={`${currentActiveTab === tab.label ? 'border-sky-500 text-sky-400' : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-500'}
                                                                whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition`}>
                                                                {tab.label}
                                                            </button>
                                                        ))}
                                                    </nav>
                                                </div>
                                                <div className="p-4 markdown-content">
                                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                      {renderContentWithPlaceholders(selectedBuilder.metadata.output.tabs.find(t => t.label === currentActiveTab)?.content || '', currentAnalysisResult)}
                                                    </ReactMarkdown>
                                                </div>
                                            </div>
                                        ) : (selectedBuilderId === 'builder1' && typeof currentAnalysisResult === 'object' && currentAnalysisResult?.slides) ? (
                                            <div className="p-4 space-y-6 markdown-content compact-tables">
                                                {currentAnalysisResult.project_title && (
                                                    <h2 className="text-2xl font-bold text-center text-sky-400 mb-4">{currentAnalysisResult.project_title}</h2>
                                                )}
                                                {currentAnalysisResult.slides.map((slide: any, index: number) => {
                                                    const leftComps = slide.components?.filter((c: any) => c.type?.includes('left')) || [];
                                                    const rightComps = slide.components?.filter((c: any) => c.type?.includes('right')) || [];
                                                    const fullWidthComps = slide.components?.filter((c: any) => !c.type?.includes('left') && !c.type?.includes('right')) || [];
                                                    const isTwoColumn = leftComps.length > 0 || rightComps.length > 0;
                                        
                                                    const renderComponent = (comp: any, compIndex: number) => (
                                                        <div key={compIndex} className="mb-6 last:mb-0">
                                                            {comp.title && <h4 className="text-md font-semibold text-sky-300 mb-2">{comp.title}</h4>}
                                                            {comp.content && <p className="text-gray-300 whitespace-pre-line">{comp.content}</p>}
                                                            {comp.items && (
                                                                <ul className="list-disc pl-5 space-y-1 text-gray-300">
                                                                    {comp.items.map((item: string, itemIndex: number) => (
                                                                        <li key={itemIndex}>{item}</li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                            {comp.data?.rows && (
                                                                <table className="w-full text-sm mt-2 compact-table-style">
                                                                    {comp.data.headers && (
                                                                        <thead>
                                                                            <tr className="bg-gray-700">
                                                                                {comp.data.headers.map((header: string, hIndex: number) => (
                                                                                    <th key={hIndex} className="p-2 text-left font-semibold border border-gray-600">{header}</th>
                                                                                ))}
                                                                            </tr>
                                                                        </thead>
                                                                    )}
                                                                    <tbody>
                                                                        {comp.data.rows.map((row: string[], rIndex: number) => (
                                                                            <tr key={rIndex} className="border-t border-gray-700 even:bg-gray-800/50 hover:bg-sky-900/20">
                                                                                {row.map((cell: string, cIndex: number) => (
                                                                                    <td key={cIndex} className="p-2 border border-gray-600">{cell}</td>
                                                                                ))}
                                                                            </tr>
                                                                        ))}
                                                                    </tbody>
                                                                </table>
                                                            )}
                                                        </div>
                                                    );
                                        
                                                    return (
                                                        <div key={slide.slide_id || index} className="p-4 border border-gray-700 rounded-lg bg-gray-900/50">
                                                            <h3 className="text-xl font-semibold text-gray-100 border-b border-gray-600 pb-2 mb-4">
                                                                <span className="text-sky-400">Slide {slide.slide_id}</span>: {slide.title}
                                                            </h3>
                                                            {slide.subtitle && <p className="text-sm text-gray-400 mb-4">{slide.subtitle}</p>}
                                                            
                                                            {isTwoColumn ? (
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                                    <div>{leftComps.map(renderComponent)}</div>
                                                                    <div>{rightComps.map(renderComponent)}</div>
                                                                </div>
                                                            ) : (
                                                                <div>{fullWidthComps.map(renderComponent)}</div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div className="p-4 markdown-content compact-tables">
                                                <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                                                    table: ({node, ...props}) => {
                                                        if (selectedBuilderId === 'builder1' || selectedBuilderId === 'builder2') {
                                                            return <table className="compact-table-style" {...props} />;
                                                        }
                                                        return <table {...props} />;
                                                    }
                                                }}>
                                                    {typeof currentAnalysisResult === 'string' ? currentAnalysisResult : JSON.stringify(currentAnalysisResult, null, 2)}
                                                </ReactMarkdown>
                                            </div>
                                        )
                                    ) : (
                                        <pre className="p-4 whitespace-pre-wrap text-sm text-gray-300 font-mono">{currentLastGeneratedPrompt}</pre>
                                    )
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 p-4">
                                        <SparklesIcon />
                                        <h3 className="mt-2 text-lg font-medium text-gray-300">ANT GEM에 오신 것을 환영합니다</h3>
                                        <p className="mt-1 text-sm">상품 URL, 이미지, 분석 목표를 입력하여 종합 소싱 및 마케팅 전략 보고서를 생성하세요.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    
                    <div className={`${isCompactBuilder ? 'mt-4 p-3' : 'mt-8 p-6'} bg-gray-800 rounded-xl border border-gray-700`}>
                                        <h3 className={`${isCompactBuilder ? 'text-sm' : 'text-lg'} font-semibold mb-2`}>{isBuilder1 ? '2. 분석 모드 설정' : '분석 모드 설정'}</h3>
                                        <div className={`grid grid-cols-1 md:grid-cols-3 ${isCompactBuilder ? 'gap-2' : 'gap-4'}`}>
                                            {Object.entries(analysisModeConfig).map(([key, config]) => (
                                                <div key={key} onClick={() => handleAnalysisModeChange(key as AnalysisMode)} className={`${isCompactBuilder ? 'p-2' : 'p-4'} rounded-lg cursor-pointer border-2 transition ${currentAnalysisMode === key ? 'border-sky-500 bg-sky-900/50' : 'border-gray-600 hover:border-gray-500'}`}>
                                                    <h4 className={`font-bold text-white ${isCompactBuilder ? 'text-xs' : ''}`}>{config.label}</h4>
                                                    <p className={`${isCompactBuilder ? 'text-[10px]' : 'text-sm'} text-gray-400`}>{config.description}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className={`text-center ${isCompactBuilder ? 'mt-4' : 'mt-10'}`}>
                                        <button onClick={handleGenerate} disabled={isLoadingCurrentBuilder} className={`bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold rounded-full shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition transform hover:scale-105 ${isCompactBuilder ? 'py-2 px-6 text-base' : 'py-3 px-8 text-lg'}`}>
                                            {isLoadingCurrentBuilder ? <SpinnerIcon /> : <SparklesIcon />}
                                            <span className="ml-2">{isLoadingCurrentBuilder ? '생성 중...' : (selectedBuilder.metadata.action_label || 'AI 전략 생성').replace('🚀 ','')}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
        );
    };


    return (
        <div className="flex h-screen bg-gray-900 text-gray-200 font-sans">
            <aside className="w-64 bg-gray-800 p-4 border-r border-gray-700 flex flex-col">
                <h1 className="text-xl font-bold text-sky-400 mb-6">Builder Select</h1>
                <nav className="flex-grow flex flex-col space-y-2 overflow-y-auto">
                    {builders.map(builder => (
                         <div key={builder.id} className="group relative">
                            <button
                                onClick={() => handleBuilderSelect(builder.id)}
                                className={`w-full p-2 text-sm rounded-lg text-left transition ${selectedBuilderId === builder.id ? 'bg-sky-600 text-white' : 'hover:bg-gray-700'}`}
                            >
                                {builder.metadata.name}
                            </button>
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={(e) => { e.stopPropagation(); handleOpenEditModal(builder); }} className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-600 rounded-md">
                                    <PencilIcon />
                                </button>
                                <button onClick={(e) => { e.stopPropagation(); handleDeleteBuilder(builder.id); }} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-gray-600 rounded-md">
                                    <TrashIcon />
                                </button>
                            </div>
                        </div>
                    ))}
                </nav>
                <div className="mt-4 space-y-2">
                    <button 
                        onClick={handleAddNewBuilder}
                        className="w-full flex items-center justify-center space-x-2 bg-gray-700 hover:bg-sky-800/50 text-sm text-gray-300 hover:text-sky-300 font-bold py-2 px-3 rounded-lg transition"
                    >
                        <PlusIcon />
                        <span>새 빌더 추가</span>
                    </button>
                    <button 
                        onClick={handleResetBuildersToDefault}
                        className="w-full flex items-center justify-center space-x-2 bg-gray-700 hover:bg-red-800/50 text-sm text-gray-300 hover:text-red-400 font-bold py-2 px-3 rounded-lg transition"
                    >
                        <RefreshIcon />
                        <span>기본값으로 초기화</span>
                    </button>
                </div>
            </aside>
            
            {editingBuilder && (
                 <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50" onClick={() => setEditingBuilder(null)}>
                    <div className="bg-gray-800 rounded-xl shadow-2xl p-6 w-full max-w-4xl max-h-[90vh] flex flex-col border border-gray-600" onClick={(e) => e.stopPropagation()}>
                        <h2 className="text-2xl font-bold mb-2 text-sky-400">빌더 설정 및 프롬프트 수정</h2>
                        <p className="text-gray-400 mb-6 text-sm">
                            이곳에서 빌더의 이름, 설명, AI 지침을 수정할 수 있습니다. <br />
                            빌더는 주로 마크다운 또는 JSON 중 하나의 출력 형식을 사용합니다. 현재 활성화된 형식이 강조 표시됩니다.
                        </p>
                        <div className="flex-grow overflow-y-auto pr-4 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">빌더 이름</label>
                                <input type="text" value={editingBuilder.name} onChange={(e) => setEditingBuilder({...editingBuilder, name: e.target.value})} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500"/>
                            </div>
                             <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">설명</label>
                                <textarea value={editingBuilder.description} onChange={(e) => setEditingBuilder({...editingBuilder, description: e.target.value})} rows={3} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500"/>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">AI 지침 (Instructions)</label>
                                <textarea value={editingBuilder.instructions || ''} onChange={(e) => setEditingBuilder({...editingBuilder, instructions: e.target.value})} rows={10} className="w-full bg-gray-900 font-mono text-sm border border-gray-600 rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500"/>
                            </div>
                            <div className={`p-1 rounded-lg transition ${editingBuilder.output_format ? 'bg-sky-900/30' : 'opacity-60'}`}>
                                <label className="block text-sm font-medium text-gray-300 mb-1">출력 형식 마크다운 (Output Format)</label>
                                <textarea value={editingBuilder.output_format || ''} onChange={(e) => setEditingBuilder({...editingBuilder, output_format: e.target.value})} rows={10} className={`w-full bg-gray-900 font-mono text-sm border rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500 transition ${editingBuilder.output_format ? 'border-sky-700' : 'border-gray-600'}`}/>
                            </div>
                             <div className={`p-1 rounded-lg transition ${editingBuilder.response_schema_string ? 'bg-sky-900/30' : 'opacity-60'}`}>
                                <label className="block text-sm font-medium text-gray-300 mb-1">출력 형식 JSON (Response Schema)</label>
                                <textarea value={editingBuilder.response_schema_string || ''} onChange={(e) => setEditingBuilder({...editingBuilder, response_schema_string: e.target.value})} rows={10} className={`w-full bg-gray-900 font-mono text-sm border rounded-md px-3 py-2 focus:ring-2 focus:ring-sky-500 transition ${editingBuilder.response_schema_string ? 'border-sky-700' : 'border-gray-600'}`}/>
                            </div>
                        </div>
                        <div className="mt-6 flex justify-end space-x-4">
                            <button onClick={() => setEditingBuilder(null)} className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-lg transition">
                                취소
                            </button>
                             <button onClick={handleSaveBuilderChanges} className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition">
                                저장
                            </button>
                        </div>
                    </div>
                </div>
            )}


            <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col">
                <div className="flex-grow">
                    {renderSelectedBuilder()}
                </div>
                {selectedBuilder && selectedBuilder.id !== 'builder6' && selectedBuilder.id !== 'builder7' && selectedBuilder.id !== 'builder8' && selectedBuilder.id !== 'builder9' && selectedBuilder.metadata.output_type !== 'image' && (
                    <footer className="pt-6 mt-auto text-center">
                        <button onClick={() => setIsBuilderPromptVisible(true)} className="text-sm text-gray-400 hover:text-sky-400 transition inline-flex items-center">
                            © 빌더 프롬프트 보기
                        </button>
                    </footer>
                )}
                {isBuilderPromptVisible && selectedBuilder && (
                    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50" onClick={() => setIsBuilderPromptVisible(false)}>
                        <div className="bg-gray-800 rounded-xl shadow-2xl p-6 w-full max-w-4xl max-h-[90vh] flex flex-col border border-gray-600" onClick={(e) => e.stopPropagation()}>
                            <h2 className="text-2xl font-bold mb-4 text-sky-400">빌더 프롬프트 원본</h2>
                            <div className="flex-grow overflow-y-auto pr-4">
                                <h3 className="text-lg font-semibold mt-4 mb-2 text-gray-300">지침 (Instructions)</h3>
                                <pre className="bg-gray-900 p-4 rounded-lg whitespace-pre-wrap text-sm text-gray-300 font-mono">{selectedBuilder.metadata.instructions}</pre>
                                <h3 className="text-lg font-semibold mt-6 mb-2 text-gray-300">출력 형식 (Output Format)</h3>
                                <pre className="bg-gray-900 p-4 rounded-lg whitespace-pre-wrap text-sm text-gray-300 font-mono">{selectedBuilder.metadata.output_format || JSON.stringify(selectedBuilder.metadata.response_schema, null, 2)}</pre>
                                </div>
                            <button onClick={() => setIsBuilderPromptVisible(false)} className="mt-6 bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg self-end transition">
                                닫기
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};

export default App;
