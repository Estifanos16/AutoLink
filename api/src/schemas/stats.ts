export const statsJsonSchema = {
  type: 'object',
  properties: {
    drivers: { type: 'number' },
    admins: { type: 'number' },
    requestsByStatus: {
      type: 'object',
      properties: {
        OPEN: { type: 'number' },
        IN_PROGRESS: { type: 'number' },
        RESOLVED: { type: 'number' },
        CLOSED: { type: 'number' },
        CANCELLED: { type: 'number' },
      },
      required: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'],
    },
    brands: {
      type: 'object',
      properties: {
        total: { type: 'number' },
        active: { type: 'number' },
      },
      required: ['total', 'active'],
    },
    models: {
      type: 'object',
      properties: {
        total: { type: 'number' },
        active: { type: 'number' },
      },
      required: ['total', 'active'],
    },
    guides: {
      type: 'object',
      properties: {
        total: { type: 'number' },
        published: { type: 'number' },
        drafts: { type: 'number' },
      },
      required: ['total', 'published', 'drafts'],
    },
  },
  required: ['drivers', 'admins', 'requestsByStatus', 'brands', 'models', 'guides'],
};
