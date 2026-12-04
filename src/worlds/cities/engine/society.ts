// Who lives in the city: names as people of that place and time were named, the trades and shops of
// the era with the goods they handle, and the identity of any resident — name, age, family, house,
// work — made the same way every time from where and when they live, so clicking a person or a
// building always tells the same story. These are imagined but typical people; the trades, names and
// ways of living follow what historians know of the period.
import { mark, t, tp } from './i18n'
import { hashString, makeRng, type Rng } from './rng'
import type { CitizenRecord } from './demographics'
import type { Culture, LatLng } from './types'

// --- where: the naming customs of a region ------------------------------------------------------------

export type Region = 'italy' | 'greece' | 'egypt' | 'levant' | 'mesopotamia' | 'anatolia' | 'england' | 'france' | 'iberia' |
  'mexico' | 'andes' | 'northamerica' | 'china' | 'japan' | 'india' | 'other'

export function regionOf(center: LatLng): Region {
  const [lat, lng] = center
  if (lat > 36 && lat < 47.5 && lng > 6.5 && lng < 18.6) return 'italy'
  if (lat > 34.5 && lat < 41.8 && lng > 19.3 && lng < 26.7) return 'greece'
  if (lat > 39.5 && lat < 42.5 && lng > 26.7 && lng < 30) return 'anatolia'
  if (lat > 21.5 && lat < 31.7 && lng > 24.5 && lng < 35) return 'egypt'
  if (lat > 29 && lat < 34.5 && lng > 34 && lng < 36.9) return 'levant'
  if (lat > 29 && lat < 37.5 && lng > 40 && lng < 48.5) return 'mesopotamia'
  if (lat > 49.8 && lat < 56 && lng > -6 && lng < 2) return 'england'
  if (lat > 42.2 && lat < 51.2 && lng > -5 && lng < 8.3) return 'france'
  if (lat > 36 && lat < 43.9 && lng > -9.6 && lng < 3.4) return 'iberia'
  if (lat > 14 && lat < 33 && lng > -118 && lng < -86) return 'mexico'
  if (lat > -23 && lat < 2 && lng > -82 && lng < -66) return 'andes'
  if (lat > 24 && lat < 50 && lng > -100 && lng < -66) return 'northamerica'
  if (lat > 18 && lat < 45 && lng > 97 && lng < 124) return 'china'
  if (lat > 30 && lat < 46 && lng > 129 && lng < 146) return 'japan'
  if (lat > 6 && lat < 35 && lng > 68 && lng < 90) return 'india'
  return 'other'
}

// --- names ---------------------------------------------------------------------------------------------

export interface Name { given: string; full: string }

type Namer = (rng: Rng, sex: 'm' | 'f', status: Status, family?: string) => { given: string; full: string; family: string }
export type Status = 'elite' | 'citizen' | 'commoner' | 'freed' | 'enslaved' | 'foreign' | 'clergy'

const pick = <T,>(rng: Rng, a: readonly T[]) => a[Math.floor(rng() * a.length) % a.length]

const ROMAN = {
  praenomina: ['Gaius', 'Lucius', 'Marcus', 'Publius', 'Quintus', 'Titus', 'Sextus', 'Aulus', 'Decimus', 'Gnaeus', 'Spurius', 'Tiberius', 'Manius', 'Servius'],
  nomina: ['Iulius', 'Cornelius', 'Claudius', 'Valerius', 'Aemilius', 'Fabius', 'Antonius', 'Caecilius', 'Domitius', 'Flavius', 'Aurelius', 'Sempronius',
    'Licinius', 'Pompeius', 'Calpurnius', 'Junius', 'Tullius', 'Vettius', 'Popidius', 'Annius', 'Statilius', 'Ulpius', 'Aelius', 'Octavius', 'Sulpicius', 'Plautius'],
  cognomina: ['Felix', 'Rufus', 'Severus', 'Maximus', 'Priscus', 'Saturninus', 'Secundus', 'Celer', 'Faustus', 'Primus', 'Pudens', 'Crispus', 'Paulinus',
    'Longus', 'Niger', 'Verus', 'Clemens', 'Fortunatus', 'Proculus', 'Sabinus', 'Gallus', 'Varus', 'Fuscus', 'Macer', 'Rusticus', 'Vitalis'],
  greek: { m: ['Eros', 'Hermes', 'Phileros', 'Philetus', 'Onesimus', 'Epaphroditus', 'Chrysanthus', 'Hilarus', 'Diodorus', 'Alexander', 'Anicetus', 'Daphnus', 'Tychicus', 'Callistus'],
    f: ['Chrysis', 'Daphne', 'Helpis', 'Tyche', 'Irene', 'Phoebe', 'Thallusa', 'Musa', 'Hedone', 'Elpis', 'Glycera', 'Philematium', 'Nice', 'Charis'] },
  women: ['Prima', 'Secunda', 'Tertia', 'Maxima', 'Paulla', 'Rufina', 'Severa', 'Faustina', 'Sabina', 'Vitalis', 'Procula', 'Marcella', 'Lucilla', 'Domitilla', 'Aurelia'],
}
const romanNamer: Namer = (rng, sex, status, family) => {
  const nomen = family ?? pick(rng, ROMAN.nomina)
  if (status === 'enslaved') {
    const g = pick(rng, ROMAN.greek[sex])
    return { given: g, full: `${g}, enslaved in the household of the ${plural(nomen)}`, family: nomen }
  }
  if (sex === 'f') {
    const fem = nomen.replace(/us$/, 'a')
    const g = rng.chance(0.6) ? pick(rng, ROMAN.women) : pick(rng, ROMAN.cognomina).replace(/us$/, 'a')
    const name = status === 'freed' ? `${fem} ${pick(rng, ROMAN.greek.f)}` : `${fem} ${g}`
    return { given: name.split(' ')[1], full: name, family: nomen }
  }
  const prae = pick(rng, ROMAN.praenomina)
  // a freedman takes his former owner's names and keeps his own as a cognomen
  const cog = status === 'freed' ? pick(rng, ROMAN.greek.m) : pick(rng, ROMAN.cognomina)
  return { given: prae, full: `${prae} ${nomen} ${cog}`, family: nomen }
}
const plural = (nomen: string) => nomen.replace(/ius$/, 'ii').replace(/us$/, 'i')

const GREEK = {
  m: ['Kallias', 'Nikias', 'Lysias', 'Philon', 'Demetrios', 'Ariston', 'Kleon', 'Euthydemos', 'Sostratos', 'Mnesikles', 'Theodoros', 'Diodotos', 'Glaukon', 'Charmides', 'Hipponikos', 'Polemarchos', 'Lykon', 'Apollodoros'],
  f: ['Philinna', 'Mnesarete', 'Glykera', 'Myrrhine', 'Lysistrate', 'Hegeso', 'Archestrate', 'Nikarete', 'Kallisto', 'Theano', 'Phanostrate', 'Melitta', 'Habrosyne', 'Kleito'],
  demes: ['Kerameis', 'Melite', 'Kollytos', 'Skambonidai', 'Kydathenaion', 'Alopeke', 'Acharnai', 'Piraeus', 'Paiania', 'Marathon', 'Sounion', 'Koile'],
  foreign: { m: ['Manes', 'Sosias', 'Syros', 'Thratta', 'Kerdon', 'Midas', 'Tibeios'], f: ['Thratta', 'Syra', 'Lyde', 'Phrygia'] },
}
const greekNamer: Namer = (rng, sex, status, family) => {
  if (status === 'enslaved' || status === 'foreign') {
    const g = pick(rng, GREEK.foreign[sex])
    return { given: g, full: status === 'enslaved' ? `${g}, enslaved in the household of ${family ?? pick(rng, GREEK.m)}` : `${g}, a metic (resident foreigner)`, family: family ?? g }
  }
  const g = pick(rng, GREEK[sex])
  const father = family ?? pick(rng, GREEK.m)
  return sex === 'm'
    ? { given: g, full: `${g} son of ${father}, of ${pick(rng, GREEK.demes)}`, family: father }
    : { given: g, full: `${g} daughter of ${father}`, family: father }
}

const EGYPT = {
  m: ['Amenemope', 'Khaemwaset', 'Paneb', 'Sennedjem', 'Nebamun', 'Ramose', 'Huy', 'Penbuy', 'Neferhotep', 'Ipuy', 'Amennakht', 'Djehutymose', 'Pashedu', 'Nakht'],
  f: ['Merit', 'Iyneferti', 'Henutmehyt', 'Tiye', 'Nefertari', 'Baketamun', 'Mutemwia', 'Taweret', 'Isis', 'Hatnefer', 'Wabet', 'Sitamun'],
}
const egyptNamer: Namer = (rng, sex, status, family) => {
  const g = pick(rng, EGYPT[sex])
  const parent = family ?? pick(rng, EGYPT.m)
  return { given: g, full: sex === 'm' ? `${g}, son of ${parent}` : `${g}, daughter of ${parent}`, family: parent }
}

const ARABIC = {
  m: ['Ahmad', 'Muhammad', 'Ali', 'Hasan', 'Husayn', 'Umar', 'Yusuf', 'Ibrahim', 'Ismail', 'Abd Allah', 'Khalid', 'Salih', 'Musa', 'Yahya', 'Jafar', 'Abbas'],
  f: ['Fatima', 'Zaynab', 'Khadija', 'Aisha', 'Maryam', 'Ruqayya', 'Sitt al-Dar', 'Amina', 'Hafsa', 'Asma', 'Sukayna', 'Umm Kulthum'],
  nisba: ['al-Baghdadi', 'al-Basri', 'al-Kufi', 'al-Misri', 'al-Dimashqi', 'al-Halabi', 'al-Maqdisi', 'al-Iskandarani', 'al-Farisi', 'al-Andalusi'],
  laqab: ['al-Khabbaz (the baker)', 'al-Bazzaz (the cloth merchant)', 'al-Warraq (the copyist)', 'al-Haddad (the smith)', 'al-Attar (the perfumer)', 'al-Najjar (the carpenter)', 'al-Sabbagh (the dyer)'],
}
const arabicNamer: Namer = (rng, sex, _status, family) => {
  const g = pick(rng, ARABIC[sex])
  const father = family ?? pick(rng, ARABIC.m)
  const tail = rng.chance(0.5) ? pick(rng, ARABIC.nisba) : pick(rng, ARABIC.laqab)
  return { given: g, full: sex === 'm' ? `${g} ibn ${father} ${tail}` : `${g} bint ${father}`, family: father }
}

const OTTOMAN = {
  m: ['Mehmed', 'Ahmed', 'Mustafa', 'Hasan', 'Hüseyin', 'İbrahim', 'Süleyman', 'Osman', 'Ali', 'Halil', 'Yusuf', 'Ömer', 'Mahmud', 'Recep'],
  f: ['Ayşe', 'Fatma', 'Hatice', 'Emine', 'Zeynep', 'Rabia', 'Hanife', 'Şerife', 'Saliha', 'Kerime'],
  greek: { m: ['Yorgos', 'Dimitrios', 'Ioannis', 'Konstantinos', 'Nikolaos', 'Panagiotis'], f: ['Eleni', 'Maria', 'Anastasia', 'Sofia', 'Kyriaki'] },
  armenian: { m: ['Hagop', 'Kevork', 'Garabed', 'Mardiros', 'Bedros'], f: ['Mariam', 'Anoush', 'Takuhi', 'Siranush'] },
  jewish: { m: ['Avram', 'Moshe', 'Yitzhak', 'Shlomo', 'Yaakov'], f: ['Rahel', 'Sara', 'Rivka', 'Esther', 'Bulisa'] },
}
const ottomanNamer: Namer = (rng, sex, status, family) => {
  const r = rng()
  if (r < 0.15) { const g = pick(rng, OTTOMAN.greek[sex]); return { given: g, full: `${g} (a Greek Orthodox resident)`, family: family ?? g } }
  if (r < 0.23) { const g = pick(rng, OTTOMAN.armenian[sex]); return { given: g, full: `${g} (an Armenian resident)`, family: family ?? g } }
  if (r < 0.3) { const g = pick(rng, OTTOMAN.jewish[sex]); return { given: g, full: `${g} (a Jewish resident)`, family: family ?? g } }
  const g = pick(rng, OTTOMAN[sex])
  const title = sex === 'm' ? (status === 'elite' ? ' Pasha' : status === 'clergy' ? ' Efendi' : rng.chance(0.3) ? ' Ağa' : '') : ' Hanım'
  return { given: g, full: `${g}${title}`, family: family ?? g }
}

const BYZ = {
  m: ['Ioannes', 'Konstantinos', 'Michael', 'Basileios', 'Leon', 'Nikephoros', 'Theodoros', 'Georgios', 'Andronikos', 'Stephanos', 'Demetrios', 'Niketas', 'Petros'],
  f: ['Anna', 'Theodora', 'Eirene', 'Maria', 'Zoe', 'Eudokia', 'Helena', 'Theophano', 'Euphrosyne', 'Kale', 'Thekla'],
  trades: ['the baker', 'the silk-weaver', 'the notary', 'the money-changer', 'the perfumer', 'the boatman', 'the candle-maker', 'the cook'],
  houses: ['Doukas', 'Komnenos', 'Phokas', 'Skleros', 'Argyros', 'Palaiologos', 'Laskaris', 'Kantakouzenos'],
}
const byzNamer: Namer = (rng, sex, status, family) => {
  const g = pick(rng, BYZ[sex])
  if (status === 'elite') { const h = family ?? pick(rng, BYZ.houses); return { given: g, full: `${g} ${h}`, family: h } }
  return { given: g, full: `${g} ${pick(rng, BYZ.trades)}`, family: family ?? g }
}

const HEBREW = {
  m: ['Yehoshua', 'Yohanan', 'Shimon', 'Elazar', 'Yehudah', 'Matityahu', 'Yosef', 'Hananiah', 'Natan', 'Yaakov', 'Levi', 'Zekharyah'],
  f: ['Miryam', 'Shelamzion', 'Shalom', 'Hannah', 'Marta', 'Yehoyishma', 'Elisheva', 'Sarah', 'Shiphrah', 'Yohanna'],
}
const levantNamer: Namer = (rng, sex, _status, family) => {
  const g = pick(rng, HEBREW[sex])
  const father = family ?? pick(rng, HEBREW.m)
  return { given: g, full: sex === 'm' ? `${g} son of ${father}` : `${g} daughter of ${father}`, family: father }
}

const BABYLON = {
  m: ['Nabu-ahhe-iddin', 'Marduk-zer-ibni', 'Itti-Marduk-balatu', 'Iddin-Marduk', 'Nergal-ushezib', 'Bel-iddin', 'Shamash-eriba', 'Nabu-ushallim', 'Zababa-iddin', 'Rimut', 'Bel-ahhe-iqisha'],
  f: ['Nupta', 'Ina-Esagil-banat', 'Belessunu', 'Amat-Ningal', 'Gagaya', 'Qudashu', 'Kabtaya', 'Bissaya'],
  families: ['Egibi', 'Nur-Sin', 'Sin-ilu', 'Ea-ilutu-bani', 'Babutu', 'Shangu-Ninurta'],
}
const babylonNamer: Namer = (rng, sex, _status, family) => {
  const g = pick(rng, BABYLON[sex])
  const fam = family ?? pick(rng, BABYLON.families)
  return { given: g, full: sex === 'm' ? `${g}, of the ${fam} family` : `${g}, of the ${fam} family`, family: fam }
}

const ITALIAN = {
  medieval: { m: ['Giovanni', 'Pietro', 'Paolo', 'Nicola', 'Angelo', 'Lorenzo', 'Stefano', 'Matteo', 'Giacomo', 'Leone', 'Cencio', 'Oddone', 'Bobone', 'Romano', 'Benedetto', 'Gregorio'],
    f: ['Maria', 'Giovanna', 'Teodora', 'Altruda', 'Costanza', 'Agnese', 'Francesca', 'Stefania', 'Bona', 'Imilia', 'Rogata'] },
  early: { m: ['Giovanni Battista', 'Francesco', 'Domenico', 'Carlo', 'Giuseppe', 'Antonio', 'Bartolomeo', 'Filippo', 'Pietro', 'Girolamo', 'Agostino', 'Tommaso'],
    f: ['Anna', 'Caterina', 'Margherita', 'Lucrezia', 'Vittoria', 'Olimpia', 'Isabella', 'Maddalena', 'Camilla', 'Giulia', 'Faustina'] },
  c19: { m: ['Giuseppe', 'Giovanni', 'Antonio', 'Luigi', 'Francesco', 'Pietro', 'Vincenzo', 'Angelo', 'Domenico', 'Filippo', 'Enrico', 'Augusto'],
    f: ['Maria', 'Anna', 'Teresa', 'Rosa', 'Angela', 'Giuseppina', 'Luisa', 'Elena', 'Clotilde', 'Adele', 'Ines'] },
  modern: { m: ['Marco', 'Alessandro', 'Andrea', 'Luca', 'Matteo', 'Lorenzo', 'Francesco', 'Giuseppe', 'Davide', 'Simone', 'Federico', 'Ahmed', 'Ion'],
    f: ['Giulia', 'Chiara', 'Francesca', 'Sofia', 'Martina', 'Sara', 'Alessia', 'Valentina', 'Elena', 'Aurora', 'Fatima', 'Ana'] },
  surnames: ['Rossi', 'Bianchi', 'Conti', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Romano', 'Ferrari', 'Fontana', 'Moretti', 'Colombo', 'Rizzo', 'Lombardi', 'Mancini', 'Santoro', 'De Angelis', 'Testa', 'Morelli'],
  barons: ['Frangipane', 'Pierleoni', 'Colonna', 'Orsini', 'Savelli', 'Conti', 'Annibaldi', 'Caetani', 'Crescenzi', 'Capocci'],
}
function italianNamer(period: 'medieval' | 'early' | 'c19' | 'modern'): Namer {
  return (rng, sex, status, family) => {
    const g = pick(rng, ITALIAN[period][sex])
    if (period === 'medieval') {
      if (status === 'elite') { const f = family ?? pick(rng, ITALIAN.barons); return { given: g, full: `${g} ${f}`, family: f } }
      const father = family ?? pick(rng, ITALIAN.medieval.m)
      return { given: g, full: `${g} di ${father}`, family: father }
    }
    const f = family ?? (status === 'elite' && period === 'early' ? pick(rng, ['Borghese', 'Barberini', 'Pamphilj', 'Chigi', 'Farnese', 'Altieri', 'Odescalchi', 'Colonna', 'Orsini']) : pick(rng, ITALIAN.surnames))
    return { given: g, full: `${g} ${f}`, family: f }
  }
}

const ENGLISH = {
  medieval: { m: ['John', 'William', 'Thomas', 'Richard', 'Robert', 'Walter', 'Henry', 'Hugh', 'Geoffrey', 'Simon', 'Adam', 'Roger'], f: ['Alice', 'Agnes', 'Joan', 'Matilda', 'Isabel', 'Margery', 'Emma', 'Juliana', 'Cecily'] },
  early: { m: ['John', 'Thomas', 'William', 'Richard', 'Samuel', 'Edward', 'Nathaniel', 'Henry', 'James'], f: ['Elizabeth', 'Mary', 'Anne', 'Sarah', 'Hannah', 'Susanna', 'Martha', 'Frances'] },
  c19: { m: ['William', 'John', 'George', 'Charles', 'James', 'Thomas', 'Henry', 'Alfred', 'Frederick', 'Patrick'], f: ['Mary', 'Elizabeth', 'Sarah', 'Ann', 'Emma', 'Eliza', 'Ellen', 'Harriet', 'Bridget'] },
  modern: { m: ['Oliver', 'Jack', 'Harry', 'Mohammed', 'Daniel', 'Kwame', 'Arjun', 'Tomasz', 'Leo', 'Joshua'], f: ['Amelia', 'Olivia', 'Isla', 'Aisha', 'Priya', 'Grace', 'Chloe', 'Zainab', 'Maya', 'Ruth'] },
  surnames: ['Baker', 'Smith', 'Taylor', 'Cooper', 'Fletcher', 'Mercer', 'Chandler', 'Turner', 'Wright', 'Carter', 'Walker', 'Clarke', 'Hughes', 'Patel', 'Khan', 'Okafor', 'Kowalski'],
}
const FRENCH = {
  medieval: { m: ['Jehan', 'Guillaume', 'Pierre', 'Jacques', 'Nicolas', 'Robert', 'Thomas', 'Étienne'], f: ['Jehanne', 'Marie', 'Agnès', 'Perrette', 'Isabeau', 'Alips', 'Marguerite'] },
  early: { m: ['Louis', 'François', 'Jean-Baptiste', 'Antoine', 'Pierre', 'Nicolas', 'Michel'], f: ['Marie-Anne', 'Geneviève', 'Catherine', 'Madeleine', 'Françoise', 'Louise'] },
  c19: { m: ['Jean', 'Louis', 'Pierre', 'Joseph', 'Auguste', 'Émile', 'Henri'], f: ['Marie', 'Jeanne', 'Louise', 'Eugénie', 'Joséphine', 'Berthe'] },
  modern: { m: ['Lucas', 'Hugo', 'Gabriel', 'Mohamed', 'Louis', 'Adam', 'Moussa'], f: ['Léa', 'Chloé', 'Emma', 'Inès', 'Manon', 'Fatou', 'Camille'] },
  surnames: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garcia', 'Diallo'],
}
function westernNamer(table: typeof ENGLISH | typeof FRENCH, period: 'medieval' | 'early' | 'c19' | 'modern'): Namer {
  return (rng, sex, _status, family) => {
    const g = pick(rng, table[period][sex])
    const f = family ?? pick(rng, table.surnames)
    return { given: g, full: `${g} ${f}`, family: f }
  }
}

const CHINESE = {
  surnames: ['Li', 'Wang', 'Zhang', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang', 'Zhou', 'Wu', 'Xu', 'Sun', 'Ma', 'Zheng'],
  sogdian: ['An', 'Kang', 'Shi', 'Cao', 'Mi', 'He'],
  m: ['Jingzhong', 'Shiyi', 'Zhen', 'Yuan', 'Wenzhi', 'Guangyi', 'Shoucheng', 'Dezhao', 'Ren', 'Junxian'],
  f: ['Shi'],
}
const chineseNamer: Namer = (rng, sex, status, family) => {
  const s = family ?? (status === 'foreign' ? pick(rng, CHINESE.sogdian) : pick(rng, CHINESE.surnames))
  if (sex === 'f') return { given: `${s} shi`, full: `${s} shi (Lady of the ${s} family)`, family: s }
  const g = pick(rng, CHINESE.m)
  return { given: g, full: status === 'foreign' ? `${s} ${g}, a Sogdian merchant` : `${s} ${g}`, family: s }
}

const NAHUA = {
  signs: ['Cipactli', 'Ehecatl', 'Calli', 'Cuetzpalin', 'Coatl', 'Miquiztli', 'Mazatl', 'Tochtli', 'Atl', 'Itzcuintli', 'Ozomatli', 'Malinalli', 'Acatl', 'Ocelotl', 'Cuauhtli', 'Cozcacuauhtli', 'Ollin', 'Tecpatl', 'Quiahuitl', 'Xochitl'],
  numbers: ['Ce', 'Ome', 'Yei', 'Nahui', 'Macuilli', 'Chicuace', 'Chicome', 'Chicuei', 'Chiconahui', 'Mahtlactli'],
  f: ['Xochitl', 'Citlalli', 'Papalotl', 'Quiauhxochitl', 'Tlacoxochitl'],
}
const nahuaNamer: Namer = (rng, sex) => {
  // many Nahua were named for the day sign of their birth in the 260-day count
  const g = sex === 'f' && rng.chance(0.5) ? pick(rng, NAHUA.f) : `${pick(rng, NAHUA.numbers)} ${pick(rng, NAHUA.signs)}`
  return { given: g, full: g, family: g }
}

const SPANISH = {
  m: ['Juan', 'Pedro', 'Francisco', 'Diego', 'Alonso', 'Antonio', 'Hernando', 'Gaspar', 'Martín'],
  f: ['María', 'Isabel', 'Juana', 'Catalina', 'Ana', 'Francisca', 'Luisa'],
  surnames: ['García', 'López', 'Martínez', 'Hernández', 'González', 'Pérez', 'Sánchez', 'de la Cruz', 'de los Ángeles'],
}
const spanishNamer: Namer = (rng, sex, _s, family) => {
  const g = pick(rng, SPANISH[sex])
  const f = family ?? pick(rng, SPANISH.surnames)
  return { given: g, full: `${g} ${f}`, family: f }
}

/** Lenape names were personal and sacred; residents are described by their clan rather than given invented names */
const lenapeNamer: Namer = (rng, sex) => {
  const clan = pick(rng, ['Turtle (Pùkuwànku)', 'Turkey (Pële)', 'Wolf (Tùkwsìt)'])
  const g = sex === 'f' ? 'a Lenape woman' : 'a Lenape man'
  return { given: g, full: `${g} of the ${clan} clan`, family: clan }
}

export function namerFor(culture: Culture, region: Region, year: number): Namer {
  const period = year < 1400 ? 'medieval' : year < 1800 ? 'early' : year < 1945 ? 'c19' : 'modern'
  switch (culture) {
    // in the Greek East, Roman cities kept Greek names
    case 'roman': return region === 'greece' || region === 'egypt' || region === 'anatolia' ? greekNamer : romanNamer
    case 'greek': return greekNamer
    case 'egyptian': return egyptNamer
    case 'mesopotamian': case 'persian': return babylonNamer
    case 'levantine': return levantNamer
    case 'byzantine': return byzNamer
    case 'islamic': return arabicNamer
    case 'ottoman': return ottomanNamer
    case 'east_asian': return chineseNamer
    case 'mesoamerican': return nahuaNamer
    case 'native_american': return lenapeNamer
    case 'prehistoric': return region === 'italy' ? romanNamer : greekNamer
    default: break
  }
  if (region === 'italy') return italianNamer(period)
  if (region === 'england' || region === 'northamerica') return westernNamer(ENGLISH, period)
  if (region === 'france') return westernNamer(FRENCH, period)
  if (region === 'mexico' || region === 'iberia' || region === 'andes') return spanishNamer
  if (region === 'egypt' || region === 'levant' || region === 'mesopotamia') return arabicNamer
  if (region === 'anatolia') return ottomanNamer
  if (region === 'china') return chineseNamer
  if (region === 'greece') return greekNamer
  return westernNamer(ENGLISH, period)
}

// --- trades and shops -------------------------------------------------------------------------------------

/** a commodity moving through the city, with the color it is drawn in on the goods map */
export interface Good { id: string; label: string; color: string }

export const GOODS: Record<string, Good> = {
  grain: { id: 'grain', label: mark('grain'), color: '#e2b84a' },
  flour: { id: 'flour', label: mark('flour'), color: '#efe3c2' },
  bread: { id: 'bread', label: mark('bread'), color: '#c98a3a' },
  wine: { id: 'wine', label: mark('wine'), color: '#8e2f5a' },
  oil: { id: 'oil', label: mark('olive oil'), color: '#9aa63a' },
  water: { id: 'water', label: mark('water'), color: '#4aa3d9' },
  fish: { id: 'fish', label: mark('fish'), color: '#5fb3a8' },
  meat: { id: 'meat', label: mark('meat and livestock'), color: '#b8433a' },
  produce: { id: 'produce', label: mark('vegetables and fruit'), color: '#6fb04a' },
  cloth: { id: 'cloth', label: mark('wool and cloth'), color: '#d06a8a' },
  pottery: { id: 'pottery', label: mark('pottery'), color: '#c8743f' },
  metal: { id: 'metal', label: mark('iron and bronze'), color: '#7f8a96' },
  timber: { id: 'timber', label: mark('timber'), color: '#8a6a3e' },
  stone: { id: 'stone', label: mark('building stone and brick'), color: '#b9b1a3' },
  fuel: { id: 'fuel', label: mark('firewood and charcoal'), color: '#5a4a3a' },
  books: { id: 'books', label: mark('books'), color: '#d9c58a' },
  luxuries: { id: 'luxuries', label: mark('spices, silk and perfume'), color: '#d98ae0' },
  coffee: { id: 'coffee', label: mark('coffee'), color: '#6b4a32' },
  goods: { id: 'goods', label: mark('packaged goods'), color: '#9a9ab8' },
  people: { id: 'people', label: mark('commuters and visitors'), color: '#f2efe6' },
}

export interface Trade {
  id: string
  /** what the place is called, in the language of the time where that helps */
  label: string
  /** what it sells or makes */
  sells: string[]
  /** what it needs brought in */
  needs: string[]
  /** how common it is among shops */
  weight: number
  /** the worker's occupation */
  worker: string
  /** a street or district that suits it */
  near?: 'market' | 'port' | 'major' | 'any'
}

const ROMAN_TRADES: Trade[] = [
  { id: 'pistrinum', label: mark('bakery and mill (pistrinum)'), sells: ['bread', 'flour'], needs: ['grain', 'fuel'], weight: 6, worker: mark('baker') },
  { id: 'thermopolium', label: mark('hot-food bar (thermopolium)'), sells: ['bread', 'wine'], needs: ['wine', 'produce', 'oil'], weight: 7, worker: mark('cook'), near: 'major' },
  { id: 'caupona', label: mark('tavern (caupona)'), sells: ['wine'], needs: ['wine'], weight: 5, worker: mark('innkeeper') },
  { id: 'fullonica', label: mark('fullery (fullonica)'), sells: ['cloth'], needs: ['cloth', 'water'], weight: 3, worker: mark('fuller') },
  { id: 'tinctor', label: mark('purple & wool dyeworks (officina tinctoria)'), sells: ['cloth', 'luxuries'], needs: ['cloth', 'water'], weight: 1.8, worker: mark('dyer') },
  { id: 'lintearius', label: mark('linen, silk & cloak draper (taberna vestiaria)'), sells: ['cloth', 'luxuries'], needs: ['cloth'], weight: 2.2, worker: mark('draper & tailor'), near: 'major' },
  { id: 'vinarius', label: mark('wine shop (taberna vinaria)'), sells: ['wine'], needs: ['wine'], weight: 4, worker: mark('wine seller') },
  { id: 'olearius', label: mark('oil shop (taberna olearia)'), sells: ['oil'], needs: ['oil'], weight: 3, worker: mark('oil seller') },
  { id: 'lanius', label: mark("butcher's shop (laniena)"), sells: ['meat'], needs: ['meat'], weight: 3, worker: mark('butcher'), near: 'market' },
  { id: 'piscarius', label: mark('fish stall (taberna piscaria)'), sells: ['fish'], needs: ['fish'], weight: 2, worker: mark('fishmonger'), near: 'market' },
  { id: 'salinator', label: mark('salt & garum fish-sauce depot (salinae & cetaria)'), sells: ['fish', 'oil'], needs: ['fish', 'pottery'], weight: 1.6, worker: mark('salt & garum merchant'), near: 'port' },
  { id: 'holitor', label: mark("greengrocer's stall (taberna holitoria)"), sells: ['produce'], needs: ['produce'], weight: 4, worker: mark('greengrocer'), near: 'market' },
  { id: 'coronarius', label: mark('garland, flower & incense shop (taberna coronaria)'), sells: ['produce', 'luxuries'], needs: ['produce', 'luxuries'], weight: 1.6, worker: mark('garland & incense seller'), near: 'major' },
  { id: 'sutor', label: mark("shoemaker's shop (sutrina)"), sells: ['cloth'], needs: ['cloth'], weight: 3, worker: mark('shoemaker') },
  { id: 'coriarius', label: mark("tannery & leatherworker's workshop (coriaria)"), sells: ['cloth'], needs: ['meat', 'water'], weight: 2, worker: mark('tanner & leatherworker'), near: 'port' },
  { id: 'faber', label: mark('iron smithy (fabrica ferraria)'), sells: ['metal'], needs: ['metal', 'fuel'], weight: 2, worker: mark('blacksmith') },
  { id: 'aerarius', label: mark('bronzesmith & coppersmith (officina aeraria)'), sells: ['metal', 'luxuries'], needs: ['metal', 'fuel'], weight: 1.6, worker: mark('bronzesmith'), near: 'major' },
  { id: 'aurifex', label: mark('goldsmith, pearl-dealer & jeweler (officina aurificis)'), sells: ['luxuries', 'metal'], needs: ['metal', 'luxuries'], weight: 1.2, worker: mark('goldsmith & jeweler'), near: 'major' },
  { id: 'plumbarius', label: mark('lead-pipe foundry & master mason (officina plumbaria)'), sells: ['metal', 'stone'], needs: ['metal', 'stone', 'fuel'], weight: 1.3, worker: mark('hydraulic plumber & mason'), near: 'port' },
  { id: 'figulus', label: mark("potter's and lamp-maker's workshop (figlina)"), sells: ['pottery'], needs: ['fuel'], weight: 2, worker: mark('potter & lamp-maker') },
  { id: 'marmorarius', label: mark("marble sculptor & stonecutter's yard (officina marmoraria)"), sells: ['stone'], needs: ['stone', 'metal'], weight: 1.5, worker: mark('stonecutter & sculptor'), near: 'port' },
  { id: 'pictor', label: mark('fresco painter & mosaicist atelier (officina pictoris)'), sells: ['luxuries', 'stone'], needs: ['stone', 'oil'], weight: 1.2, worker: mark('fresco painter & mosaicist'), near: 'major' },
  { id: 'vitrarius', label: mark("glassmaker's furnace (officina vitraria)"), sells: ['luxuries', 'pottery'], needs: ['fuel', 'stone'], weight: 1.1, worker: mark('glassmaker') },
  { id: 'medicus', label: mark('physician, herbalist & apothecary (taberna medica)'), sells: ['luxuries', 'produce'], needs: ['produce', 'oil'], weight: 1.6, worker: mark('physician & herbalist'), near: 'major' },
  { id: 'lanarius', label: mark('wool and textile shop (taberna lanaria)'), sells: ['cloth'], needs: ['cloth'], weight: 2.5, worker: mark('wool weaver') },
  { id: 'unguentarius', label: mark("perfumer's & spice shop (taberna unguentaria)"), sells: ['luxuries'], needs: ['luxuries', 'oil'], weight: 1.4, worker: mark('perfumer & spice merchant'), near: 'major' },
  { id: 'tonsor', label: mark("barber's shop (tonstrina)"), sells: [], needs: [], weight: 2, worker: mark('barber') },
  { id: 'librarius', label: mark('bookshop & scriptorium (taberna libraria)'), sells: ['books'], needs: ['books'], weight: 1.2, worker: mark('bookseller'), near: 'major' },
  { id: 'scriba', label: mark("legal scribe & notary's office (taberna scribae)"), sells: ['books'], needs: ['books'], weight: 1.2, worker: mark('legal scribe & notary'), near: 'major' },
  { id: 'argentarius', label: mark("banker's and money-changer's table (mensa argentaria)"), sells: [], needs: [], weight: 1.3, worker: mark('banker'), near: 'major' },
  { id: 'horrearius', label: mark('grain measurer & warehouse factor (horreum & mensores)'), sells: ['grain', 'flour'], needs: ['grain'], weight: 1.6, worker: mark('grain measurer & factor'), near: 'port' },
  { id: 'lignarius', label: mark('timber yard & joinery (officina lignaria)'), sells: ['timber'], needs: ['timber'], weight: 1.3, worker: mark('carpenter & timber merchant'), near: 'port' },
  { id: 'carpentarius', label: mark('wheelwright, wagon & harness workshop (carpentaria)'), sells: ['timber', 'cloth'], needs: ['timber', 'metal'], weight: 1.4, worker: mark('wheelwright & harness-maker') },
  { id: 'navicularius', label: mark('river boatbuilder & rope-maker (navalia & restio)'), sells: ['timber', 'cloth'], needs: ['timber', 'cloth'], weight: 1.3, worker: mark('boatbuilder & rope-maker'), near: 'port' },
]
const MEDIEVAL_TRADES: Trade[] = [
  { id: 'fornaio', label: mark('bakery (forno)'), sells: ['bread'], needs: ['grain', 'flour', 'fuel'], weight: 6, worker: mark('baker') },
  { id: 'osteria', label: mark('tavern (osteria)'), sells: ['wine'], needs: ['wine'], weight: 5, worker: mark('innkeeper') },
  { id: 'macellaio', label: mark("butcher's shop (macelleria)"), sells: ['meat'], needs: ['meat'], weight: 3, worker: mark('butcher'), near: 'market' },
  { id: 'pescivendolo', label: mark('fish stall (pescheria)'), sells: ['fish'], needs: ['fish'], weight: 2, worker: mark('fishmonger'), near: 'market' },
  { id: 'salumaio', label: mark('salt & cured-provisions shop (pizzicherìa)'), sells: ['fish', 'meat'], needs: ['meat', 'oil'], weight: 1.6, worker: mark('salt & provision merchant'), near: 'market' },
  { id: 'ortolano', label: mark("greengrocer's stall"), sells: ['produce'], needs: ['produce'], weight: 4, worker: mark('greengrocer'), near: 'market' },
  { id: 'calzolaio', label: mark("shoemaker's shop"), sells: ['cloth'], needs: ['cloth'], weight: 3, worker: mark('shoemaker') },
  { id: 'fabbro', label: mark('smithy (bottega del fabbro)'), sells: ['metal'], needs: ['metal', 'fuel'], weight: 2, worker: mark('smith') },
  { id: 'bronzista', label: mark('bell & bronze foundry (fonderia)'), sells: ['metal', 'luxuries'], needs: ['metal', 'fuel'], weight: 1.2, worker: mark('bronze-founder') },
  { id: 'orefice', label: mark("goldsmith's shop (bottega dell'orefice)"), sells: ['luxuries', 'metal'], needs: ['metal'], weight: 1.2, worker: mark('goldsmith'), near: 'major' },
  { id: 'tessitore', label: mark("weaver's workshop"), sells: ['cloth'], needs: ['cloth'], weight: 2.5, worker: mark('weaver') },
  { id: 'tintore', label: mark('wool & silk dyeworks (tintoria)'), sells: ['cloth', 'luxuries'], needs: ['cloth', 'water'], weight: 1.6, worker: mark('dyer') },
  { id: 'drappiere', label: mark('cloth & silk draper (drapperia)'), sells: ['cloth', 'luxuries'], needs: ['cloth'], weight: 2, worker: mark('cloth draper'), near: 'major' },
  { id: 'speziale', label: mark('apothecary & spice shop (spezieria)'), sells: ['luxuries', 'produce'], needs: ['luxuries'], weight: 1.6, worker: mark('apothecary'), near: 'major' },
  { id: 'cambiavalute', label: mark("money-changer's bench (banco)"), sells: [], needs: [], weight: 1.4, worker: mark('money-changer'), near: 'major' },
  { id: 'notaio', label: mark("notary & parchment scribe's office (notariato)"), sells: ['books'], needs: ['books'], weight: 1.4, worker: mark('notary & scribe'), near: 'major' },
  { id: 'conciatore', label: mark('tannery (conceria)'), sells: ['cloth'], needs: ['meat', 'water'], weight: 1.6, worker: mark('tanner'), near: 'port' },
  { id: 'vasaio', label: mark("potter's workshop (bottega del vasaio)"), sells: ['pottery'], needs: ['fuel'], weight: 1.4, worker: mark('potter') },
  { id: 'vetraio', label: mark('glassworks (vetreria)'), sells: ['luxuries', 'pottery'], needs: ['fuel', 'stone'], weight: 1, worker: mark('glassmaker') },
  { id: 'scalpellino', label: mark('marble cutter & lime-kiln (calcarario)'), sells: ['stone'], needs: ['stone', 'fuel'], weight: 1.6, worker: mark('stonecutter & lime-burner') },
  { id: 'pittore', label: mark('fresco & icon painter workshop (bottega del pittore)'), sells: ['luxuries'], needs: ['oil', 'stone'], weight: 1.1, worker: mark('painter'), near: 'major' },
  { id: 'carpentiere', label: mark('wheelwright & carpenter (falegnameria)'), sells: ['timber'], needs: ['timber', 'metal'], weight: 1.5, worker: mark('carpenter & wheelwright') },
  { id: 'barcaiolo', label: mark('Tiber boatman & rope-maker (barcaiolo)'), sells: ['timber', 'cloth'], needs: ['timber'], weight: 1.4, worker: mark('boatman & rope-maker'), near: 'port' },
]
const EARLY_MODERN_TRADES: Trade[] = [
  ...MEDIEVAL_TRADES,
  { id: 'libraio', label: mark('bookshop and printing press'), sells: ['books'], needs: ['books'], weight: 1, worker: mark('printer'), near: 'major' },
  { id: 'caffe', label: mark('coffee house'), sells: ['coffee'], needs: ['coffee', 'water'], weight: 2, worker: mark('coffee-house keeper'), near: 'major' },
]
const C19_TRADES: Trade[] = [
  { id: 'panificio', label: mark('bakery'), sells: ['bread'], needs: ['flour', 'fuel'], weight: 5, worker: mark('baker') },
  { id: 'osteria', label: mark('osteria'), sells: ['wine'], needs: ['wine'], weight: 5, worker: mark('innkeeper') },
  { id: 'caffe', label: mark('café'), sells: ['coffee'], needs: ['coffee'], weight: 4, worker: mark('waiter'), near: 'major' },
  { id: 'drogheria', label: mark('grocery (drogheria)'), sells: ['goods'], needs: ['goods'], weight: 4, worker: mark('grocer') },
  { id: 'macelleria', label: mark("butcher's shop"), sells: ['meat'], needs: ['meat'], weight: 3, worker: mark('butcher') },
  { id: 'sartoria', label: mark("tailor's shop"), sells: ['cloth'], needs: ['cloth'], weight: 3, worker: mark('tailor') },
  { id: 'farmacia', label: mark('pharmacy'), sells: ['goods'], needs: ['goods'], weight: 1, worker: mark('pharmacist'), near: 'major' },
  { id: 'tabaccheria', label: mark("tobacconist's"), sells: ['goods'], needs: ['goods'], weight: 2, worker: mark('tobacconist') },
  { id: 'officina', label: mark('workshop'), sells: ['metal'], needs: ['metal', 'fuel'], weight: 2, worker: mark('mechanic') },
]
const MODERN_TRADES: Trade[] = [
  { id: 'bar', label: mark('café-bar'), sells: ['coffee'], needs: ['coffee', 'goods'], weight: 7, worker: mark('barista'), near: 'major' },
  { id: 'trattoria', label: mark('restaurant'), sells: ['bread', 'wine'], needs: ['produce', 'meat', 'wine'], weight: 5, worker: mark('cook') },
  { id: 'alimentari', label: mark('grocery shop'), sells: ['goods', 'produce'], needs: ['goods', 'produce'], weight: 4, worker: mark('shopkeeper') },
  { id: 'farmacia', label: mark('pharmacy'), sells: ['goods'], needs: ['goods'], weight: 2, worker: mark('pharmacist') },
  { id: 'boutique', label: mark('clothes shop'), sells: ['cloth'], needs: ['cloth'], weight: 3, worker: mark('sales assistant'), near: 'major' },
  { id: 'edicola', label: mark('newsstand'), sells: ['books'], needs: ['books'], weight: 1, worker: mark('newsagent') },
  { id: 'ufficio', label: mark('office'), sells: [], needs: ['goods'], weight: 4, worker: mark('office worker') },
  { id: 'gelateria', label: mark('gelato shop'), sells: ['goods'], needs: ['goods'], weight: 2, worker: mark('gelato maker'), near: 'major' },
]
const GREEK_TRADES: Trade[] = ROMAN_TRADES.map(t => ({ ...t, label: t.label.replace(/ \(.*\)/, '') }))
// the Greek trades' labels (the Roman ones without the Latin), for the translations
mark('bakery and mill'); mark('hot-food bar'); mark('tavern'); mark('fullery'); mark("butcher's shop"); mark("shoemaker's shop"); mark("barber's shop")
const NEAR_EAST_TRADES: Trade[] = [
  { id: 'baker', label: mark('bakery'), sells: ['bread'], needs: ['grain', 'fuel'], weight: 5, worker: mark('baker') },
  { id: 'brewer', label: mark('beer-house'), sells: ['wine'], needs: ['grain'], weight: 3, worker: mark('brewer') },
  { id: 'weaver', label: mark('weaving workshop'), sells: ['cloth'], needs: ['cloth'], weight: 4, worker: mark('weaver') },
  { id: 'potter', label: mark("potter's workshop"), sells: ['pottery'], needs: ['fuel'], weight: 3, worker: mark('potter') },
  { id: 'smith', label: mark('smithy'), sells: ['metal'], needs: ['metal', 'fuel'], weight: 2, worker: mark('smith') },
  { id: 'merchant', label: mark('merchant house'), sells: ['luxuries', 'oil'], needs: ['luxuries'], weight: 2, worker: mark('merchant'), near: 'port' },
  { id: 'scribe', label: mark("scribe's office"), sells: [], needs: [], weight: 1, worker: mark('scribe'), near: 'major' },
]
const ISLAMIC_TRADES: Trade[] = [
  { id: 'khabbaz', label: mark('bakery'), sells: ['bread'], needs: ['flour', 'fuel'], weight: 5, worker: mark('baker') },
  { id: 'bazzaz', label: mark("cloth merchant's shop"), sells: ['cloth'], needs: ['cloth'], weight: 4, worker: mark('cloth merchant'), near: 'market' },
  { id: 'attar', label: mark("perfumer's and druggist's shop"), sells: ['luxuries'], needs: ['luxuries'], weight: 2, worker: mark('perfumer'), near: 'market' },
  { id: 'warraq', label: mark("copyist's and bookseller's shop"), sells: ['books'], needs: ['books'], weight: 1, worker: mark('copyist'), near: 'major' },
  { id: 'haddad', label: mark('smithy'), sells: ['metal'], needs: ['metal', 'fuel'], weight: 2, worker: mark('smith') },
  { id: 'qahwa', label: mark('coffee house'), sells: ['coffee'], needs: ['coffee', 'water'], weight: 2, worker: mark('coffee-house keeper') },
  { id: 'sabbagh', label: mark('dye works'), sells: ['cloth'], needs: ['cloth', 'water'], weight: 2, worker: mark('dyer') },
  { id: 'jazzar', label: mark("butcher's shop"), sells: ['meat'], needs: ['meat'], weight: 3, worker: mark('butcher'), near: 'market' },
  { id: 'baqqal', label: mark("grocer's shop"), sells: ['produce', 'oil'], needs: ['produce', 'oil'], weight: 4, worker: mark('grocer') },
]
const CHINESE_TRADES: Trade[] = [
  { id: 'shop', label: mark('grain shop'), sells: ['grain'], needs: ['grain'], weight: 4, worker: mark('grain dealer'), near: 'market' },
  { id: 'silk', label: mark('silk shop'), sells: ['cloth', 'luxuries'], needs: ['cloth'], weight: 3, worker: mark('silk merchant'), near: 'market' },
  { id: 'wine', label: mark('wine shop'), sells: ['wine'], needs: ['grain'], weight: 3, worker: mark('wine seller') },
  { id: 'medicine', label: mark('medicine shop'), sells: ['luxuries'], needs: ['produce'], weight: 2, worker: mark('herbalist'), near: 'market' },
  { id: 'iron', label: mark("ironmonger's shop"), sells: ['metal'], needs: ['metal'], weight: 2, worker: mark('smith'), near: 'market' },
  { id: 'cake', label: mark('cake and noodle shop'), sells: ['bread'], needs: ['flour'], weight: 4, worker: mark('cook') },
]
const MESO_TRADES: Trade[] = [
  { id: 'maize', label: mark('maize and tortilla stall'), sells: ['bread'], needs: ['grain'], weight: 5, worker: mark('tortilla maker'), near: 'market' },
  { id: 'featherwork', label: mark("featherworker's house"), sells: ['luxuries'], needs: ['luxuries'], weight: 1, worker: mark('featherworker (amanteca)') },
  { id: 'obsidian', label: mark('obsidian workshop'), sells: ['metal'], needs: ['stone'], weight: 2, worker: mark('obsidian knapper') },
  { id: 'weaving', label: mark('weaving house'), sells: ['cloth'], needs: ['cloth'], weight: 4, worker: mark('weaver') },
  { id: 'pottery', label: mark("potter's workshop"), sells: ['pottery'], needs: ['fuel'], weight: 2, worker: mark('potter') },
  { id: 'fish', label: mark('fish and duck stall'), sells: ['fish', 'meat'], needs: ['fish'], weight: 3, worker: mark('fisher'), near: 'port' },
]

export function tradesFor(culture: Culture, year: number): Trade[] {
  switch (culture) {
    case 'roman': case 'byzantine': return ROMAN_TRADES
    case 'greek': return GREEK_TRADES
    case 'egyptian': case 'mesopotamian': case 'levantine': case 'persian': case 'indian': case 'prehistoric': return NEAR_EAST_TRADES
    case 'islamic': case 'ottoman': return ISLAMIC_TRADES
    case 'east_asian': return CHINESE_TRADES
    case 'mesoamerican': case 'andean': case 'native_american': return MESO_TRADES
    case 'medieval': return MEDIEVAL_TRADES
    case 'renaissance': case 'early_modern': return year >= 1650 ? EARLY_MODERN_TRADES : MEDIEVAL_TRADES.concat(EARLY_MODERN_TRADES.slice(-3, -1))
    case 'industrial': return C19_TRADES
    case 'modern': case 'future': return MODERN_TRADES
  }
}

const ALL_TRADES = new Map<string, Trade>()
for (const list of [ROMAN_TRADES, MEDIEVAL_TRADES, EARLY_MODERN_TRADES, C19_TRADES, MODERN_TRADES, NEAR_EAST_TRADES, ISLAMIC_TRADES, CHINESE_TRADES, MESO_TRADES]) {
  for (const t of list) if (!ALL_TRADES.has(t.id)) ALL_TRADES.set(t.id, t)
}

/**
 * The trade a shop has in a year: the one it was given if that trade still exists then, else what such a
 * shop became (the bakery stays a bakery: a pistrinum becomes a forno, then a panificio), else another
 * trade of the time, the same one for the same shop
 */
export function tradeIn(id: string, culture: Culture, year: number, seed: number): Trade | undefined {
  if (!id) return undefined
  const trades = tradesFor(culture, year)
  const own = trades.find(t => t.id === id)
  if (own) return own
  const was = ALL_TRADES.get(id)
  const rng = makeRng(seed)
  const same = was ? trades.filter(t => t.sells.some(g => was.sells.includes(g))) : []
  if (same.length) return same[Math.floor(rng() * same.length)]
  return pickTrade(rng, trades, was?.near ?? 'any')
}

/** a street's own trade, where the record says one gathered there */
export function streetTrade(name: string | undefined, trades: Trade[]): Trade | null {
  if (!name) return null
  const n = name.toLowerCase()
  const want = /argilet/.test(n) ? 'librarius'
    : /sandalari/.test(n) ? 'sutor'
    : /coriari|conciator/.test(n) ? 'coriarius'
    : /piscari|pescheri/.test(n) ? 'piscarius'
    : /unguent/.test(n) ? 'unguentarius'
    : /turari|coronari/.test(n) ? 'coronarius'
    : /margarit|aurific|orefic/.test(n) ? 'aurifex'
    : /argentari|banchi/.test(n) ? 'argentarius'
    : /sacra/.test(n) ? 'aurifex'
    : /tusc/.test(n) ? 'lintearius'
    : /lorari|carpent/.test(n) ? 'carpentarius'
    : /iugari|jugari/.test(n) ? 'coriarius'
    : /suburan/.test(n) ? 'pistrinum'
    : /patrici/.test(n) ? 'tinctor'
    : /longus/.test(n) ? 'lanarius'
    : /scauri/.test(n) ? 'medicus'
    : /vitrari/.test(n) ? 'vitrarius'
    : /materiari/.test(n) ? 'lignarius'
    : /falcari/.test(n) ? 'faber'
    : /aerari|balb/.test(n) ? 'aerarius'
    : /figlin/.test(n) ? 'figulus'
    : /biberatic/.test(n) ? 'unguentarius'
    : /salin|salari/.test(n) ? 'salinator'
    : /navali|ripa/.test(n) ? 'navicularius'
    : /minuci|horre|ostiens/.test(n) ? 'horrearius'
    : /tiburtin|praenest|labican|appia|flamini/.test(n) ? 'carpentarius'
    : /tabulari|comiti|curia/.test(n) ? 'scriba'
    : /marmor|calcar/.test(n) ? 'marmorarius'
    : /giubbonari/.test(n) ? 'sartoria'
    : /cappellari/.test(n) ? 'tessitore'
    : /condotti/.test(n) ? 'boutique'
    : null
  return want ? trades.find(t => t.id === want) ?? null : null
}

export function pickTrade(rng: Rng, trades: Trade[], near: 'market' | 'port' | 'major' | 'any'): Trade {
  const w = trades.map(t => t.weight * (t.near === near ? 3 : t.near && t.near !== 'any' ? 0.5 : 1))
  const total = w.reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (let i = 0; i < trades.length; i++) if ((r -= w[i]) <= 0) return trades[i]
  return trades[0]
}

// --- people ---------------------------------------------------------------------------------------------

export interface Person {
  name: string
  given: string
  sex: 'm' | 'f'
  age: number
  status: Status
  occupation: string
  /** a line about their household */
  family: string
  /** where they live and work, in words */
  home: string
  work?: string
  /** family, home and work in the visitor's language, for the screen (the English ones above go to civs, the same
   *  for every visitor) */
  familyShown?: string
  homeShown?: string
  workShown?: string
  /** Multi-generational Roman citizen record (lifespan, genealogy, religion, milestones, archetype) */
  citizen?: CitizenRecord
}

/** a phrase in English (for a resident's persona, which goes to civs the same for every visitor) and in the
 *  visitor's language (for the screen). english is a template marked for the translators with mark(); {name} is
 *  filled from en for the English and from shown (translated parts) for the screen. */
export function phrase(english: string, en: Record<string, string | number> = {}, shown: Record<string, string | number> = en): { en: string; shown: string } {
  return { en: english.replace(/\{(\w+)\}/g, (whole, k) => (k in en ? String(en[k]) : whole)), shown: t(english, shown) }
}

/** occupation by the role a crowd member is drawn as, in the culture of the time */
const ROLE_OCCUPATIONS: Record<string, string[]> = {
  plebeian: [mark('porter'), mark('baker'), mark('fuller'), mark('carpenter'), mark('mason'), mark('shopkeeper'), mark('water carrier'), mark('potter'), mark('cook')],
  citizen: [mark('patron of a household'), mark('lawyer'), mark('landowner'), mark("magistrate's clerk"), mark('merchant')],
  senator: [mark('senator')],
  merchant: [mark('wine merchant'), mark('oil trader'), mark('grain dealer'), mark('cloth merchant'), mark('shipper')],
  slave: [mark('household slave'), mark('porter'), mark('water carrier'), mark('cook'), mark("children's tutor (paedagogus)")],
  legionary: [mark('soldier of the urban cohorts'), mark('praetorian guard'), mark('night watchman of the vigiles')],
  priest: [mark('priest'), mark('haruspex'), mark('temple attendant')],
  peasant: [mark('laborer'), mark('carter'), mark('gardener'), mark('porter')],
  monk: [mark('monk'), mark('friar'), mark('canon')],
  guard: [mark('guard'), mark('militiaman')],
  noble: [mark('noble'), mark('baron')],
  worker: [mark('laborer'), mark('carter'), mark('porter'), mark('mason'), mark('tram driver'), mark('factory hand')],
  gentleman: [mark('lawyer'), mark('civil servant'), mark('banker'), mark('professor')],
  lady: [mark('lady of a household'), mark('patroness of a salon')],
  clergy: [mark('priest'), mark('friar'), mark('nun')],
  soldier: [mark('soldier')],
  commuter: [mark('office worker'), mark('teacher'), mark('nurse'), mark('engineer'), mark('shop assistant'), mark('bus driver')],
  resident: [mark('retiree'), mark('student'), mark('cook'), mark('artist'), mark('shopkeeper')],
  student: [mark('student')],
  farmer: [mark('farmer'), mark('herder')],
  warrior: [mark('warrior')],
  elder: [mark('elder')],
  woman: [mark('weaver'), mark('shopkeeper'), mark('midwife'), mark('wet nurse'), mark('vendor at the market'), mark('keeper of the household'), mark('laundress')],
  child: [mark('child')],
}

/** what women of each role did, where it differed from the men's work */
const FEMALE_OCCUPATIONS: Record<string, string[]> = {
  plebeian: [mark('weaver'), mark('seamstress'), mark('shopkeeper'), mark('midwife'), mark('wet nurse'), mark('vendor at the market'), mark('innkeeper'), mark('hairdresser'), mark('keeper of the household')],
  citizen: [mark('matron of a household'), mark('landowner'), mark('patroness of a household')],
  merchant: [mark('cloth merchant'), mark('wine merchant'), mark('shopkeeper')],
  slave: [mark('household slave'), mark('maid'), mark('nurse'), mark('spinner'), mark('cook'), mark('hairdresser (ornatrix)')],
  peasant: [mark('farm laborer'), mark('gardener'), mark('vendor at the market')],
  worker: [mark('factory hand'), mark('seamstress'), mark('laundress'), mark('shop assistant')],
  noble: [mark('noblewoman')],
  gentleman: [mark('lady of a household')],
  legionary: [mark('keeper of the household')],
  guard: [mark('keeper of the household')],
  soldier: [mark('keeper of the household')],
  monk: [mark('nun')],
  clergy: [mark('nun'), mark('abbess')],
  priest: [mark('priestess'), mark('temple attendant')],
  senator: [mark('matron of a senatorial household')],
  farmer: [mark('farmer'), mark('herder'), mark('weaver')],
  warrior: [mark('weaver'), mark('keeper of the household')],
}

export interface PersonContext {
  culture: Culture
  region: Region
  year: number
  /** the role the crowd draws them as */
  role: string
  body: 'male' | 'female' | 'child'
  /** a stable number for this person */
  seed: number
  home: string
  /** home in the visitor's language (default: home) */
  homeShown?: string
  /** placeShown: the place in the visitor's language (default: place) */
  work?: { occupation: string; place: string; placeShown?: string }
}

const STATUS_BY_ROLE: Record<string, Status> = {
  senator: 'elite', noble: 'elite', lady: 'elite', gentleman: 'citizen', citizen: 'citizen', slave: 'enslaved', priest: 'clergy',
  monk: 'clergy', clergy: 'clergy', scholar: 'citizen', official: 'elite',
}

export function personFor(ctx: PersonContext): Person {
  const rng = makeRng(ctx.seed)
  const sex: 'm' | 'f' = ctx.body === 'female' ? 'f' : ctx.body === 'male' ? 'm' : rng.chance(0.5) ? 'm' : 'f'
  let status: Status = STATUS_BY_ROLE[ctx.role] ?? 'commoner'
  // in imperial Rome a good share of working people were freed slaves
  if (status === 'commoner' && ctx.culture === 'roman' && rng.chance(0.3)) status = 'freed'
  const namer = namerFor(ctx.culture, ctx.region, ctx.year)
  const n = namer(rng, sex, status)
  const age = ctx.body === 'child' ? rng.int(5, 13) : status === 'elite' ? rng.int(28, 68) : rng.int(17, 62)
  const pool = sex === 'f' ? FEMALE_OCCUPATIONS[ctx.role] ?? ROLE_OCCUPATIONS[ctx.role] ?? ROLE_OCCUPATIONS.woman
    : ctx.role === 'woman' ? ROLE_OCCUPATIONS.plebeian : ROLE_OCCUPATIONS[ctx.role] ?? ROLE_OCCUPATIONS.plebeian
  const occupation = ctx.body === 'child' ? 'child' : ctx.work?.occupation ?? pick(rng, pool)
  let family: { en: string; shown: string }
  if (ctx.body === 'child') {
    const parentSex = rng.chance(0.5) ? 'm' : 'f'
    const p = namer(rng, parentSex, status, n.family)
    const name = p.full.split(',')[0]
    family = parentSex === 'm' ? phrase(mark('lives with their family; their father is {name}'), { name })
      : phrase(mark('lives with their family; their mother is {name}'), { name })
  } else if (status === 'enslaved') {
    family = phrase(mark('belongs to the household of the {family}'), { family: n.family })
  } else if (age < 22 || rng.chance(0.2)) {
    family = phrase(mark('unmarried'))
  } else {
    const spouse = namer(rng, sex === 'm' ? 'f' : 'm', status, sex === 'f' ? undefined : n.family)
    const kids = rng.int(0, 4)
    const name = spouse.full.split(',')[0]
    family = kids
      ? { en: `married to ${name}, ${kids} ${kids === 1 ? 'child' : 'children'}`, shown: tp(kids, 'married to {spouse}, {count} child', 'married to {spouse}, {count} children', { spouse: name }) }
      : phrase(mark('married to {spouse}'), { spouse: name })
  }
  return {
    name: n.full, given: n.given, sex, age, status, occupation, family: family.en, home: ctx.home, work: ctx.work?.place,
    familyShown: family.shown, homeShown: ctx.homeShown ?? ctx.home, workShown: ctx.work ? ctx.work.placeShown ?? ctx.work.place : undefined,
  }
}

/** a stable seed from anything */
export function seedOf(...parts: (string | number)[]): number {
  return hashString(parts.join('|'))
}
