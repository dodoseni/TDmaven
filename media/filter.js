// filter.js

let fullAnalysisText = "";

function extractSmellsFromOutput(text) {
	const smellSet = new Set();
	const lines = text.split('\n');

	lines.forEach(line => {
		const match = line.match(/Code Smells:\s*(.*)/i);
		if (match && match[1]) {
			const smells = match[1].split(',').map(s => s.trim());
			smells.forEach(smell => {
				if (smell) smellSet.add(smell);
			});
		}
	});

	return Array.from(smellSet);
}

function populateDropdown(smells) {
	const dropdown = document.getElementById('filterType');
	dropdown.innerHTML = '<option value="all">All</option>';
	smells.forEach(smell => {
		const opt = document.createElement('option');
		opt.value = smell;
		opt.textContent = smell;
		dropdown.appendChild(opt);
	});
}

function applySelectedFilter() {
	const selectedSmell = document.getElementById('filterType').value;
	const outputBox = document.getElementById('llmOutput');

	if (selectedSmell === 'all') {
		outputBox.value = fullAnalysisText;
		return;
	}

	const lines = fullAnalysisText.split('\n');
	const filtered = lines.filter(line => line.includes(selectedSmell));
	outputBox.value = filtered.join('\n');
}

document.addEventListener('DOMContentLoaded', () => {
	document.getElementById('applyFilter').addEventListener('click', applySelectedFilter);

	window.addEventListener('message', (event) => {
		const message = event.data;
 
		if (message.command === 'analysisResult') {
			fullAnalysisText = message.data || "";
			document.getElementById('llmOutput').value = fullAnalysisText;

			const smells = extractSmellsFromOutput(fullAnalysisText);
			populateDropdown(smells);
		}
	});
});
