import "server-only";

export {
  uploadResumeToBlob,
  isBlobStorageConfigured,
  getLocalResumePath,
  getResumeFileBuffer,
  type UploadResumeResult,
} from "./blobStorage";
