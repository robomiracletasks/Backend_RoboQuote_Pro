import { config } from "../config/env.js";

/**
 * Service to handle Google Drive integrations via Apps Script Web App
 */
export const googleDriveService = {
  /**
   * Upload an image/file to Google Drive
   * @param {Buffer} fileBuffer - The file buffer from multer (memoryStorage)
   * @param {string} mimeType - e.g., 'image/jpeg'
   * @param {string} fileName - Original file name
   * @param {string} folderId - Optional Google Drive Folder ID
   * @returns {Promise<{fileId: string, imageUrl: string, fileName: string}>}
   */
  uploadImage: async (fileBuffer, mimeType, fileName, folderId = null) => {
    try {
      const scriptUrl = config.googleAppsScriptUrl;
      if (!scriptUrl) {
        throw new Error("GOOGLE_APPS_SCRIPT_URL is not defined in environment variables.");
      }

      // Convert buffer to base64 (safely handling both Buffers and Uint8Arrays)
      const buffer = Buffer.isBuffer(fileBuffer) ? fileBuffer : Buffer.from(fileBuffer);
      const base64Data = buffer.toString("base64");

      const payload = {
        action: "upload",
        base64: base64Data,
        mimeType,
        fileName,
        folderId: folderId || config.googleDriveFolderId, // Fallback to a default folder if configured
      };

      const response = await fetch(scriptUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to upload image to Google Drive");
      }

      // Instead of storing the direct Google Drive URL (which can get blocked by browsers),
      // we store a relative path to our backend's image proxy route.
      data.imageUrl = `/api/proxy/image/${data.fileId}`;

      return {
        fileId: data.fileId,
        imageUrl: data.imageUrl,
        fileName: data.fileName,
      };
    } catch (error) {
      console.error("Google Drive Upload Error:", error);
      throw error;
    }
  },

  /**
   * Delete a file from Google Drive
   * @param {string} fileId - The Google Drive File ID
   * @returns {Promise<boolean>}
   */
  deleteImage: async (fileId) => {
    try {
      const scriptUrl = config.googleAppsScriptUrl;
      if (!scriptUrl) {
        throw new Error("GOOGLE_APPS_SCRIPT_URL is not defined in environment variables.");
      }
      if (!fileId) return false;

      const payload = {
        action: "delete",
        fileId,
      };

      const response = await fetch(scriptUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      
      if (!data.success) {
        console.warn(`Failed to delete Google Drive file ${fileId}: ${data.error}`);
        return false;
      }

      return true;
    } catch (error) {
      console.error("Google Drive Delete Error:", error);
      return false; // Soft fail on delete so it doesn't break the main flow
    }
  },
};

export default googleDriveService;
