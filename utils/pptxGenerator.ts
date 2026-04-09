
import PptxGenJS from 'pptxgenjs';

// --- Options for MODERN builders (now mainly builder 4) ---
const MODERN_TITLE_OPTS: PptxGenJS.TextPropsOptions = { x: 0.5, y: 0.25, w: '90%', h: 0.5, fontSize: 14, bold: true, color: '38BDF8' };

// --- Options for Builder 4 (Styled like Builder 3, as per user request) ---
const B4_SUBTITLE_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, bold: true, color: 'E5E7EB' };
const B4_SUBSUBTITLE_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 9, bold: true, color: 'D1D5DB' };
const B4_BODY_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 8, bold: true, color: 'D1D5DB' };


// --- Options for Builder 3 (New multi-page layout) ---
const B3_SUBTITLE_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, bold: true, color: 'E5E7EB' };
// As per instructions: "폰트 사이즈 굵게 8px" (font size bold 8px)
const B3_BODY_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 8, bold: true, color: 'D1D5DB' };

// --- Options for Builder 1 (New 2-Column Layout) ---
const B1_SECTION_TITLE_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 12, bold: true, color: 'E5E7EB' };
const B1_SUBTITLE_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, bold: true, color: 'E5E7EB' };
const B1_BODY_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 8, color: 'D1D5DB' };
const B1_TABLE_HEAD_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' };
const B1_TABLE_BODY_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, color: 'FFFFFF', align: 'center', valign: 'middle' };

// --- Options for Builder 2 (Restored Original Layout) ---
const B2_SECTION_TITLE_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 12, bold: true, color: 'E5E7EB' };
const B2_SUBTITLE_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, bold: true, color: 'E5E7EB' };
const B2_BODY_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 9, color: 'D1D5DB' };
const B2_TABLE_HEAD_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' };
const B2_TABLE_BODY_OPTS: PptxGenJS.TextPropsOptions = { fontSize: 10, color: 'FFFFFF', align: 'center', valign: 'middle' };


/**
 * Generates PPTX for Builder 1 using the new two-column layout.
 */
const generateBuilder1Pptx = (pptx: PptxGenJS, markdownText: string) => {
    const sections = markdownText.split(/\n(?=(?:🩵|📊|📏|🧩|🧭|🌐|🚀|🛡|🌍|📋)\s)/)
        .map(s => s.trim()).filter(Boolean);

    for (const section of sections) {
        const slide = pptx.addSlide();
        slide.background = { color: '1F2937' };

        const lines = section.split('\n').filter(l => l.trim());
        const sectionTitle = lines.shift()?.replace(/(\p{Emoji_Presentation}|\p{Emoji})/gu, '').replace(/\*\*|/g, '').trim() || '';

        const textBlocks: { subtitle?: string; body: string[] }[] = [];
        const tableLines: string[] = [];
        let currentTextBlock: { subtitle?: string; body: string[] } | null = null;

        const flushTextBlock = () => {
            if (currentTextBlock) {
                textBlocks.push(currentTextBlock);
                currentTextBlock = null;
            }
        };

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine || trimmedLine === '---') continue;

            if (trimmedLine.startsWith('|')) {
                flushTextBlock();
                tableLines.push(trimmedLine);
            } else if (trimmedLine.startsWith('####') || trimmedLine.startsWith('**')) {
                flushTextBlock();
                const subtitle = trimmedLine.replace(/^(####|\*\*)\s*/, '').replace(/\*\*$/, '').trim();
                currentTextBlock = { subtitle, body: [] };
            } else if (currentTextBlock) {
                currentTextBlock.body.push(trimmedLine);
            } else {
                currentTextBlock = { body: [trimmedLine] };
            }
        }
        flushTextBlock();
        
        slide.addText(sectionTitle, { x: 0.5, y: 0.25, w: '90%', h: 0.5, ...B1_SECTION_TITLE_OPTS });
        const currentY = 0.9;
        
        const hasText = textBlocks.length > 0;
        const hasTable = tableLines.length > 0;

        const renderText = (x: PptxGenJS.Coord, y: PptxGenJS.Coord, w: PptxGenJS.Coord) => {
            const richText: PptxGenJS.TextProps[] = [];
            textBlocks.forEach((block, index) => {
                if(block.subtitle) {
                    richText.push({ text: block.subtitle, options: {...B1_SUBTITLE_OPTS, breakLine: true } });
                }
                block.body.forEach(line => {
                    const text = line.replace(/^\s*[-*]\s*/, '• ').replace(/\*\*/g, '');
                    richText.push({ text, options: {...B1_BODY_OPTS, breakLine: true }});
                });
                if(index < textBlocks.length - 1) {
                   richText.push({ text: '', options: { breakLine: true } }); // Space between text blocks
                }
            });
            slide.addText(richText, { x, y, w, h: 4, fit: 'shrink' });
        };

        const renderTable = (x: PptxGenJS.Coord, y: PptxGenJS.Coord, w: PptxGenJS.Coord) => {
             const rawTableData = tableLines
                .filter(l => !/\|-*:?--*\|/.test(l))
                .map(l => l.split('|').slice(1, -1).map(cell => cell.trim()));
            if (rawTableData.length > 0) {
                 const tableData = rawTableData.map((row, rIdx) => row.map(cell => ({
                    text: cell,
                    options: rIdx === 0 ? B1_TABLE_HEAD_OPTS : B1_TABLE_BODY_OPTS
                })));
                slide.addTable(tableData, { x, y, w, border: { pt: 1, color: '4B5563' }, fill: { color: '2D3748' } });
            }
        };

        if (hasText && hasTable) {
            renderText(0.5, currentY, '55%');
            renderTable(5.8, currentY, '38%');
        } else if (hasText) {
            renderText(0.5, currentY, '90%');
        } else if (hasTable) {
            renderTable(0.5, currentY, '90%');
        }
    }
};


/**
 * Generates PPTX for Builder 2, using the new two-column layout.
 */
const generateBuilder2Pptx = (pptx: PptxGenJS, markdownText: string) => {
    const sections = markdownText.split(/\n(?=(?:🎬|✍️|🎥|📈)\s)/)
        .map(s => s.trim()).filter(Boolean);

    for (const section of sections) {
        const slide = pptx.addSlide();
        slide.background = { color: '1F2937' };

        const lines = section.split('\n').filter(l => l.trim());
        const sectionTitle = lines.shift()?.replace(/(\p{Emoji_Presentation}|\p{Emoji})/gu, '').replace(/\*\*|/g, '').trim() || '';

        const textBlocks: { subtitle?: string; body: string[] }[] = [];
        const tableLines: string[] = [];
        let currentTextBlock: { subtitle?: string; body: string[] } | null = null;

        const flushTextBlock = () => {
            if (currentTextBlock) {
                textBlocks.push(currentTextBlock);
                currentTextBlock = null;
            }
        };

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine || trimmedLine === '---') continue;

            if (trimmedLine.startsWith('|')) {
                flushTextBlock();
                tableLines.push(trimmedLine);
            } else if (trimmedLine.startsWith('####') || trimmedLine.startsWith('**')) {
                flushTextBlock();
                const subtitle = trimmedLine.replace(/^(####|\*\*)\s*/, '').replace(/\*\*$/, '').trim();
                currentTextBlock = { subtitle, body: [] };
            } else if (currentTextBlock) {
                currentTextBlock.body.push(trimmedLine);
            } else {
                currentTextBlock = { body: [trimmedLine] };
            }
        }
        flushTextBlock();
        
        slide.addText(sectionTitle, { x: 0.5, y: 0.25, w: '90%', h: 0.5, ...B2_SECTION_TITLE_OPTS });
        const currentY = 0.9;
        
        const hasText = textBlocks.length > 0;
        const hasTable = tableLines.length > 0;

        const renderText = (x: PptxGenJS.Coord, y: PptxGenJS.Coord, w: PptxGenJS.Coord) => {
            const richText: PptxGenJS.TextProps[] = [];
            textBlocks.forEach((block, index) => {
                if(block.subtitle) {
                    richText.push({ text: block.subtitle, options: {...B2_SUBTITLE_OPTS, breakLine: true } });
                }
                block.body.forEach(line => {
                    const text = line.replace(/^\s*[-*]\s*/, '• ').replace(/\*\*/g, '');
                    richText.push({ text, options: {...B2_BODY_OPTS, breakLine: true }});
                });
                if(index < textBlocks.length - 1) {
                   richText.push({ text: '', options: { breakLine: true } }); // Space between text blocks
                }
            });
            slide.addText(richText, { x, y, w, h: 4, fit: 'shrink' });
        };

        const renderTable = (x: PptxGenJS.Coord, y: PptxGenJS.Coord, w: PptxGenJS.Coord) => {
             const rawTableData = tableLines
                .filter(l => !/\|-*:?--*\|/.test(l))
                .map(l => l.split('|').slice(1, -1).map(cell => cell.trim()));
            if (rawTableData.length > 0) {
                 const tableData = rawTableData.map((row, rIdx) => row.map(cell => ({
                    text: cell,
                    options: rIdx === 0 ? B2_TABLE_HEAD_OPTS : B2_TABLE_BODY_OPTS
                })));
                slide.addTable(tableData, { x, y, w, border: { pt: 1, color: '4B5563' }, fill: { color: '2D3748' } });
            }
        };

        if (hasText && hasTable) {
            renderText(0.5, currentY, '55%');
            renderTable(5.8, currentY, '38%');
        } else if (hasText) {
            renderText(0.5, currentY, '90%');
        } else if (hasTable) {
            renderTable(0.5, currentY, '90%');
        }
    }
};

/**
 * Generates PPTX for Builder 3 with a fixed multi-page layout based on specific instructions.
 */
const generateBuilder3Pptx = (pptx: PptxGenJS, markdownText: string) => {
    // Split markdown into sections by '### ' or '## '
    const sections = markdownText.split(/\n(?=###\s|##\s)/).map(s => s.trim()).filter(Boolean);
    const mainTitleSection = sections.shift();
    if (!mainTitleSection || !mainTitleSection.startsWith('##')) {
        // Fallback if the title is not found at the start
        sections.unshift(mainTitleSection || '');
    }
    const mainTitle = mainTitleSection?.replace(/##\s*|🚀\s*/g, '').trim() || '스마트스토어 SEO 전략 보고서';
    pptx.title = mainTitle;

    // Group sections for each slide based on the provided image instructions
    const slide1Sections = sections.filter(s => s.startsWith('### 1️⃣') || s.startsWith('### 2️⃣'));
    const slide2Sections = sections.filter(s => s.startsWith('### 3️⃣') || s.startsWith('### 5️⃣'));
    const slide3Sections = sections.filter(s => s.startsWith('### 4️⃣') || s.startsWith('### 🏁'));


    const slideData = [
        { title: `${mainTitle}`, sections: slide1Sections },
        { title: `${mainTitle}`, sections: slide2Sections },
        { title: `${mainTitle}`, sections: slide3Sections }
    ].filter(s => s.sections.length > 0);

    for (const [index, slideInfo] of slideData.entries()) {
        const slide = pptx.addSlide();
        slide.background = { color: '1F2937' };
        const slideTitle = `${slideInfo.title} (${index + 1}/${slideData.length})`;
        slide.addText(slideTitle, MODERN_TITLE_OPTS);
        
        const slideRichText: PptxGenJS.TextProps[] = [];

        slideInfo.sections.forEach((section, sectionIndex) => {
            const lines = section.split('\n');
            const subtitle = lines.shift()?.replace(/###\s*/, '').trim() || '';
            const body = lines.join('\n').trim();

            // Add subtitle ("소제목")
            slideRichText.push({ text: subtitle, options: { ...B3_SUBTITLE_OPTS, breakLine: true } });
            
            // Add one space ("1칸") between subtitle and body
            slideRichText.push({ text: '', options: { fontSize: 4, breakLine: true } }); 

            // Add body content
            const bodyLines = body.split('\n').filter(l => l.trim());
            bodyLines.forEach(line => {
                const text = line.replace(/^\s*[-*]\s*/, '• ').replace(/\*\*/g, '');
                slideRichText.push({ text, options: { ...B3_BODY_OPTS, breakLine: true } });
            });

            // Add three spaces ("3칸") between sections, but not after the last one.
            if (sectionIndex < slideInfo.sections.length - 1) {
                slideRichText.push({ text: '', options: { fontSize: 8, breakLine: true } });
                slideRichText.push({ text: '', options: { fontSize: 8, breakLine: true } });
                slideRichText.push({ text: '', options: { fontSize: 8, breakLine: true } });
            }
        });
        
        // Per user feedback, create one large textbox for all content to fix overlaps.
        // Slide WxH is 10 x 5.625 inches.
        // Title y:0.25, h:0.5 -> ends at 0.75.
        // Textbox width: 80% -> 8 inches. x-pos: (10-8)/2 = 1.0 inch.
        // Textbox height: 60% -> 5.625 * 0.6 = 3.375 inches.
        // Textbox y-pos: Start at 0.9 to give a small gap from title.
        slide.addText(slideRichText, { 
            x: 1.0, 
            y: 0.9, 
            w: '80%', 
            h: 3.375,
            fit: 'shrink',
            valign: 'top'
        });
    }
};

/**
 * Generates PPTX for builder 4 with a stable layout, content packing, and Builder 3's styling.
 */
const generateBuilder4Pptx = (pptx: PptxGenJS, markdownText: string, mainTitle: string) => {
    // Clean main title from markdown and split content into major sections (###)
    const contentWithoutTitle = markdownText.replace(/## .*/, '').trim();
    const sections = contentWithoutTitle.split(/\n(?=###\s)/).map(s => s.trim()).filter(Boolean);

    pptx.title = mainTitle;
    
    // Heuristic: estimated lines per slide. Tuned for better layout.
    const MAX_LINES_PER_SLIDE = 30;

    let allSlideContents: PptxGenJS.TextProps[][] = [];
    let currentSlideContent: PptxGenJS.TextProps[] = [];
    let currentSlideLineCount = 0;

    const addContentToSlide = (content: PptxGenJS.TextProps[], lineCount: number) => {
        // If adding new content exceeds the limit (and the slide is not empty), create a new slide.
        if (currentSlideLineCount + lineCount > MAX_LINES_PER_SLIDE && currentSlideContent.length > 0) {
            allSlideContents.push(currentSlideContent);
            currentSlideContent = [];
            currentSlideLineCount = 0;
        }
        currentSlideContent.push(...content);
        currentSlideLineCount += lineCount;
    };

    sections.forEach((section) => {
        const lines = section.split('\n');
        const sectionTitle = lines.shift()?.replace(/###\s*/, '').trim() || '';
        
        // Add section title (###) and a small spacer after it
        addContentToSlide(
            [
                { text: sectionTitle, options: { ...B4_SUBTITLE_OPTS, breakLine: true } },
                { text: '', options: { fontSize: 4, breakLine: true } }
            ], 
            2
        );
        
        let subSectionContent: string[] = [];
        let subSectionTitle: string | null = null;
        
        // This function processes and adds a subsection (####) or a block of body text to the slide.
        const flushSubSection = () => {
            if (!subSectionTitle && subSectionContent.length === 0) return;

            const richText: PptxGenJS.TextProps[] = [];
            if(subSectionTitle) {
                 richText.push({ text: subSectionTitle, options: { ...B4_SUBSUBTITLE_OPTS, breakLine: true, indentLevel: 1 } });
            }
            subSectionContent.forEach(line => {
                const text = line.replace(/^\s*[-*]\s*/, '• ').replace(/\*\*/g, '');
                richText.push({ text, options: { ...B4_BODY_OPTS, breakLine: true, indentLevel: 2 } });
            });
            
            addContentToSlide(richText, richText.length);
            
            subSectionContent = [];
            subSectionTitle = null;
        };

        lines.forEach(line => {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith('####')) {
                flushSubSection(); // Flush previous subsection content first
                subSectionTitle = trimmedLine.replace(/####\s*/, '').trim();
            } else if (trimmedLine) {
                 subSectionContent.push(trimmedLine);
            }
        });
        flushSubSection(); // Flush any remaining content at the end of the section

        // Add a larger space after the whole section is processed
        addContentToSlide([{ text: '', options: { fontSize: 8, breakLine: true } }], 1);
    });

    // Add the last slide's content if it exists
    if (currentSlideContent.length > 0) {
        allSlideContents.push(currentSlideContent);
    }
    
    // Now, create the actual slides from the prepared content arrays
    allSlideContents.forEach((slideContent, index) => {
        const slide = pptx.addSlide();
        slide.background = { color: '1F2937' };
        const slideTitle = `${mainTitle} (${index + 1}/${allSlideContents.length})`;
        slide.addText(slideTitle, MODERN_TITLE_OPTS);
        
        // Use a single, large textbox for all content on the slide to prevent any overlaps.
        slide.addText(slideContent, {
            x: 1.0, 
            y: 0.9, 
            w: '80%', 
            h: 4.2, // Fixed height for the content area
            fit: 'shrink',
            valign: 'top'
        });
    });
};


export const exportToPptx = async (analysisResult: string | object, builderId: string): Promise<void> => {
    try {
        const pptx = new PptxGenJS();
        pptx.layout = 'LAYOUT_WIDE';
        pptx.author = 'ANT GEM';
        pptx.company = 'ANT';

        if (typeof analysisResult === 'string') {
            const markdownText = analysisResult;
            
            if (builderId === 'builder1') {
                pptx.title = 'ANT 제품 소싱 & 마케팅 GEM Report';
                generateBuilder1Pptx(pptx, markdownText);
            } else if (builderId === 'builder2') {
                 pptx.title = 'ANT 동영상 마케팅 GEM Report';
                 generateBuilder2Pptx(pptx, markdownText);
            } else if (builderId === 'builder3') {
                generateBuilder3Pptx(pptx, markdownText);
            } else { // Fallback for builder 4 and others
                const titleLine = markdownText.trim().split('\n')[0] || '전략 보고서';
                const mainTitle = titleLine.replace(/(\p{Emoji_Presentation}|\p{Emoji})/gu, '').replace(/\*\*|##\s*|^\s*\d+️⃣\s*/g, '').trim();
                pptx.title = mainTitle;
                generateBuilder4Pptx(pptx, markdownText, mainTitle);
            }
        } else {
             throw new Error("Unsupported analysis result format for PPTX export.");
        }
        
        const fileName = (pptx.title || `ANT_Report_${builderId}`).replace(/[^a-zA-Z0-9가-힣]/g, '_');

        await pptx.writeFile({ fileName: `${fileName}.pptx` });
    } catch (error) {
        console.error("Error creating PPTX file:", error);
        throw new Error("Failed to generate PPTX file.");
    }
};
