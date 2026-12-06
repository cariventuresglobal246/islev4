import express from "express";
import axios from "axios";
import * as cheerio from "cheerio";
import Joi from "joi";
import { MetaGenerativeAI, AI_MODEL } from "../lib/metaAi.js";
import { isAuthenticated } from "./login.js";

const router = express.Router();

const SOURCES = {
  vat: {
    title: "BRA Value Added Tax",
    url: "https://bra.gov.bb/Popular-Topics/Value-Added-Tax/",
  },
  credits: {
    title: "BRA Credits and Rebates",
    url: "https://bra.gov.bb/credits-rebates",
  },
  property: {
    title: "BRA Property",
    url: "https://bra.gov.bb/Popular-Topics/Property",
  },
  nis: {
    title: "NIS Contribution Rates",
    url: "https://www.nis.gov.bb/contribution-rates/",
  },
};

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const INCOME_TAX_POLICY = {
  effectiveIncomeYear: 2026,
  personalAllowance: 25_000,
  firstBand: 50_000,
  basicRate: 11.5,
  higherRate: 27.5,
  sourceUrl: "https://bra.gov.bb/attachment?file=Attachments%2FPolicy+Note+2026_Reduction+in+Personal+Income+Tax+Rates_April+2026.pdf&name=Policy+Note+2026_Reduction+in+Personal+Income+Tax+Rates_April+2026",
};
const cache = new Map();
const http = axios.create({
  timeout: 15_000,
  maxRedirects: 5,
  headers: {
    "User-Agent": "IsleAI-TaxGuidance/1.0 (+https://isleai.org)",
    Accept: "text/html,application/xhtml+xml",
  },
});

const clean = (value = "") => value.replace(/\s+/g, " ").trim();
const unique = (values) => [...new Set(values.filter(Boolean))];

function parseTable($, table) {
  const rows = [];
  $(table).find("tr").each((_, row) => {
    const cells = $(row).find("th,td").map((__, cell) => clean($(cell).text())).get();
    if (cells.some(Boolean)) rows.push(cells);
  });
  return rows;
}

function extractNisProfiles($) {
  const profiles = [];
  let heading = "";
  let activeProfile = null;
  $("h2,h3,table").each((_, element) => {
    const tag = element.tagName?.toLowerCase();
    if (tag === "h2" || tag === "h3") {
      heading = clean($(element).text());
      activeProfile = null;
      return;
    }
    if (!heading || !/employee|self-employed|apprentice|embass|foreign service/i.test(heading)) return;
    const rows = parseTable($, element);
    const header = rows[0] || [];
    const total = rows.find((row, index) => index > 0 && /^total$/i.test(row[0] || ""));
    if (!total) return;
    const employeeIndex = header.findIndex((cell) => /employee|2018 to present|total%/i.test(cell));
    const rate = Number(String(total[employeeIndex > 0 ? employeeIndex : 1] || "").replace(/[^\d.]/g, ""));
    if (!Number.isFinite(rate)) return;
    if (activeProfile) activeProfile.employeeRatePercent += rate;
    else {
      activeProfile = { name: heading, employeeRatePercent: rate };
      profiles.push(activeProfile);
    }
  });
  return profiles;
}

function parseOfficialPage(key, html) {
  const $ = cheerio.load(html);
  $("script,style,noscript,svg,nav,footer,form").remove();

  const nisProfiles = key === "nis" ? extractNisProfiles($) : undefined;

  const title = clean($("h1").first().text()) || clean($("title").text()) || SOURCES[key].title;
  const sections = [];
  let current = { heading: title, text: [], items: [] };

  $("body h1, body h2, body h3, body p, body li")
    .each((_, element) => {
      const tag = element.tagName?.toLowerCase();
      const value = clean($(element).text());
      if (!value) return;
      if (["h1", "h2", "h3"].includes(tag)) {
        if (current.text.length || current.items.length) sections.push(current);
        current = { heading: value, text: [], items: [] };
      } else if (tag === "li") current.items.push(value);
      else current.text.push(value);
    });
  if (current.text.length || current.items.length) sections.push(current);

  const tables = $("table").map((_, table) => parseTable($, table)).get().filter((rows) => rows.length);
  const fetchedAt = new Date().toISOString();

  return {
    key,
    title,
    sourceUrl: SOURCES[key].url,
    fetchedAt,
    sections: sections.slice(0, 120).map((section) => ({
      heading: section.heading,
      text: unique(section.text).slice(0, 20),
      items: unique(section.items).slice(0, 50),
    })),
    tables: tables.slice(0, 20),
    ...(nisProfiles ? { nisProfiles } : {}),
  };
}

function extractChildUrls(key, html) {
  if (key === "nis") return [];
  const $ = cheerio.load(html);
  const patterns = {
    credits: /\/credits-rebates\//i,
    vat: /value-added-tax|\/vat(?:\/|$)/i,
    property: /popular-topics\/property|\/property(?:\/|$)|land-tax/i,
  };
  const discovered = $("a[href]").map((_, anchor) => {
    try {
      const url = new URL($(anchor).attr("href"), SOURCES[key].url);
      if (!/(^|\.)bra\.gov\.bb$/i.test(url.hostname) || !patterns[key].test(url.pathname)) return null;
      url.hash = "";
      return url.href;
    } catch { return null; }
  }).get();
  const seeds = key === "credits" ? [
    "https://bra.gov.bb/Popular-Topics/Property/Agricultural-Rebate",
    "https://bra.gov.bb/Popular-Topics/Property/First-time-Homeowners-Rebate",
    "https://bra.gov.bb/Popular-Topics/Property/Hotels-Villa-Rebate",
    "https://bra.gov.bb/Popular-Topics/Property/Pensioner-s-Rebate",
    "https://bra.gov.bb/Credits-Rebates/Reverse-Tax-Credit",
  ] : [];
  return unique([...discovered, ...seeds]).filter((url) => url.replace(/\/$/, "").toLowerCase() !== SOURCES[key].url.replace(/\/$/, "").toLowerCase()).slice(0, 24);
}

async function scrape(key, refresh = false) {
  if (!SOURCES[key]) throw Object.assign(new Error("Unknown guidance source"), { status: 400 });
  const cached = cache.get(key);
  if (!refresh && cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) return cached.data;

  try {
    const response = await http.get(SOURCES[key].url);
    const data = parseOfficialPage(key, response.data);
    const childUrls = extractChildUrls(key, response.data);
    if (childUrls.length) {
      const children = await Promise.allSettled(childUrls.map(async (url) => {
        const childResponse = await http.get(url);
        const child = parseOfficialPage(key, childResponse.data);
        return {
          sections: child.sections.map((section) => ({ ...section, sourceUrl: url })),
          tables: child.tables,
        };
      }));
      for (const child of children) {
        if (child.status !== "fulfilled") continue;
        data.sections.push(...child.value.sections);
        data.tables.push(...child.value.tables);
      }
      data.childSourceUrls = childUrls;
    }
    cache.set(key, { cachedAt: Date.now(), data });
    return data;
  } catch (error) {
    if (cached) return { ...cached.data, stale: true, fetchWarning: "Official source is temporarily unavailable." };
    throw Object.assign(new Error(`Could not retrieve ${SOURCES[key].title}`), { status: 502, cause: error });
  }
}

function buildCatalog(pages) {
  const benefitPattern = /\b(rebate|credit|allowance|deduct(?:ion|ible)|exempt(?:ion|ed)?|zero[- ]rated|refund(?:able)?|relief)\b/i;
  const catalog = [];
  for (const page of pages) {
    for (const section of page.sections) {
      const details = unique([...section.text, ...section.items]);
      const combined = `${section.heading} ${details.join(" ")}`;
      if (!benefitPattern.test(combined)) continue;
      catalog.push({
        category: page.key,
        activity: section.heading,
        benefitTypes: unique([...combined.matchAll(new RegExp(benefitPattern.source, "gi"))].map((match) => match[0].toLowerCase())),
        details,
        sourceUrl: section.sourceUrl || page.sourceUrl,
        fetchedAt: page.fetchedAt,
      });
    }
  }
  return catalog;
}

const verificationSchema = Joi.object({
  itemName: Joi.string().trim().min(2).max(180).required(),
  category: Joi.string().allow("").max(120).default("grocery"),
});

const tokenize = (value) => unique(clean(value).toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 2));

async function verifyItemAgainstOfficialGuidance({ itemName, category = "grocery" }) {
  const pages = await Promise.all(["vat", "credits", "property"].map((key) => scrape(key)));
  const queryTokens = tokenize(`${itemName} ${category}`);
  const rankedSections = pages.flatMap((page) => page.sections.map((section) => {
    const text = `${section.heading} ${section.text.join(" ")} ${section.items.join(" ")}`;
    const lowered = text.toLowerCase();
    const score = queryTokens.reduce((total, token) => total + (lowered.includes(token) ? 1 : 0), 0);
    return { score, text: clean(text).slice(0, 1800), sourceUrl: section.sourceUrl || page.sourceUrl };
  })).sort((a, b) => b.score - a.score);
  const matched = rankedSections.filter((candidate) => candidate.score > 0);
  const candidates = (matched.length ? matched : rankedSections.filter((candidate) => /rebate|allowance|deduct|refund|zero[- ]rated|exempt|vat/i.test(candidate.text))).slice(0, 12);

  if (!process.env.META_API_KEY || !candidates.length) {
    return {
      treatment: "no_verified_match",
      note: "No rebate or allowance was verified for this item in the current BRA guidance.",
      sourceUrl: candidates[0]?.sourceUrl || SOURCES.vat.url,
      verifiedAt: new Date().toISOString(),
    };
  }

  const model = new MetaGenerativeAI(process.env.META_API_KEY).getGenerativeModel({
    model: AI_MODEL,
    generationConfig: { responseMimeType: "application/json", temperature: 0 },
  });
  const context = candidates.map((candidate, index) => `[${index + 1}] ${candidate.text}\nSOURCE: ${candidate.sourceUrl}`).join("\n\n");
  const prompt = `You classify a Barbados grocery product using ONLY the supplied current official BRA excerpts.
Item: ${itemName}
Category: ${category}

Allowed treatment values: rebate, allowance, deductible, refundable, zero_rated, exempt, no_verified_match, needs_review.
Do not infer eligibility from general knowledge. A benefit must be explicitly supported by an excerpt and applicable to the item or its clear product category. Distinguish consumer VAT treatment from business or property rebates. If evidence is ambiguous, use needs_review. If none applies, use no_verified_match.
Return JSON only: {"treatment":"...","note":"one short user-facing sentence","sourceUrl":"one exact SOURCE URL from the excerpts"}

OFFICIAL BRA EXCERPTS:
${context}`;
  let response;
  try {
    response = await Promise.race([
      model.generateContent(prompt),
      new Promise((_, reject) => setTimeout(() => reject(new Error("BRA classification timed out")), 20_000)),
    ]);
  } catch {
    return {
      treatment: "needs_review",
      note: "Official BRA guidance was checked, but this item could not be classified conclusively.",
      sourceUrl: candidates[0]?.sourceUrl || SOURCES.vat.url,
      verifiedAt: new Date().toISOString(),
    };
  }
  const parsed = JSON.parse(response.response.text().replace(/^```json\s*|\s*```$/g, ""));
  const allowed = new Set(["rebate", "allowance", "deductible", "refundable", "zero_rated", "exempt", "no_verified_match", "needs_review"]);
  const treatment = allowed.has(parsed.treatment) ? parsed.treatment : "needs_review";
  const sourceUrl = candidates.some((candidate) => candidate.sourceUrl === parsed.sourceUrl) ? parsed.sourceUrl : candidates[0].sourceUrl;
  return {
    treatment,
    note: clean(parsed.note) || (treatment === "no_verified_match" ? "No rebate or allowance was verified for this item in the current BRA guidance." : `BRA guidance indicates this item may be ${treatment.replaceAll("_", " ")}.`),
    sourceUrl,
    verifiedAt: new Date().toISOString(),
  };
}

function findEmployeeNisRate(page, incomeSource) {
  const wanted = incomeSource.toLowerCase();
  const profileMatchers = wanted.includes("self")
    ? [/self-employed/i]
    : wanted.includes("government permanent")
      ? [/government permanent/i]
      : wanted.includes("government")
        ? [/government temporary/i]
        : wanted.includes("apprentice")
          ? [/apprentice/i]
          : [/private sector employees/i, /state-owned/i];
  const profile = page.nisProfiles?.find((item) => profileMatchers.some((matcher) => matcher.test(item.name)));
  if (profile) return { rate: profile.employeeRatePercent, evidence: profile.name };

  const candidates = [
    ...page.tables.flat().map((row) => row.join(" ")),
    ...page.sections.flatMap((section) => [section.heading, ...section.text, ...section.items]),
  ];
  for (const value of candidates) {
    if (!/employee|employed person|worker/i.test(value)) continue;
    const percentages = [...value.matchAll(/(\d{1,2}(?:\.\d+)?)\s*%/g)].map((match) => Number(match[1]));
    const plausible = percentages.find((rate) => rate > 0 && rate < 25);
    if (plausible) return { rate: plausible, evidence: value };
  }
  return null;
}

const estimateSchema = Joi.object({
  income: Joi.number().positive().required(),
  frequency: Joi.string().valid("weekly", "fortnightly", "monthly", "annual").default("monthly"),
  incomeSource: Joi.string().valid("private employment", "government permanent", "government temporary", "apprentice", "self-employed").default("private employment"),
});

router.get("/sources", isAuthenticated, (_req, res) => {
  res.json({ cacheHours: CACHE_TTL_MS / 3_600_000, sources: SOURCES });
});

router.get("/catalog", isAuthenticated, async (req, res, next) => {
  try {
    const requestedCategory = clean(req.query.category || "").toLowerCase();
    const keys = requestedCategory ? [requestedCategory] : Object.keys(SOURCES);
    if (keys.some((key) => !SOURCES[key])) return res.status(400).json({ error: "Invalid category" });
    const pages = await Promise.all(keys.map((key) => scrape(key, req.query.refresh === "true")));
    const query = clean(req.query.query || "").toLowerCase();
    let results = buildCatalog(pages);
    if (query) results = results.filter((item) => `${item.activity} ${item.details.join(" ")}`.toLowerCase().includes(query));
    res.json({ results, count: results.length, sources: pages.map(({ key, title, sourceUrl, fetchedAt, stale }) => ({ key, title, sourceUrl, fetchedAt, stale: Boolean(stale) })) });
  } catch (error) { next(error); }
});

router.get("/source/:key", isAuthenticated, async (req, res, next) => {
  try { res.json(await scrape(req.params.key, req.query.refresh === "true")); }
  catch (error) { next(error); }
});

router.post("/estimate", isAuthenticated, async (req, res, next) => {
  try {
    const { value, error } = estimateSchema.validate(req.body, { abortEarly: false });
    if (error) return res.status(400).json({ error: "Invalid estimate request", details: error.details.map((item) => item.message) });
    const annualMultipliers = { weekly: 52, fortnightly: 26, monthly: 12, annual: 1 };
    const annualIncome = value.income * annualMultipliers[value.frequency];
    const nisPage = await scrape("nis");
    const employeeRate = findEmployeeNisRate(nisPage, value.incomeSource);
    const nisAnnual = employeeRate ? annualIncome * employeeRate.rate / 100 : null;
    const taxableIncome = Math.max(0, annualIncome - INCOME_TAX_POLICY.personalAllowance);
    const incomeTaxAnnual = Math.min(taxableIncome, INCOME_TAX_POLICY.firstBand) * INCOME_TAX_POLICY.basicRate / 100
      + Math.max(0, taxableIncome - INCOME_TAX_POLICY.firstBand) * INCOME_TAX_POLICY.higherRate / 100;

    res.json({
      input: value,
      annualIncome,
      nis: employeeRate ? { estimatedAnnual: nisAnnual, estimatedMonthly: nisAnnual / 12, employeeRatePercent: employeeRate.rate, evidence: employeeRate.evidence, sourceUrl: nisPage.sourceUrl } : { estimatedAnnual: null, reason: "No unambiguous employee percentage could be parsed from the current NIS page.", sourceUrl: nisPage.sourceUrl },
      incomeTax: {
        estimatedAnnualBeforeCredits: incomeTaxAnnual,
        estimatedMonthlyBeforeCredits: incomeTaxAnnual / 12,
        taxableIncome,
        policy: INCOME_TAX_POLICY,
        note: "This applies the standard personal allowance and 2026 bands before any credits, rebates or special allowances.",
      },
      disclaimer: "Guidance estimate only. Eligibility, insurable earnings ceilings and individual circumstances can change the result; verify with BRA and NIS.",
    });
  } catch (error) { next(error); }
});

router.post("/verify-item", isAuthenticated, async (req, res, next) => {
  try {
    const { value, error } = verificationSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });
    res.json({ data: await verifyItemAgainstOfficialGuidance(value) });
  } catch (error) { next(error); }
});

router.use((error, _req, res, _next) => {
  console.error("[tax-guidance]", error.cause?.message || error.message);
  res.status(error.status || 500).json({ error: error.message || "Tax guidance request failed" });
});

export { scrape, parseOfficialPage, buildCatalog, findEmployeeNisRate, verifyItemAgainstOfficialGuidance };
export default router;

