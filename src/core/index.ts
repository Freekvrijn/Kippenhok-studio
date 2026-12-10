/**
 * De kern van de Hok-Studio: configuratie, regelmotor en prijsmotor.
 * Puur TypeScript, zonder React en zonder browser. Zo kan deze map later ongewijzigd naar een server.
 */
export * from './types'
export { catalog, priceList, ruleSets, DEFAULT_WELFARE_SET } from './data'
export { defaultConfiguration, findModel, hasValidCount, isCustomSize } from './config'
export { buildBom } from './bom'
export { priceBom, priceConfiguration, priceListLabel } from './price'
export { applyFix, validateConfiguration } from './rules'
export { formatEuro, formatMeters, formatNumber, formatQty, lineCents, taxCents } from './money'
