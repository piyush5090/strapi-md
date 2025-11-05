// path: ./src/api/media-asset/controllers/media-asset.js
'use strict';

const { createCoreController } = require('@strapi/strapi').factories;

const fs = require('fs/promises');
const path = require('path');
const ASSET_ROOT = 'F:/dam_media_assets';

module.exports = createCoreController('api::media-asset.media-asset', ({ strapi }) => ({
  
  /**
   * Custom action to update multiple Media Asset entries based on a filter.
   * This uses a more robust two-step "find, then update" process.
   */
  async bulkUpdateByFilter(ctx) {
    const { filters, data } = ctx.request.body;

    if (!filters || typeof filters !== 'object' || !data || typeof data !== 'object') {
      return ctx.badRequest('Request body must include "filters" and "data" objects.');
    }

    try {
      // --- STEP 1: FIND ---
      // First, find all the entries that match the filter criteria.
      const entriesToUpdate = await strapi.entityService.findMany('api::media-asset.media-asset', {
        filters: filters,
        fields: ['id'], // We only need their IDs
      });

      if (entriesToUpdate.length === 0) {
        return ctx.send({ message: "No assets found matching the filter. Nothing to update." });
      }

      const entryIds = entriesToUpdate.map(entry => entry.id);

      // --- STEP 2: UPDATE ---
      // Now, loop through the IDs and update each one individually.
      // Promise.all runs these updates concurrently for better performance.
      await Promise.all(
        entryIds.map(id => 
          strapi.entityService.update('api::media-asset.media-asset', id, {
            data: data,
          })
        )
      );
      
      return ctx.send({
        message: `Successfully updated ${entryIds.length} assets matching the filter.`,
      });

    } catch (err) {
      console.error("🔥 Error during bulk update execution:", err);
      return ctx.internalServerError('An error occurred during the bulk update by filter.', err);
    }
  },
  async bulkDeleteByFilter(ctx) {
    const { filters } = ctx.request.body;

    if (!filters || typeof filters !== 'object') {
      return ctx.badRequest('Request body must include a "filters" object.');
    }

    try {
      // Use Strapi's built-in `deleteMany` service. This is the most efficient method.
      const deletedEntries = await strapi.db.query('api::media-asset.media-asset').deleteMany({
        where: filters, // The "WHERE" clause for the deletion
      });

      return ctx.send({
        message: `Successfully deleted ${deletedEntries.count} assets matching the filter.`,
      });

    } catch (err) {
      console.error("🔥 Error during bulk delete execution:", err);
      return ctx.internalServerError(`An error occurred during the bulk delete by filter.${err}`, err);
    }
  },

  /**
   * --- CORRECTED AND SCALABLE PURGE FUNCTION ---
   * A highly destructive action that deletes ALL media asset entries
   * and their corresponding physical files by processing them in manageable batches.
   */
  async purgeAll(ctx) {
    console.log('--- Starting Purge Operation ---');
    const BATCH_SIZE = 1000; // Process 1000 records at a time
    let totalDbDeleted = 0;
    let totalFilesDeleted = 0;
    
    try {
      while (true) {
        // --- STEP 1: FIND A BATCH OF ASSETS ---
        const batch = await strapi.db.query('api::media-asset.media-asset').findMany({
          select: ['id', 'AssetHash', 'OriginalFileName', 'RelativePath'],
          limit: BATCH_SIZE,
        });

        // If no more assets are found, the purge is complete.
        if (batch.length === 0) {
          console.log('No more assets to process. Purge complete.');
          break;
        }
        
        console.log(`Found a batch of ${batch.length} assets to process...`);
        const idsToDelete = batch.map(asset => asset.id);

        // --- STEP 2: DELETE THE PHYSICAL FILES FOR THIS BATCH ---
        let batchFilesDeleted = 0;
        for (const asset of batch) {
          if (asset.AssetHash && asset.OriginalFileName && asset.RelativePath) {
            try {
              const extension = path.extname(asset.OriginalFileName);
              const fileName = `${asset.AssetHash}${extension}`;
              const finalPath = path.join(ASSET_ROOT, asset.RelativePath, fileName);
              await fs.unlink(finalPath);
              batchFilesDeleted++;
            } catch (fileErr) {
              console.error(`Could not delete file for AssetHash ${asset.AssetHash}: ${fileErr.message}`);
            }
          }
        }
        totalFilesDeleted += batchFilesDeleted;
        console.log(`Deleted ${batchFilesDeleted} physical files for this batch.`);

        // --- STEP 3: DELETE THE DATABASE ENTRIES FOR THIS BATCH ---
        const { count } = await strapi.db.query('api::media-asset.media-asset').deleteMany({
          where: { id: { $in: idsToDelete } },
        });
        totalDbDeleted += count;
        console.log(`Deleted ${count} database entries for this batch.`);
      }

      return ctx.send({
        message: 'Purge operation completed successfully.',
        databaseEntriesDeleted: totalDbDeleted,
        physicalFilesDeleted: totalFilesDeleted,
      });

    } catch (err) {
      console.error("🔥 Error during purge operation:", err);
      return ctx.internalServerError('An error occurred during the purge operation.', {
        totalDatabaseEntriesDeleted: totalDbDeleted,
        totalPhysicalFilesDeleted: totalFilesDeleted,
        error: err.message
      });
    }
  },

  // Your other custom actions can remain here
}));

