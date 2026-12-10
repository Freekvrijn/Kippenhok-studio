import type { Catalog, PriceList, RuleSet } from '../types'
import catalogusJson from './catalogus.json'
import prijslijstJson from './prijslijst.json'
import regelsetsJson from './regelsets.json'

/** Fictieve demo-data (bijlage E van de PRD). Geen echte producten of prijzen. */
export const catalog = catalogusJson as Catalog
export const priceList = prijslijstJson as PriceList
export const ruleSets = regelsetsJson as RuleSet[]

/** De welzijnsregelset die standaard actief is. Er is er altijd één tegelijk actief (PRD 8.4). */
export const DEFAULT_WELFARE_SET = 'welzijn_zorgboeren_v1'
