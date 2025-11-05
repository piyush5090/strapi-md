// path: ./src/api/media-asset/routes/custom-routes.js
module.exports = {
  routes: [
    {
      method: 'PUT',
      path: '/media-assets/bulk-update-by-filter',
      handler: 'media-asset.bulkUpdateByFilter',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/media-assets/bulk-delete-by-filter',
      handler: 'media-asset.bulkDeleteByFilter',
      config: {
        // --- THIS IS THE FIX ---
        // By adding this config block, we tell Strapi to run its default
        // middleware, including the body parser that reads your JSON payload.
        policies: [],
        middlewares: [],
        // --- END OF FIX ---
      },
    },
    // --- NEW PURGE ENDPOINT ---
    {
      method: 'DELETE',
      path: '/media-assets/purge-all', // The endpoint to delete everything
      handler: 'media-asset.purgeAll',   // Points to our new controller action
      config: {
        // We can add extra security policies here later
      },
    },
  ],
};

