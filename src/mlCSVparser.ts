/**
 * Parses and formats ML analysis CSV output for display and LLM consumption
 */
export function formatCsvContent(csvContent: string):  { formattedText: string, filteredText: string, smellNames: string[] } {
    const rows: string[] = [];
    
    const lines = csvContent.split('\n');
    const headers = lines[0].split(',');
    let generalMlSmells: string[] = [];
    let huggingFaceSmells: string[] = [];
    let mlFrameworkSmells: string[] = [];

    let generalMlFiltered: string[] = [];
    let huggingFaceFiltered: string[] = [];
    let mlFrameworkFiltered: string[] = [];

    let generalMlSmellCounts: Record<string, number> = {};
    let huggingFaceSmellCounts: Record<string, number> = {};
    let mlFrameworkSmellCounts: Record<string, number> = {};

    const smellSet: Set<string> = new Set();
    lines.slice(1).forEach((line) => {
        const row = line.split(',');

        if (row.length < headers.length) return;

        const framework = row[0];
        const smellName = row[1];
        const howToFix = row[2];
        const benefits = row[3];
        const filePath = row[4];
        const location = row[5];
        const count = row[6];
        const formattedRow = `
        Smell Name: ${smellName}
        How to Fix: ${howToFix}
        Benefits: ${benefits}
        Location: ${location}
        Count: ${count}
        ----------------------
                `;

        const filteredLines: string[] = [];
        filteredLines.push(`Smell: ${smellName} (Line ${location}, Count: ${count})`);
        
        if (howToFix && howToFix.toLowerCase() !== 'not specified' && howToFix.trim() !== '') {
            filteredLines.push(`Fix: ${howToFix}`);
        }
        if (benefits && benefits.toLowerCase() !== 'not specified' && benefits.trim() !== '') {
            filteredLines.push(`Benefit: ${benefits}`);
        }
        
        const filteredRow = filteredLines.join('\n') + '\n---\n';

        smellSet.add(smellName);

        if (framework === 'General ML') {
            generalMlSmells.push(formattedRow);
            generalMlFiltered.push(filteredRow);
            generalMlSmellCounts[smellName] = (generalMlSmellCounts[smellName] || 0) + 1;
        } else if (framework === 'Hugging Face') {
            huggingFaceSmells.push(formattedRow);
            huggingFaceFiltered.push(filteredRow);
            huggingFaceSmellCounts[smellName] = (huggingFaceSmellCounts[smellName] || 0) + 1;
        } else if (framework === 'The ML Framework') {
            mlFrameworkSmells.push(formattedRow);
            mlFrameworkFiltered.push(filteredRow);
            mlFrameworkSmellCounts[smellName] = (mlFrameworkSmellCounts[smellName] || 0) + 1;
        }
    });

    rows.push('Framework-Specific Smells:\n');

    rows.push(`\nGeneral ML Smells (Total: ${generalMlSmells.length}):`);
    for (const [smellName, count] of Object.entries(generalMlSmellCounts)) {
        rows.push(`${smellName}: ${count}`);
    }
    rows.push(generalMlSmells.join('\n'));

    rows.push(`\nHugging Face Smells (Total: ${huggingFaceSmells.length}):`);
    for (const [smellName, count] of Object.entries(huggingFaceSmellCounts)) {
        rows.push(`${smellName}: ${count}`);
    }
    rows.push(huggingFaceSmells.join('\n'));

    rows.push(`\nThe ML Framework Smells (Total: ${mlFrameworkSmells.length}):`);
    for (const [smellName, count] of Object.entries(mlFrameworkSmellCounts)) {
        rows.push(`${smellName}: ${count}`);
    }
    rows.push(mlFrameworkSmells.join('\n'));

    const filteredRows: string[] = [];
    
    filteredRows.push('Code Smell Analysis Summary:');
    filteredRows.push(`Total General ML Smells: ${generalMlSmells.length}`);
    filteredRows.push(`Total Hugging Face Smells: ${huggingFaceSmells.length}`);
    filteredRows.push(`Total ML Framework Smells: ${mlFrameworkSmells.length}`);
    filteredRows.push('\nDetailed Smells:');

    if (generalMlFiltered.length > 0) {
        filteredRows.push('\nGeneral ML Smells:');
        filteredRows.push(generalMlFiltered.join('\n'));
    }
    
    if (huggingFaceFiltered.length > 0) {
        filteredRows.push('\nHugging Face Smells:');
        filteredRows.push(huggingFaceFiltered.join('\n'));
    }
    
    if (mlFrameworkFiltered.length > 0) {
        filteredRows.push('\nML Framework Smells:');
        filteredRows.push(mlFrameworkFiltered.join('\n'));
    }

    return {
        formattedText: rows.join('\n'),
        filteredText: filteredRows.join('\n'),
        smellNames: Array.from(smellSet),
    };
}
