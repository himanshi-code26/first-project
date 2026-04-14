document.addEventListener("DOMContentLoaded", () => {
    // DOM Elements
    const apiKeyInput = document.getElementById("apiKey");
    const saveSettingsBtn = document.getElementById("saveSettingsBtn");
    const settingsModal = document.getElementById("settingsModal");
    const settingsBtn = document.getElementById("settingsBtn");
    const closeSettingsBtn = document.getElementById("closeSettings");

    const topicInput = document.getElementById("topicInput");
    const generateBtn = document.getElementById("generateBtn");
    const loadingIndicator = document.getElementById("loadingIndicator");
    const resultSection = document.getElementById("resultSection");

    const explanationContent = document.getElementById("explanationContent");
    const keyPointsContent = document.getElementById("keyPointsContent");
    const summaryContent = document.getElementById("summaryContent");
    const mcqContent = document.getElementById("mcqContent");

    // Load API Key
    let currentApiKey = localStorage.getItem("gemini_api_key") || "";
    if (currentApiKey) {
        apiKeyInput.value = currentApiKey;
    }

    // Modal Logic
    const openModal = () => { settingsModal.classList.remove("hidden"); };
    const closeModal = () => { settingsModal.classList.add("hidden"); };

    settingsBtn.addEventListener("click", openModal);
    closeSettingsBtn.addEventListener("click", closeModal);
    settingsModal.addEventListener("click", (e) => {
        if (e.target === settingsModal) closeModal();
    });

    saveSettingsBtn.addEventListener("click", () => {
        const val = apiKeyInput.value.trim();
        if (val) {
            currentApiKey = val;
            localStorage.setItem("gemini_api_key", currentApiKey);
            closeModal();

            // Re-check input and maybe flash a success toast (omitted for simplicity)
            const topic = topicInput.value.trim();
            if (topic) {
                topicInput.focus();
            }
        } else {
            alert("Please enter a valid API key.");
        }
    });

    // Generate Logic
    generateBtn.addEventListener("click", async () => {
        const topic = topicInput.value.trim();
        if (!topic) {
            // Optional: add a subtle shake animation to input to indicate error
            topicInput.style.border = "1px solid #e53e3e";
            setTimeout(() => { topicInput.style.border = "none"; }, 1500);
            return;
        }
        if (!currentApiKey) {
            openModal();
            return;
        }

        // Hide results, show loading
        resultSection.classList.add("hidden");
        loadingIndicator.classList.remove("hidden");
        generateBtn.disabled = true;
        generateBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';

        try {
            const data = await generateStudyContent(topic, currentApiKey);
            renderResults(data);
            resultSection.classList.remove("hidden");
            // Scroll to results smoothly
            resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (error) {
            console.error("Error generating content:", error);
            alert("Failed to generate content. Please check your API key and try again.\n\nError: " + error.message);
        } finally {
            loadingIndicator.classList.add("hidden");
            generateBtn.disabled = false;
            generateBtn.innerHTML = '<i class="fa-solid fa-sparkles"></i> Generate';
        }
    });

    // Handle Enter key for topic input
    topicInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            generateBtn.click();
        }
    });

    async function generateStudyContent(topic, apiKey) {
        // Request schema output using Gemini 1.5 Flash
        const promptText = `
You are an expert AI study assistant. The user wants to learn about the topic: "${topic}".
Please construct your response exactly in this JSON structure without any markdown formatting around it or extra text:
{
  "explanation": "A clear, beginner-friendly explanation of the topic (1-2 paragraphs)",
  "keyPoints": ["Point 1", "Point 2", "Point 3", "Point 4", "Point 5"],
  "mcqs": [
    {
      "question": "Question 1 text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option A"
    },
    {
      "question": "Question 2 text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option B"
    },
    {
      "question": "Question 3 text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option C"
    },
    {
      "question": "Question 4 text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option D"
    },
    {
      "question": "Question 5 text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option A"
    }
  ],
  "summary": "A concise 1-2 sentence summary"
}
Make sure all keys match exactly and it's valid JSON. Do not include \`\`\`json markdown blocks. Return JUST JSON.`;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: promptText }]
                }],
                generationConfig: {
                    temperature: 0.7,
                    responseMimeType: "application/json"
                }
            })
        });

        if (!response.ok) {
            const errBody = await response.json().catch(() => ({}));
            throw new Error(`API Error: ${response.status} - ${errBody?.error?.message || response.statusText}`);
        }

        const data = await response.json();

        if (!data.candidates || data.candidates.length === 0) {
            throw new Error("No response generated. The request might have been blocked by safety filters.");
        }

        const candidate = data.candidates[0];
        if (candidate.finishReason !== 'STOP' && (!candidate.content || !candidate.content.parts)) {
            throw new Error(`Generation stopped unexpectedly. Reason: ${candidate.finishReason}`);
        }

        let textResp = candidate.content.parts[0].text;

        // Clean up any markdown formatting just in case
        textResp = textResp.replace(/```json/g, '').replace(/```/g, '').trim();

        return JSON.parse(textResp);
    }

    function renderResults(data) {
        // Render Explanation
        explanationContent.textContent = data.explanation;

        // Render Key Points
        keyPointsContent.innerHTML = '';
        data.keyPoints.forEach(point => {
            const li = document.createElement('li');
            li.textContent = point;
            keyPointsContent.appendChild(li);
        });

        // Render Summary
        summaryContent.textContent = data.summary;

        // Render MCQs
        mcqContent.innerHTML = '';
        data.mcqs.forEach((mcq, index) => {
            const mcqDiv = document.createElement('div');
            mcqDiv.className = 'mcq-item';

            const questionP = document.createElement('p');
            questionP.className = 'mcq-question';
            questionP.textContent = `${index + 1}. ${mcq.question}`;
            mcqDiv.appendChild(questionP);

            const optionsDiv = document.createElement('div');
            optionsDiv.className = 'mcq-options';

            let answered = false;

            mcq.options.forEach(opt => {
                const optDiv = document.createElement('div');
                optDiv.className = 'mcq-option';
                optDiv.textContent = opt;

                optDiv.addEventListener('click', () => {
                    if (answered) return;
                    answered = true;

                    if (opt === mcq.answer) {
                        optDiv.classList.add('correct');
                    } else {
                        optDiv.classList.add('incorrect');
                        // Find and highlight correct option
                        Array.from(optionsDiv.children).forEach(child => {
                            if (child.textContent === mcq.answer) {
                                child.classList.add('correct');
                            }
                        });
                    }
                });

                optionsDiv.appendChild(optDiv);
            });

            mcqDiv.appendChild(optionsDiv);
            mcqContent.appendChild(mcqDiv);
        });
    }
});
