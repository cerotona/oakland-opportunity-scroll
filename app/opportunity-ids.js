import { opportunities } from '../public/catalog.js';
export const opportunityIds = new Set(opportunities.map(item => item.id));
