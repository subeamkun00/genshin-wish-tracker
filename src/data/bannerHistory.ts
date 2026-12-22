// Built-in banner list, version 1.0 to 7.3. Dates are server-time (UTC+8) as published.
// Names ending in "*" are debut banners; others are reruns.
import { BANNER_IMAGES } from "./bannerImages";

export type BannerKind = "character_event" | "weapon_event" | "chronicled_wish";

export type HistoryBanner = {
  key: string;
  version: string;
  phase: number;
  kind: BannerKind;
  title: string;
  featured: string[];
  debut: boolean;
  image?: string;
  imageUrl?: string;
  source?: "builtin" | "override" | "custom";
  start: string | null;
  end: string | null;
};

type Row = [version: string, phase: number, start: string, end: string | null, characters: string[], weapons: string[]];

const ROWS: Row[] = [
  ["1.0", 1, "2020-09-27", "2020-10-18", ["Venti*"], ["Amos' Bow", "Aquila Favonia"]],
  ["1.0", 2, "2020-10-20", "2020-11-10", ["Klee*"], ["Lost Prayer to the Sacred Winds", "Wolf's Gravestone"]],
  ["1.1", 1, "2020-11-11", "2020-12-01", ["Tartaglia*"], ["Skyward Harp", "Memory of Dust"]],
  ["1.1", 2, "2020-12-01", "2020-12-22", ["Zhongli*"], ["Vortex Vanquisher", "The Unforged"]],
  ["1.2", 1, "2020-12-23", "2021-01-12", ["Albedo*"], ["Skyward Atlas", "Summit Shaper"]],
  ["1.2", 2, "2021-01-12", "2021-02-02", ["Ganyu*"], ["Amos' Bow", "Skyward Pride"]],
  ["1.3", 1, "2021-02-03", "2021-02-17", ["Xiao*"], ["Staff of Homa", "Wolf's Gravestone"]],
  ["1.3", 2, "2021-02-17", "2021-03-02", ["Keqing*"], ["Staff of Homa", "Wolf's Gravestone"]],
  ["1.3", 3, "2021-03-02", "2021-03-16", ["Hu Tao*"], ["Primordial Jade Winged-Spear", "Primordial Jade Cutter"]],
  ["1.4", 1, "2021-03-17", "2021-04-06", ["Venti"], ["Elegy for the End", "Skyward Blade"]],
  ["1.4", 2, "2021-04-06", "2021-04-27", ["Tartaglia"], ["Skyward Harp", "Lost Prayer to the Sacred Winds"]],
  ["1.5", 1, "2021-04-28", "2021-05-18", ["Zhongli"], ["Summit Shaper", "Memory of Dust"]],
  ["1.5", 2, "2021-05-18", "2021-06-08", ["Eula*"], ["Song of Broken Pines", "Aquila Favonia"]],
  ["1.6", 1, "2021-06-09", "2021-06-29", ["Klee"], ["Lost Prayer to the Sacred Winds", "Skyward Pride"]],
  ["1.6", 2, "2021-06-29", "2021-07-20", ["Kaedehara Kazuha*"], ["Freedom-Sworn", "Skyward Atlas"]],
  ["2.0", 1, "2021-07-21", "2021-08-10", ["Kamisato Ayaka*"], ["Mistsplitter Reforged", "Skyward Spine"]],
  ["2.0", 2, "2021-08-10", "2021-08-31", ["Yoimiya*"], ["Thundering Pulse", "Skyward Blade"]],
  ["2.1", 1, "2021-09-01", "2021-09-21", ["Raiden Shogun*"], ["Engulfing Lightning", "The Unforged"]],
  ["2.1", 2, "2021-09-21", "2021-10-12", ["Sangonomiya Kokomi*"], ["Everlasting Moonglow", "Primordial Jade Cutter"]],
  ["2.2", 1, "2021-10-13", "2021-11-02", ["Tartaglia"], ["Polar Star", "Memory of Dust"]],
  ["2.2", 2, "2021-11-02", "2021-11-23", ["Hu Tao"], ["Staff of Homa", "Elegy for the End"]],
  ["2.3", 1, "2021-11-24", "2021-12-14", ["Albedo", "Eula"], ["Song of Broken Pines", "Freedom-Sworn"]],
  ["2.3", 2, "2021-12-14", "2022-01-04", ["Arataki Itto*"], ["Skyward Harp", "Redhorn Stonethresher"]],
  ["2.4", 1, "2022-01-05", "2022-01-25", ["Shenhe*", "Xiao"], ["Calamity Queller", "Primordial Jade Winged-Spear"]],
  ["2.4", 2, "2022-01-25", "2022-02-15", ["Zhongli", "Ganyu"], ["Amos' Bow", "Vortex Vanquisher"]],
  ["2.5", 1, "2022-02-16", "2022-03-08", ["Yae Miko*"], ["Kagura's Verity", "Primordial Jade Cutter"]],
  ["2.5", 2, "2022-03-08", "2022-03-29", ["Raiden Shogun", "Sangonomiya Kokomi"], ["Engulfing Lightning", "Everlasting Moonglow"]],
  ["2.6", 1, "2022-03-30", "2022-04-19", ["Venti", "Kamisato Ayato*"], ["Haran Geppaku Futsu", "Elegy for the End"]],
  ["2.6", 2, "2022-04-19", "2022-05-31", ["Kamisato Ayaka"], ["Mistsplitter Reforged", "The Unforged"]],
  ["2.7", 1, "2022-05-31", "2022-06-21", ["Xiao", "Yelan*"], ["Aqua Simulacra", "Primordial Jade Winged-Spear"]],
  ["2.7", 2, "2022-06-21", "2022-07-12", ["Arataki Itto"], ["Redhorn Stonethresher", "Memory of Dust"]],
  ["2.8", 1, "2022-07-13", "2022-08-02", ["Klee", "Kaedehara Kazuha"], ["Freedom-Sworn", "Lost Prayer to the Sacred Winds"]],
  ["2.8", 2, "2022-08-02", "2022-08-23", ["Yoimiya"], ["Thundering Pulse", "Summit Shaper"]],
  ["3.0", 1, "2022-08-24", "2022-09-09", ["Tighnari*", "Zhongli"], ["Hunter's Path", "Vortex Vanquisher"]],
  ["3.0", 2, "2022-09-09", "2022-09-27", ["Ganyu", "Sangonomiya Kokomi"], ["Everlasting Moonglow", "Amos' Bow"]],
  ["3.1", 1, "2022-09-28", "2022-10-14", ["Cyno*", "Venti"], ["Staff of the Scarlet Sands", "Elegy for the End"]],
  ["3.1", 2, "2022-10-14", "2022-11-01", ["Nilou*", "Albedo"], ["Key of Khaj-Nisut", "Primordial Jade Cutter"]],
  ["3.2", 1, "2022-11-02", "2022-11-18", ["Nahida*", "Yoimiya"], ["A Thousand Floating Dreams", "Thundering Pulse"]],
  ["3.2", 2, "2022-11-18", "2022-12-06", ["Yae Miko", "Tartaglia"], ["Polar Star", "Kagura's Verity"]],
  ["3.3", 1, "2022-12-07", "2022-12-27", ["Wanderer*", "Arataki Itto"], ["Tulaytullah's Remembrance", "Redhorn Stonethresher"]],
  ["3.3", 2, "2022-12-27", "2023-01-17", ["Kamisato Ayato", "Raiden Shogun"], ["Haran Geppaku Futsu", "Engulfing Lightning"]],
  ["3.4", 1, "2023-01-18", "2023-02-07", ["Hu Tao", "Yelan"], ["Aqua Simulacra", "Staff of Homa"]],
  ["3.4", 2, "2023-02-07", "2023-03-01", ["Alhaitham*", "Xiao"], ["Light of Foliar Incision", "Primordial Jade Winged-Spear"]],
  ["3.5", 1, "2023-03-01", "2023-03-21", ["Shenhe", "Kamisato Ayaka"], ["Mistsplitter Reforged", "Calamity Queller"]],
  ["3.5", 2, "2023-03-21", "2023-04-11", ["Dehya*", "Cyno"], ["Staff of the Scarlet Sands", "Beacon of the Reed Sea"]],
  ["3.6", 1, "2023-04-12", "2023-05-02", ["Baizhu*", "Ganyu"], ["Amos' Bow", "Jadefall's Splendor"]],
  ["3.6", 2, "2023-05-02", "2023-05-23", ["Nahida", "Nilou"], ["A Thousand Floating Dreams", "Key of Khaj-Nisut"]],
  ["3.7", 1, "2023-05-24", "2023-06-13", ["Yoimiya", "Yae Miko"], ["Thundering Pulse", "Kagura's Verity"]],
  ["3.7", 2, "2023-06-13", "2023-07-04", ["Kaedehara Kazuha", "Alhaitham"], ["Light of Foliar Incision", "Freedom-Sworn"]],
  ["3.8", 1, "2023-07-05", "2023-07-25", ["Eula", "Klee"], ["Song of Broken Pines", "Lost Prayer to the Sacred Winds"]],
  ["3.8", 2, "2023-07-25", "2023-08-15", ["Sangonomiya Kokomi", "Wanderer"], ["Everlasting Moonglow", "Tulaytullah's Remembrance"]],
  ["4.0", 1, "2023-08-16", "2023-09-05", ["Lyney*", "Yelan"], ["The First Great Magic", "Aqua Simulacra"]],
  ["4.0", 2, "2023-09-05", "2023-09-26", ["Zhongli", "Tartaglia"], ["Vortex Vanquisher", "Polar Star"]],
  ["4.1", 1, "2023-09-27", "2023-10-17", ["Neuvillette*", "Hu Tao"], ["Tome of the Eternal Flow", "Staff of Homa"]],
  ["4.1", 2, "2023-10-17", "2023-11-07", ["Wriothesley*", "Venti"], ["Cashflow Supervision", "Elegy for the End"]],
  ["4.2", 1, "2023-11-09", "2023-11-29", ["Furina*", "Baizhu"], ["Splendor of Tranquil Waters", "Jadefall's Splendor"]],
  ["4.2", 2, "2023-11-29", "2023-12-19", ["Cyno", "Kamisato Ayato"], ["Haran Geppaku Futsu", "Staff of the Scarlet Sands"]],
  ["4.3", 1, "2023-12-20", "2024-01-09", ["Navia*", "Kamisato Ayaka"], ["Verdict", "Mistsplitter Reforged"]],
  ["4.3", 2, "2024-01-09", "2024-01-30", ["Raiden Shogun", "Yoimiya"], ["Engulfing Lightning", "Thundering Pulse"]],
  ["4.4", 1, "2024-01-31", "2024-02-20", ["Xianyun*", "Nahida"], ["Crane's Echoing Call", "A Thousand Floating Dreams"]],
  ["4.4", 2, "2024-02-20", "2024-03-12", ["Xiao", "Yae Miko"], ["Kagura's Verity", "Primordial Jade Winged-Spear"]],
  ["4.5", 1, "2024-03-13", "2024-04-02", ["Chiori*", "Arataki Itto"], ["Uraku Misugiri", "Redhorn Stonethresher"]],
  ["4.5", 2, "2024-04-02", "2024-04-23", ["Neuvillette", "Kaedehara Kazuha"], ["Tome of the Eternal Flow", "Freedom-Sworn"]],
  ["4.6", 1, "2024-04-24", "2024-05-14", ["Arlecchino*", "Lyney"], ["Crimson Moon's Semblance", "The First Great Magic"]],
  ["4.6", 2, "2024-05-14", "2024-06-04", ["Wanderer", "Baizhu"], ["Jadefall's Splendor", "Tulaytullah's Remembrance"]],
  ["4.7", 1, "2024-06-05", "2024-06-25", ["Alhaitham", "Clorinde*"], ["Absolution", "Light of Foliar Incision"]],
  ["4.7", 2, "2024-06-25", "2024-07-16", ["Sigewinne*", "Furina"], ["Silvershower Heartstrings", "Splendor of Tranquil Waters"]],
  ["4.8", 1, "2024-07-17", "2024-08-06", ["Navia", "Nilou"], ["Verdict", "Key of Khaj-Nisut"]],
  ["4.8", 2, "2024-08-06", "2024-08-27", ["Emilie*", "Yelan"], ["Lumidouce Elegy", "Aqua Simulacra"]],
  ["5.0", 1, "2024-08-28", "2024-09-17", ["Mualani*", "Kaedehara Kazuha"], ["Surf's Up", "Freedom-Sworn"]],
  ["5.0", 2, "2024-09-17", "2024-10-08", ["Kinich*", "Raiden Shogun"], ["Fang of the Mountain King", "Engulfing Lightning"]],
  ["5.1", 1, "2024-10-09", "2024-10-29", ["Xilonen*", "Chiori"], ["Peak Patrol Song", "Uraku Misugiri"]],
  ["5.1", 2, "2024-10-29", "2024-11-19", ["Nahida", "Hu Tao"], ["A Thousand Floating Dreams", "Staff of Homa"]],
  ["5.2", 1, "2024-11-20", "2024-12-10", ["Chasca*", "Lyney"], ["Astral Vulture's Crimson Plumage", "The First Great Magic"]],
  ["5.2", 2, "2024-12-10", "2024-12-31", ["Neuvillette", "Zhongli"], ["Tome of the Eternal Flow", "Vortex Vanquisher"]],
  ["5.3", 1, "2025-01-01", "2025-01-21", ["Mavuika*", "Citlali*"], ["A Thousand Blazing Suns", "Starcaller's Watch"]],
  ["5.3", 2, "2025-01-21", "2025-02-11", ["Arlecchino", "Clorinde"], ["Crimson Moon's Semblance", "Absolution"]],
  ["5.4", 1, "2025-02-12", "2025-03-04", ["Yumemizuki Mizuki*", "Sigewinne"], ["Sunny Morning Sleep-In", "Silvershower Heartstrings"]],
  ["5.4", 2, "2025-03-04", "2025-03-25", ["Furina", "Wriothesley"], ["Splendor of Tranquil Waters", "Cashflow Supervision"]],
  ["5.5", 1, "2025-03-26", "2025-04-15", ["Varesa*", "Xianyun"], ["Vivid Notions", "Crane's Echoing Call"]],
  ["5.5", 2, "2025-04-15", "2025-05-06", ["Xilonen", "Venti"], ["Peak Patrol Song", "Elegy for the End"]],
  ["5.6", 1, "2025-05-07", "2025-05-27", ["Escoffier*", "Navia"], ["Symphonist of Scents", "Verdict"]],
  ["5.6", 2, "2025-05-27", "2025-06-17", ["Kinich", "Raiden Shogun"], ["Fang of the Mountain King", "Engulfing Lightning"]],
  ["5.7", 1, "2025-06-18", "2025-07-08", ["Skirk*", "Shenhe"], ["Azurelight", "Calamity Queller"]],
  ["5.7", 2, "2025-07-08", "2025-07-29", ["Mavuika", "Emilie"], ["A Thousand Blazing Suns", "Lumidouce Elegy"]],
  ["5.8", 1, "2025-07-30", "2025-08-19", ["Ineffa*", "Citlali"], ["Fractured Halo", "Starcaller's Watch"]],
  ["5.8", 2, "2025-08-19", "2025-09-09", ["Mualani", "Chasca"], ["Surf's Up", "Astral Vulture's Crimson Plumage"]],
  ["6.0", 1, "2025-09-10", "2025-09-30", ["Lauma*", "Nahida"], ["Nightweaver's Looking Glass", "A Thousand Floating Dreams"]],
  ["6.0", 2, "2025-09-30", "2025-10-21", ["Flins*", "Yelan"], ["Bloodsoaked Ruins", "Aqua Simulacra"]],
  ["6.1", 1, "2025-10-22", "2025-11-11", ["Nefer*", "Furina"], ["Reliquary of Truth", "Splendor of Tranquil Waters"]],
  ["6.1", 2, "2025-11-11", "2025-12-02", ["Zhongli", "Arlecchino"], ["Crimson Moon's Semblance", "Vortex Vanquisher"]],
  ["6.2", 1, "2025-12-03", "2025-12-23", ["Durin*", "Venti"], ["Athame Artis", "The Daybreak Chronicles"]],
  ["6.2", 2, "2025-12-23", "2026-01-13", ["Varesa", "Xilonen"], ["Vivid Notions", "Peak Patrol Song"]],
  ["6.3", 1, "2026-01-14", "2026-02-03", ["Columbina*", "Ineffa"], ["Nocturne's Curtain Call", "Fractured Halo"]],
  ["6.3", 2, "2026-02-03", "2026-02-25", ["Zibai*", "Neuvillette"], ["Lightbearing Moonshard", "Tome of the Eternal Flow"]],
  ["6.4", 1, "2026-02-25", "2026-03-17", ["Varka*", "Flins"], ["Gest of the Mighty Wolf", "Bloodsoaked Ruins"]],
  ["6.4", 2, "2026-03-17", "2026-04-07", ["Skirk", "Escoffier"], ["Symphonist of Scents", "Azurelight"]],
  ["6.5", 1, "2026-04-08", "2026-04-28", ["Linnea*", "Chasca"], ["Golden Frostbound Oath", "Astral Vulture's Crimson Plumage"]],
  ["6.5", 2, "2026-04-28", "2026-05-19", ["Lauma", "Nefer"], ["Nightweaver's Looking Glass", "Reliquary of Truth"]],
  ["6.6", 1, "2026-05-20", "2026-06-09", ["Nicole*", "Durin"], ["Angelos' Heptades", "Athame Artis"]],
  ["6.6", 2, "2026-06-09", "2026-06-30", ["Lohen*", "Mavuika"], ["Disaster and Remorse", "A Thousand Blazing Suns"]],
  ["6.7", 1, "2026-07-01", "2026-07-21", ["Sandrone*", "Citlali"], ["A Teaspoon of Transcendence", "Starcaller's Watch"]],
  ["6.7", 2, "2026-07-21", "2026-08-11", ["Columbina", "Raiden Shogun"], ["Nocturne's Curtain Call", "Engulfing Lightning"]],
  ["7.0", 1, "2026-08-12", "2026-09-01", ["Odette*", "Arlecchino"], ["Whitelake Frostfeather", "Crimson Moon's Semblance"]],
  ["7.0", 2, "2026-09-01", "2026-09-22", ["Flins", "Ineffa"], ["Bloodsoaked Ruins", "Fractured Halo"]],
  ["7.1", 1, "2026-09-23", "2026-10-13", ["Vesna*", "Vodyanitsa*"], ["Beyond the Chrysalis", "Hymn of the Maelstrom"]],
  ["7.1", 2, "2026-10-13", "2026-11-03", ["Skirk", "Escoffier"], ["Azurelight", "Symphonist of Scents"]],
  ["7.2", 1, "2026-11-04", "2026-11-24", ["Mitya*", "Furina"], ["Starsealed Edict", "Splendor of Tranquil Waters"]],
  ["7.2", 2, "2026-11-24", "2026-12-15", ["Zibai", "Linnea"], ["Lightbearing Moonshard", "Golden Frostbound Oath"]],
  ["7.3", 1, "2026-12-16", "2027-01-05", ["Anastasya*", "Danica*"], ["Silverdawn", "Torrents of Spring"]],
  ["7.3", 2, "2027-01-05", null, ["Varka", "Nicole"], ["Angelos' Heptades", "Gest of the Mighty Wolf"]],
];

// Chronicled Wish: [version, phase, region, start, end, selectable characters]
const CHRONICLED: [string, number, string, string | null, string | null, string[]][] = [
  ["4.5", 1, "Mondstadt", "2024-03-13", "2024-04-02", ["Eula", "Albedo", "Mona", "Klee", "Jean", "Diluc"]],
  ["5.3", 2, "Liyue", "2025-01-21", "2025-02-11", ["Xiao", "Qiqi", "Keqing", "Tartaglia", "Ganyu", "Shenhe", "Baizhu"]],
  ["5.6", 2, "Inazuma", "2025-05-27", "2025-06-17", []],
  ["6.0", 1, "Sumeru", "2025-09-10", "2025-09-30", ["Wanderer", "Cyno", "Tighnari", "Alhaitham", "Dehya", "Nilou"]],
  ["6.4", 1, "Mondstadt", "2026-02-25", "2026-03-17", []],
  ["6.5", 2, "Natlan", "2026-04-28", "2026-05-19", []],
  ["6.7", 1, "Natlan", "2026-07-01", "2026-07-21", []],
  ["7.2", 2, "Natlan", "2026-11-25", "2026-12-15", []],
];

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const versionParts = (v: string) => v.split(".").map(Number);
const KIND_ORDER: Record<BannerKind, number> = { character_event: 0, weapon_event: 1, chronicled_wish: 2 };

function build(): HistoryBanner[] {
  const list: HistoryBanner[] = [];
  for (const [version, phase, start, end, characters, weapons] of ROWS) {
    for (const raw of characters) {
      const debut = raw.endsWith("*");
      const name = raw.replace("*", "");
      list.push({ key: `${version}-p${phase}-c-${slug(name)}`, version, phase, kind: "character_event", title: name, featured: [name], debut, start, end });
    }
    list.push({ key: `${version}-p${phase}-w`, version, phase, kind: "weapon_event", title: "Epitome Invocation", featured: weapons, debut: false, start, end });
  }
  for (const [version, phase, region, start, end, featured] of CHRONICLED) {
    list.push({ key: `${version}-p${phase}-chronicled`, version, phase, kind: "chronicled_wish", title: `Chronicled Wish · ${region}`, featured, debut: false, start, end });
  }
  for (const banner of list) banner.image = BANNER_IMAGES[banner.key];
  return sortBanners(list);
}

// Newest version first, phases in order, then character / weapon / Chronicled.
export function sortBanners(list: HistoryBanner[]): HistoryBanner[] {
  return [...list].sort((a, b) => {
    const [a1, a2] = versionParts(a.version);
    const [b1, b2] = versionParts(b.version);
    return b1 - a1 || b2 - a2 || a.phase - b.phase || KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
  });
}

export const BANNERS: HistoryBanner[] = build();
