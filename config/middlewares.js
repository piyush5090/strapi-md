module.exports = [
  'strapi::logger',
  'strapi::errors',
  'strapi::security',
  'strapi::cors',
  'strapi::poweredBy',
  'strapi::query',
  {
    name: 'strapi::body',
    config: {
      formLimit: "256mb",      // limit for form bodies
      jsonLimit: "256mb",      // limit for JSON bodies
      textLimit: "256mb",      // limit for text bodies
      formidable: {
        maxFileSize: 2000 * 1024 * 1024, // max file size in bytes
      },
    },
  },
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
