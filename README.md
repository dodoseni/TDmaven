# Code Quality Analyzer

AI-powered code smell detection for Python and ML projects.
[alt text](image.png)

## Features
- 🔍 ML code smell detection
- 🐍 Python code quality analysis  
- 🤖 AI-powered explanations via local LLM
- 📊 Detailed analysis reports

## Requirements
- Python 3.7+
- OpenAI API key with DeepSeek access
- VS Code 1.60.0+


## Installation

### 1. Install the VS Code Extension
Install the extension from VS Code marketplace

### 2. Set up OpenAI API
- Get an OpenAI API key from https://platform.openai.com/
- Configure DeepSeek access through OpenAI API
- Set your OpenAI API key in VS Code settings or environment variables

### 3. Install Python Dependencies
The extension requires two Python packages to be installed:

#### ML Code Smell Detector
```bash
# Navigate to the ml_smells_detector directory
cd ml_smells_detector
pip install -e .
```

#### Python Code Quality Analyzer
```bash
# Navigate to the python_smells_detector directory  
cd python_smells_detector
pip install -e .
```

#### Note
All required dependencies (including PyYAML) will be automatically installed when you run `pip install -e .` on each package.

## Usage
1. Open a ML(Python) file
2. Click "Code Quality Analyzer" in the sidebar
3. Select analysis type and click "Analyze"
4. Ask questions about the results
5. if Py analysis selected. choose a folder to analyse and repeat step 3-4.

## Known Issues
- Requires OpenAI API key and internet connection
- Python packages must be installed manually before using the extension
- DeepSeek API usage may incur costs
- Make sure both `ml_smells_detector` and `python_smells_detector` packages are properly installed

## Release Notes
### 1.0.0
- Initial release