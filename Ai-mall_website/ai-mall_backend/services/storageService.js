/**
 * Storage Service
 * Saves uploaded files to Azure Blob Storage (if configured) or local disk fallback
 */

const fs   = require('fs');
const path = require('path');
const { BlobServiceClient } = require('@azure/storage-blob');

const UPLOAD_DIR = path.join(__dirname, '../uploads');

// Ensure upload dir exists
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let containerClient = null;
function getAzureContainerClient() {
    if (containerClient) return containerClient;
    const connStr = process.env.AZURE_STORAGE_CONNECTION_STRING;
    const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || 'documents';
    if (!connStr) return null;

    const blobServiceClient = BlobServiceClient.fromConnectionString(connStr);
    containerClient = blobServiceClient.getContainerClient(containerName);
    return containerClient;
}

function getContentType(filename) {
    const ext = path.extname(filename || '').toLowerCase();
    const map = {
        '.pdf': 'application/pdf',
        '.txt': 'text/plain',
        '.md': 'text/markdown',
        '.csv': 'text/csv',
        '.json': 'application/json',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        '.doc': 'application/msword'
    };
    return map[ext] || 'application/octet-stream';
}

/**
 * Upload file to Azure Blob Storage or return local path
 * Returns { url, storageType }
 */
async function storeFile(localPath, filename) {
    const client = getAzureContainerClient();

    if (client) {
        try {
            await client.createIfNotExists({ access: 'blob' });
            const safeName = (filename || path.basename(localPath)).replace(/[^a-zA-Z0-9._-]/g, '_');
            const blobName = `documents/${Date.now()}_${safeName}`;
            const blockBlobClient = client.getBlockBlobClient(blobName);

            console.log(`📤 Uploading to Azure Blob Storage: ${blobName}...`);
            await blockBlobClient.uploadFile(localPath, {
                blobHTTPHeaders: { blobContentType: getContentType(safeName) }
            });

            console.log(`✅ Azure Blob upload successful: ${blockBlobClient.url}`);
            return { url: blockBlobClient.url, storageType: 'azure_blob' };
        } catch (e) {
            console.warn(`⚠️ Azure Blob upload failed (${e.message}). Falling back to local storage.`);
            const url = `/uploads/${path.basename(localPath)}`;
            return { url, storageType: 'local' };
        }
    }

    // Local storage fallback
    const url = `/uploads/${path.basename(localPath)}`;
    return { url, storageType: 'local' };
}

/**
 * Delete file from local disk
 */
function deleteLocalFile(filePath) {
    try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (e) { /* ignore */ }
}

module.exports = { storeFile, deleteLocalFile, UPLOAD_DIR };
