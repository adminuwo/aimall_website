const OpenAI = require('openai');
const { GoogleGenAI } = require('@google/genai');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();
const { getFullSystemInstruction } = require('../services/configService.js');

const openAiKey = process.env.OPENAI_API_KEY;
const geminiApiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
const projectId = process.env.GCP_PROJECT_ID;
const location = process.env.GCP_LOCATION || 'asia-south1';

let aiProvider = null;
let openaiClient = null;
let aiInstance = null;
let modelName = process.env.AI_MODEL_NAME || 'gpt-4o-mini';
const embeddingModelName = process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small';

if (openAiKey) {
    aiProvider = 'openai';
    openaiClient = new OpenAI({ apiKey: openAiKey });
    if (process.env.OPENAI_MODEL_NAME) {
        modelName = process.env.OPENAI_MODEL_NAME;
    } else if (!process.env.AI_MODEL_NAME || process.env.AI_MODEL_NAME.startsWith('gemini')) {
        modelName = 'gpt-4o-mini';
    }
    console.log(`✅ OpenAI initializing with model: ${modelName}`);
} else if (geminiApiKey) {
    aiProvider = 'gemini';
    modelName = process.env.AI_MODEL_NAME || 'gemini-2.5-flash';
    console.log(`✅ Gemini AI initializing with API Key (${modelName})`);
    aiInstance = new GoogleGenAI({ apiKey: geminiApiKey });
} else if (projectId) {
    aiProvider = 'vertex';
    modelName = process.env.AI_MODEL_NAME || 'gemini-2.5-flash';
    console.log(`✅ Vertex AI initializing with project: ${projectId} via @google/genai SDK`);
    aiInstance = new GoogleGenAI({
        vertexai: true,
        project: projectId,
        location: location
    });
} else {
    console.error('❌ Error: No AI credentials found (set OPENAI_API_KEY or GEMINI_API_KEY).');
}

const getDynamicSystemInstruction = () => {
    return getFullSystemInstruction();
};

module.exports = {
    aiProvider,
    openaiClient,
    modelName,
    embeddingModelName,
    aiInstance,
    getDynamicSystemInstruction
};
