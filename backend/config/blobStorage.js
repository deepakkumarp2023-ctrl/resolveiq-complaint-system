const { BlobServiceClient } = require('@azure/storage-blob');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

async function uploadToBlob(file) {
  if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
    console.warn('Azure Blob Storage not configured — skipping upload');
    return null;
  }
  const blobServiceClient = BlobServiceClient.fromConnectionString(
    process.env.AZURE_STORAGE_CONNECTION_STRING
  );
  const containerClient = blobServiceClient.getContainerClient(
    process.env.AZURE_BLOB_CONTAINER || 'complaint-attachments'
  );
  await containerClient.createIfNotExists({ access: 'blob' });

  const ext      = path.extname(file.originalname);
  const blobName = `${uuidv4()}${ext}`;
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);
  await blockBlobClient.upload(file.buffer, file.buffer.length, {
    blobHTTPHeaders: { blobContentType: file.mimetype }
  });
  return blockBlobClient.url;
}

module.exports = { uploadToBlob };
