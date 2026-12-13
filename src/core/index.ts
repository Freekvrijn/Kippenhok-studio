/**
 * De kern van de Hok-Studio: configuratie, regelmotor en prijsmotor.
 * Puur TypeScript, zonder React en zonder browser. Zo kan deze map later ongewijzigd naar een server.
 */
export * from './types'
export { catalog, priceList, ruleSets, DEFAULT_WELFARE_SET } from './data'
export { defaultConfiguration, findModel, fitsIn, footprint, hasValidCount, isCustomSize } from './config'
export {
  coopPlacement,
  DEFAULT_PLACEMENT,
  fitsInsideRun,
  nearestPlacement,
  PLACEMENT_SIDES,
  PLACEMENT_STEP,
  placementRange,
  planLayout,
  RUN_CLEARANCE,
  samePlacement,
  type PlanLayout,
  type PlanRect,
} from './placement'
export { buildBom } from './bom'
export { priceBom, priceConfiguration, priceListLabel } from './price'
export { applyFix, validateConfiguration } from './rules'
export { formatDate, formatEuro, formatMeters, formatNumber, formatQty, lineCents, parseEuro, taxCents } from './money'
