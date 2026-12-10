/**
 * Embedding Service
 * Uses OpenAI text-embedding-3-small (primary) or Gemini text-embedding-004 (fallback)
 */

const { aiProvider, openaiClient, embeddingModelName, aiInstance } = require('../config/vertex');

const GEMINI_EMBEDDING_MODEL = 'text-embedding-004';
const SIMILARITY_THRESHOLD = parseFloat(process.env.RAG_THRESHOLD || '0.62');

/**
 * Generate embedding vector for a single text string
 */
async function generateEmbedding(text) {
    const cleanText = text.slice(0, 30000).replace(/\r?\n|\r/g, ' ');

    if (aiProvider === 'openai' && openaiClient) {
        try {
            console.log(`📡 Generating OpenAI embedding (${embeddingModelName}) for: "${text.slice(0, 30)}..."`);
            const response = await openaiClient.embeddings.create({
                model: embeddingModelName,
                input: cleanText,
                dimensions: 768
            });
            if (response?.data?.[0]?.embedding) {
                return response.data[0].embedding;
            }
            throw new Error('Invalid OpenAI embedding response');
        } catch (err) {
            console.error('❌ OpenAI Embedding failed:', err.message);
            throw err;
        }
    }

    if (!aiInstance) {
        console.error('❌ AI Instance not initialized for embeddings.');
        throw new Error('AI client not initialized');
    }

    try {
        console.log(`📡 Generating Gemini embedding for: "${text.slice(0, 30)}..."`);
        const response = await aiInstance.models.embedContent({
            model: GEMINI_EMBEDDING_MODEL,
            contents: [{ parts: [{ text: cleanText }] }],
        });

        if (response?.embedding?.values) return response.embedding.values;
        if (response?.embeddings && response.embeddings[0]?.values) return response.embeddings[0].values;
        if (response?.values) return response.values;

        console.error('❌ Invalid embedding response format:', JSON.stringify(response).slice(0, 200));
        return new Array(768).fill(0);
    } catch (err) {
        console.error('❌ Gemini/Vertex Embedding failed:', err.message);
        throw err;
    }
}

/**
 * Generate embeddings for multiple texts (batched)
 * @returns {number[][]}
 */
async function generateEmbeddingsBatch(texts) {
    const BATCH = 5;
    const results = [];
    for (let i = 0; i < texts.length; i += BATCH) {
        const batch = texts.slice(i, i + BATCH);
        const batchResults = await Promise.all(batch.map(t => generateEmbedding(t)));
        results.push(...batchResults);
        if (i + BATCH < texts.length) {
            await new Promise(r => setTimeout(r, 500));
        }
    }
    return results;
}

/**
 * Cosine similarity between two vectors
 */
function cosineSimilarity(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

module.exports = {
    generateEmbedding,
    generateEmbeddingsBatch,
    cosineSimilarity,
    SIMILARITY_THRESHOLD
};
