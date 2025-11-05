// path: ./src/api/media-asset/content-types/media-asset/lifecycles.js

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

// This path must point to your permanent assets folder on your external drive.
const ASSET_ROOT = 'F:/dam_media_assets';

/**
 * A helper function to perform the core hashing and file processing logic.
 * This can be called by either the automated or manual workflow.
 * @param {object} data - The data object for the new entry.
 * @param {string} tempFilePath - The absolute path to the temporary file to be processed.
 */
async function processAsset(data, tempFilePath) {
  // Read the file to calculate its hash
  const fileBuffer = await fs.readFile(tempFilePath);
  const sha256Hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  // Use the original filename to get the extension
  const extension = path.extname(data.OriginalFileName);
  const newFileName = `${sha256Hash}${extension}`;

  // Determine the final storage path based on the hash
  const dir1 = sha256Hash.substring(0, 2);
  const dir2 = sha256Hash.substring(2, 4);
  const newAbsolutePath = path.join(ASSET_ROOT, dir1, dir2);
  const finalPath = path.join(newAbsolutePath, newFileName);
  
  // Inject the final calculated data into the entry
  data.AssetHash = sha256Hash;
  data.RelativePath = `/${dir1}/${dir2}/`;
  
  // Check for duplicates before moving the file
  try {
    await fs.access(finalPath);
    console.log(`Duplicate file detected: ${newFileName}.`);
  } catch (error) {
    // If not a duplicate, create the directory and copy the file
    await fs.mkdir(newAbsolutePath, { recursive: true });
    await fs.copyFile(tempFilePath, finalPath);
  }

  // Clean up the temporary file
  await fs.unlink(tempFilePath);
}


module.exports = {
  /**
   * This hook runs before a new 'Media Asset' is created.
   * It now handles BOTH automated ingestions from a script AND manual uploads from the admin panel.
   */
  async beforeCreate(event) {
    const { data } = event.params;
    console.log(data);

    try {
      // --- WORKFLOW 1: Automated Script Ingestion ---
      // This workflow is identified by the presence of 'ProcessingPath'.
      if (data.ProcessingPath) {
        console.log("Running AUTOMATED ingest workflow...");
        const tempFileId = parseInt(data.ProcessingPath, 10);
        if (tempFileId) {
          const tempFile = await strapi.entityService.findOne('plugin::upload.file', tempFileId);
          if (!tempFile) throw new Error(`Could not find temp file with ID: ${tempFileId}`);
          
          const tempPath = path.join(strapi.dirs.static.public, tempFile.url);
          
          await processAsset(data, tempPath);

          await strapi.plugins.upload.services.upload.remove(tempFile);
          data.ProcessingPath = null;
        }
      } 
      // --- WORKFLOW 2: Manual User Upload ---
      // This workflow is identified by the presence of the 'manual_upload' field.
      else if (data.manual_upload) {
        console.log("Running MANUAL ingest workflow...");
        
        // --- DEFINITIVE FIX: Get the ID from the object, not the object itself ---
        const fileId = data.manual_upload.id; 
        
        if (!fileId || typeof fileId !== 'number') {
            throw new Error('Invalid file ID provided for manual upload.');
        }

        const file = await strapi.entityService.findOne('plugin::upload.file', fileId);
        
        if (!file) throw new Error(`Could not find uploaded file with ID: ${fileId}`);

        if (!data.OriginalFileName) {
          data.OriginalFileName = file.name;
        }

        const tempPath = path.join(strapi.dirs.static.public, file.url);

        await processAsset(data, tempPath);

        data.manual_upload = null; 
      }
    } catch (err) {
      console.error("🔥 Error in DAM lifecycle hook:", err);
      throw new Error("Failed to process and store media asset. Check the Strapi console.");
    }
  },

  /**
   * --- NEW FEATURE ---
   * This hook runs AFTER a 'Media Asset' entry is deleted.
   * Its job is to find and delete the corresponding physical file from the external drive.
   */
  async afterDelete(event) {
    // The 'result' object contains the data of the entry that was just deleted.
    const { result } = event;

    // We only proceed if we have the necessary information to find the file.
    if (result && result.AssetHash && result.OriginalFileName && result.RelativePath) {
      try {
        // Reconstruct the full path to the physical file on the external drive.
        const extension = path.extname(result.OriginalFileName);
        const fileName = `${result.AssetHash}${extension}`;
        const finalPath = path.join(ASSET_ROOT, result.RelativePath, fileName);

        console.log(`Attempting to delete physical file at: ${finalPath}`);

        // Use fs.unlink to delete the file.
        await fs.unlink(finalPath);

        console.log(`✅ Successfully deleted physical file: ${fileName}`);
      } catch (err) {
        // If the file doesn't exist or another error occurs, log it.
        // We don't throw a hard error here because the main database entry is already gone.
        console.error(`🔥 Error in DAM 'afterDelete' hook: Could not delete physical file. It may have already been removed.`, err);
      }
    }
  },
};

