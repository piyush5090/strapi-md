import type { Schema, Struct } from '@strapi/strapi';

export interface ExtraMetadataPexelsDetails extends Struct.ComponentSchema {
  collectionName: 'components_extra_metadata_pexels_details';
  info: {
    displayName: 'Pexels Details';
  };
  attributes: {
    avg_color: Schema.Attribute.String;
    pexels_id: Schema.Attribute.Integer;
    photographer_url: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'extra-metadata.pexels-details': ExtraMetadataPexelsDetails;
    }
  }
}
