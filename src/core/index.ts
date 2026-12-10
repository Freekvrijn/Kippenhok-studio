/**
 * De kern van de Hok-Studio: configuratie, regelmotor en prijsmotor.
 * Puur TypeScript, zonder React en zonder browser. Zo kan deze map later ongewijzigd naar een server.
 */
export * from './types'
export { catalog, priceList, ruleSets, DEFAULT_WELFARE_SET } from './data'
export { defaultConfiguration, findModel, fitsIn, footprint, hasValidCount, isCustomSize } from './config'
export { buildBom } from './bom'
export { priceBom, priceConfiguration, priceListLabel } from './price'
export { applyFix, validateConfiguration } from './rules'
export { formatDate, formatEuro, formatMeters, formatNumber, formatQty, lineCents, taxCents } from './money'
