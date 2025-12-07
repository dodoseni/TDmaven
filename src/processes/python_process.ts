import * as child_process from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

const OUTPUT_FOLDER = 'output';

export function runCodeQualityScript(filePath: string) {
    // Get the extension's installation path
    const extension = vscode.extensions.getExtension('dodoseni.codeanalyzer-test');
    if (!extension) {
        throw new Error('Extension not found. Cannot locate Python analyzer.');
    }
    
    // Resolve the Python analyzer directory from the extension path
    const extensionPath = extension.extensionPath;
    let cwd = path.join(extensionPath, 'python_smells_detector');
    
    // Fallback: check if it exists, if not try workspace-relative path for development
    if (!fs.existsSync(cwd)) {
        const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        const developmentPath = workspaceRoot ? path.join(workspaceRoot, 'python_smells_detector') : null;
        if (developmentPath && fs.existsSync(developmentPath)) {
            cwd = developmentPath;
        } else {
            throw new Error(`Python analyzer not found at ${cwd} or ${developmentPath}`);
        }
    }
    
    const configFilePath = path.join(cwd, 'code_quality_config.yaml');
    
    // Set output files to be in the output directory
    const outputFolderPath = path.join(cwd, OUTPUT_FOLDER);
    const outputBaseName = path.join(outputFolderPath, 'analysis_report');
    
    // Determine the correct Python executable for cross-platform compatibility
    const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
    
    // Run the Python script as a module from the src directory to handle relative imports
    const srcDir = path.join(cwd, 'src');
    const command = [pythonExecutable, '-m', 'code_quality_analyzer.main', filePath, '--config', configFilePath, '--output', outputBaseName];
    
    console.log(`Platform: ${process.platform}`);
    console.log(`Python executable: ${pythonExecutable}`);
    console.log(`Extension path: ${extensionPath}`);
    console.log(`Resolved Python analyzer cwd: ${cwd}`);
    console.log(`Config file path: ${configFilePath}`);
    console.log(`Output base name: ${outputBaseName}`);
    console.log(`Running command: ${command.join(' ')} in directory: ${cwd}`);

    return new Promise<{ txtFilePath: string, csvFilePath: string, processOutput: string }>((resolve, reject) => {
        // Ensure the output folder exists in the python analyzer directory
        const outputFolderPath = path.join(cwd, OUTPUT_FOLDER);
        if (!fs.existsSync(outputFolderPath)) {
            fs.mkdirSync(outputFolderPath, { recursive: true });
            console.log(`Created output folder: ${outputFolderPath}`);
        } else {
            console.log(`Output folder already exists: ${outputFolderPath}`);
        }

        // Use src directory as working directory for module imports
        const srcDir = path.join(cwd, 'src');
        
        // Additional diagnostics
        console.log(`Base directory exists: ${fs.existsSync(cwd)}`);
        console.log(`Src directory exists: ${fs.existsSync(srcDir)}`);
        console.log(`Config file exists: ${fs.existsSync(configFilePath)}`);
        
        // Check if the Python analyzer main module exists
        const mainModulePath = path.join(srcDir, 'code_quality_analyzer', 'main.py');
        console.log(`Main module exists at: ${mainModulePath} - ${fs.existsSync(mainModulePath)}`);
        
        const process = child_process.spawn(command[0], command.slice(1), { cwd: srcDir });

        let output = '';
        let error = '';

        process.stdout.on('data', (data) => {
            output += data.toString();
            // Only log stdout in development (when workspace contains the analyzer)
            if (cwd.includes(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '')) {
                console.log(`Python analyzer stdout: ${data.toString()}`);
            }
        });

        process.stderr.on('data', (data) => {
            const stderrText = data.toString();
            error += stderrText;
            
            // Completely suppress stderr output to keep console clean
            // All errors are still captured in the 'error' variable for debugging if needed
        });

        process.on('close', (code) => {
            if (code === 0) {
                // Check for the existence of the expected output files
                // The Python analyzer might use different naming, so let's try both
                let txtFilePath = path.join(outputFolderPath, 'analysis_report.txt');
                let csvFilePath = path.join(outputFolderPath, 'analysis_report.csv');
                
                // Also try the default names from the Python script
                const altTxtFilePath = path.join(outputFolderPath, 'code_quality_report.txt');
                const altCsvFilePath = path.join(outputFolderPath, 'code_quality_report.csv');
                
                // Check which files exist
                if (!fs.existsSync(txtFilePath) && fs.existsSync(altTxtFilePath)) {
                    txtFilePath = altTxtFilePath;
                }
                if (!fs.existsSync(csvFilePath) && fs.existsSync(altCsvFilePath)) {
                    csvFilePath = altCsvFilePath;
                }

                console.log(`Expected output files: ${txtFilePath}, ${csvFilePath}`);

                // Check if files were created successfully
                if (fs.existsSync(txtFilePath) && fs.existsSync(csvFilePath)) {
                    console.log('Files created successfully.');
                    const csvContent = fs.readFileSync(csvFilePath, 'utf8');
                    const txtContent = fs.readFileSync(txtFilePath, 'utf8');
                    resolve({ txtFilePath, csvFilePath, processOutput: output });
                } else {
                    console.error('Failed to create output files.');
                    console.error(`Checked paths: ${txtFilePath}, ${csvFilePath}`);
                    console.error(`Alt paths: ${altTxtFilePath}, ${altCsvFilePath}`);
                    reject('Failed to create output files.');
                }
            } else {
                console.error(`Process exited with code ${code}`);
                reject(`Error: ${error}`);
            }
        });
    });
}
