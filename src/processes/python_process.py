import os
import subprocess
#import vscode
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # This will allow all origins by default

UPLOAD_FOLDER = 'uploads'
OUTPUT_FOLDER = 'outputs'
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER

# Ensure the directories exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

@app.route('/upload', methods=['POST'])
def upload_file():
    # Check if a file was uploaded
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400

    file = request.files['file']

    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400

    # Only accept .py files
    if file and file.filename.endswith('.py'):
        # Save the uploaded file
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], file.filename)
        file.save(file_path)

        # Run the Code Smeller tool on the uploaded file
        output_csv = run_code_smeller(file_path)

        # Check if CSV was generated
        if output_csv and os.path.exists(output_csv):
            return send_file(output_csv, mimetype='text/csv', as_attachment=True)
        else:
            return jsonify({"error": "Code smell analysis failed"}), 500

    else:
        return jsonify({"error": "Invalid file type. Only .py files are allowed."}), 400

def run_code_smeller(file_path):
    """
    Run the existing Code Smeller Python tool on the uploaded file and generate a CSV report.
    This assumes that the Code Smeller tool is a command-line program that generates CSV output.
    """
    # Path to the Code Smeller output CSV
    output_csv_path = os.path.join(app.config['OUTPUT_FOLDER'], 'code_smells_report.csv')

    # Command to run the Code Smeller with the input file and output path
    try:
        # Update this command according to the CLI usage
        command = ['python', 'D:\\PROSA\\MtsTechDebt\\codeanalyzer-test\\ml_code_smell_detector\\cli.py', 'analyze', '--path', file_path]
        
        # Run the command and wait for it to finish
        subprocess.run(command, check=True)
        
        return output_csv_path
    except subprocess.CalledProcessError as e:
        print(f"Error during code smell analysis: {e}")
        return None

if __name__ == '__main__':
    app.run(debug=True)

