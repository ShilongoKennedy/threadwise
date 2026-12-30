import { BASELINE } from "../model";
import { MISSION_SOURCES } from "./sources";
import type { MissionCheck, MissionPhaseId, MissionSpec } from "./types";

export const FIRST_MISSION_ID = "nm-fi-beef-01";
export const FIRST_MISSION_VERSION = "1.0.0";

export const MISSION_PHASES: { id: MissionPhaseId; label: string; short: string }[] = [
  { id: "brief", label: "Brief", short: "Brief" },
  { id: "read", label: "Read the chain", short: "Read" },
  { id: "pilot", label: "Pilot decision", short: "Pilot" },
  { id: "pilot-result", label: "Pilot consequence", short: "Result" },
  { id: "scale", label: "Scale decision", short: "Scale" },
  { id: "scale-result", label: "Scale consequence", short: "Result" },
  { id: "debrief", label: "Debrief", short: "Debrief" },
];

const COMMON_CHECKS: MissionCheck[] = [
  {
    id: "cost-44",
    dimension: "cost",
    prompt: "At 44 MT, why does Direct beat the hub even after the hub’s 12% margin?",
    options: [
      { id: "a", label: "Direct pays no international freight." },
      {
        id: "b",
        label:
          "Two containers fill completely and Direct’s fixed import overhead spreads over more saleable kilos; the hub still adds a margin.",
      },
      { id: "c", label: "Namibian beef pays no duty through the hub." },
      { id: "d", label: "Chilled beef has no spoilage on the direct route." },
    ],
    correct: "b",
    explanation:
      "The direct route rounds up to whole containers and carries the €16,000 import overhead. At 44 MT those fixed costs sit on a full two-container base, while the hub’s 12% margin remains on every kilo.",
    keywords: ["fill", "container", "overhead", "fixed", "spread", "break-even", "margin"],
    sourceIds: ["workbook-01", "fairway-method"],
  },
  {
    id: "risk-cif",
    dimension: "risk",
    prompt: "Under CIF Helsinki, where does risk pass and who arranges the main freight?",
    options: [
      {
        id: "a",
        label:
          "Risk passes when the goods are on board at Walvis Bay; the seller arranges and pays freight and insurance to Helsinki.",
      },
      { id: "b", label: "Risk passes only at the Helsinki warehouse; the buyer pays freight." },
      { id: "c", label: "Risk passes at Rotterdam; the seller pays only origin costs." },
      { id: "d", label: "Risk passes at the hub; the buyer insures the main haul." },
    ],
    correct: "a",
    explanation:
      "CIF is a Group C rule: the seller books and pays carriage and insurance to the named destination, but risk transfers at the port of shipment. CIF also obliges only minimum ICC(C) cover.",
    keywords: ["risk", "walvis", "load port", "port", "insurance", "transfer"],
    sourceIds: ["icc-incoterms-2020", "workbook-01"],
  },
  {
    id: "cash-net60",
    dimension: "cash",
    prompt: "What does Net 60 do in this model?",
    options: [
      {
        id: "a",
        label:
          "It lengthens the seller’s cash cycle while giving the buyer supplier credit. It does not remove the goods or freight cost.",
      },
      { id: "b", label: "It removes the letter-of-credit fee and the transit risk." },
      { id: "c", label: "It makes the seller pay the main freight." },
      { id: "d", label: "It has no effect on the buyer’s landed cost." },
    ],
    correct: "a",
    explanation:
      "Payment terms move cash, not physics. Net 60 lowers the buyer’s modelled financing cost but leaves the seller waiting for receivables. The workbook deliberately treats supplier credit as a buyer benefit; the producer’s financing cost is outside the workbook.",
    keywords: ["cash", "receivable", "days", "credit", "payment", "finance", "working capital"],
    sourceIds: ["workbook-01", "fairway-method"],
  },
  {
    id: "cold-delay",
    dimension: "cold",
    prompt: "What does a higher delay risk do to chilled beef?",
    options: [
      {
        id: "a",
        label: "It reduces remaining shelf life and raises spoilage, so fewer kilos are saleable.",
      },
      { id: "b", label: "It affects only frozen product." },
      { id: "c", label: "It is absorbed by the carrier and has no landed-cost effect." },
      {
        id: "d",
        label: "It increases the saleable kilos because the cargo spends longer in cold storage.",
      },
    ],
    correct: "a",
    explanation:
      "The workbook adds delay risk to the spoilage rate and maps risk into extra hold days. The result is fewer saleable kilos and less remaining shelf life. Temperature excursions and carrier liability are not modelled in this first mission.",
    keywords: ["shelf", "spoil", "delay", "temperature", "chill", "cold"],
    sourceIds: ["workbook-01", "fairway-method"],
  },
  {
    id: "regulatory-status",
    dimension: "regulatory",
    prompt: "The 0% EPA duty on Namibian beef means:",
    options: [
      {
        id: "a",
        label: "The goods can enter the EU as long as the invoice shows Namibian origin.",
      },
      {
        id: "b",
        label:
          "The tariff is not the only gate; proof of origin and SPS rules still apply, and the live lane has a fresh-meat suspension.",
      },
      { id: "c", label: "The 0% rate is a binding customs ruling for every shipment." },
      { id: "d", label: "There is no need for a health certificate or border check." },
    ],
    correct: "b",
    explanation:
      "Duty-free access under the EPA is separate from admissibility. EU rules of origin, health certification and SPS controls still decide whether a consignment can enter. Regulation (EU) 2026/2238 added a fresh-meat suspension after the September 2026 FMD outbreak, so the locked workbook is a teaching counterfactual rather than a live booking.",
    keywords: ["suspension", "sps", "fmd", "foot", "health", "admissibility", "regulation", "ban"],
    sourceIds: ["epa-sadc", "reg-eu-2026-2238"],
  },
];

const ROLE_CHECKS: MissionCheck[] = [
  {
    id: "role-producer",
    dimension: "role",
    role: "producer",
    prompt:
      "A CIF invoice is larger than your FOB invoice. What happens to your net receipts after the legs you fund?",
    options: [
      {
        id: "a",
        label:
          "They are roughly unchanged: freight and insurance are added to the invoice and also added to the costs you fund. Production cost is outside the workbook.",
      },
      { id: "b", label: "They rise by the full freight and insurance amount." },
      { id: "c", label: "They fall by the hub margin." },
      { id: "d", label: "They become the buyer’s landed cost." },
    ],
    correct: "a",
    explanation:
      "The workbook distinguishes invoice value from net receipts after funded legs. CIF makes the seller the payer of carriage and insurance, but it does not create extra margin. It does move more cash and risk onto the seller’s side of the contract.",
    keywords: ["invoice", "net", "freight", "insurance", "risk", "cash"],
    sourceIds: ["workbook-01", "icc-incoterms-2020"],
  },
  {
    id: "role-buyer",
    dimension: "role",
    role: "buyer",
    prompt: "At 12 MT, why can the hub beat Direct?",
    options: [
      { id: "a", label: "Hub freight is always free." },
      {
        id: "b",
        label:
          "Direct must pay for a whole container at about 54.5% fill; the hub consolidates the order and carries the cleared stock.",
      },
      { id: "c", label: "The hub pays no duty." },
      { id: "d", label: "Direct imports take twice as many shelf-life days." },
    ],
    correct: "b",
    explanation:
      "The direct route pays for a whole container while only half-filling it at 12 MT. The hub route is modelled with fractional containers because it consolidates many customers, and it sells already-cleared stock. At 44 MT the direct containers fill and the answer flips.",
    keywords: ["fill", "container", "consolidate", "hub", "fraction"],
    sourceIds: ["workbook-01", "fairway-method"],
  },
  {
    id: "role-intermediary",
    dimension: "role",
    role: "intermediary",
    prompt: "At 44 MT, why does your margin headroom fall?",
    options: [
      { id: "a", label: "Direct freight becomes cheaper per container." },
      {
        id: "b",
        label:
          "The buyer can fill containers and carry its own import overhead, so the direct alternative gets cheaper and caps what you can charge.",
      },
      { id: "c", label: "Your hub margin is legally capped at 3%." },
      { id: "d", label: "Chilled beef spoils faster at higher volume." },
    ],
    correct: "b",
    explanation:
      "At 12 MT the buyer’s direct option is weak because it pays for a part-empty container. At 44 MT the direct route fills two containers and spreads its fixed overhead, so the buyer’s outside option improves. Your price has to move or your value has to be more than price.",
    keywords: ["outside option", "fill", "container", "overhead", "margin", "buyer"],
    sourceIds: ["workbook-01", "fairway-method"],
  },
];

export const FIRST_MISSION: MissionSpec = {
  id: FIRST_MISSION_ID,
  version: FIRST_MISSION_VERSION,
  title: "The 12-tonne pilot",
  minutes: 36,
  pilotMt: 12,
  scaleMt: 44,
  startInputs: { ...BASELINE, annualMt: 12 },
  seats: {
    producer: {
      role: "producer",
      label: "Producer",
      short: "Windhoek plant / exporter",
      seat: "exporter",
      brief:
        "You run the Windhoek plant selling chilled beef into the EU. The Finnish retailer is deciding whether to import direct or buy through Rotterdam. You have to quote terms that keep the contract while protecting net receipts and cash. Production cost is outside the workbook.",
      objective:
        "Win the contract without confusing invoice size with net receipts, cash and risk.",
      pilotPrompt:
        "Quote terms for the 12 MT pilot. The buyer at this point is the route the market uses.",
      scalePrompt:
        "The 44 MT programme is on the table. The retailer asks for DDP. Accept, counter or keep the offer.",
      roleCheckId: "role-producer",
      mandate: "Keep the retailer and protect your cash.",
      inbox: [
        {
          phase: "pilot",
          from: "Helsinki retailer",
          subject: "12 MT chilled trial",
          body: "We want a 12 MT trial. Quote us terms that work for a first programme. We will source through whichever route you make sense of.",
        },
        {
          phase: "scale",
          from: "Helsinki retailer",
          subject: "44 MT programme · DDP + Net 60",
          body: "The board approved 44 MT. We want DDP Helsinki and Net 60. If that is not workable, tell us what you can offer without giving away your cash cycle.",
        },
      ],
    },
    buyer: {
      role: "buyer",
      label: "Buyer",
      short: "Helsinki retailer / importer",
      seat: "buyer",
      brief:
        "You buy chilled beef for a Helsinki retail programme. Your job is the lowest landed cost per saleable kilo with a shelf life and cash cycle you can live with. You can import direct or buy EU-cleared stock from Rotterdam.",
      objective:
        "Choose the cheaper landed route at each volume without ignoring shelf life and cash.",
      pilotPrompt: "Decide how to source the 12 MT trial and what contract terms to accept.",
      scalePrompt: "The retailer expands the programme to 44 MT. Re-decide the route and terms.",
      roleCheckId: "role-buyer",
      mandate: "Buy the programme at the lower landed cost with shelf to sell.",
      inbox: [
        {
          phase: "pilot",
          from: "Rotterdam hub desk",
          subject: "12 MT cleared stock",
          body: "We can supply the 12 MT trial from cleared stock. A direct import would need a whole container for the same lot. Ask us for a margin.",
        },
        {
          phase: "scale",
          from: "Retail board",
          subject: "44 MT programme",
          body: "We are scaling to 44 MT. The direct-import team says the boxes fill at that volume. Re-test the hub against Direct before you commit.",
        },
      ],
    },
    intermediary: {
      role: "intermediary",
      label: "Intermediary",
      short: "Rotterdam hub distributor",
      seat: "hub",
      brief:
        "You run the Rotterdam hub. You buy FOB, clear and hold stock, and resell fractionally to buyers who cannot fill containers. The Finnish retailer is starting at 12 MT and may grow. Your margin is your price, but the buyer’s direct import is their outside option.",
      objective: "Set a margin you can defend while the buyer can still fill containers.",
      pilotPrompt: "Set your hub margin for the 12 MT boutique order.",
      scalePrompt:
        "At 44 MT the buyer can fill containers and carry its own import overhead. Decide how to respond.",
      roleCheckId: "role-intermediary",
      mandate: "Keep the account inside the buyer's direct alternative.",
      inbox: [
        {
          phase: "pilot",
          from: "Helsinki boutique",
          subject: "12 MT trial · cleared stock",
          body: "We need 12 MT cleared and delivered in Helsinki. Direct is not viable for us at this size. What margin will you quote?",
        },
        {
          phase: "scale",
          from: "Helsinki retailer",
          subject: "We can fill containers now",
          body: "At 44 MT we can import direct. If you want to keep the account, sharpen your price or show us what you can do that Direct cannot.",
        },
      ],
    },
  },
  checks: [...COMMON_CHECKS, ...ROLE_CHECKS],
  sources: MISSION_SOURCES,
  regulatory: {
    headline: "The workbook is a counterfactual, not a live booking.",
    status:
      "As of 29 December 2026, fresh-meat trade from the affected Namibian zone is suspended following the September 2026 foot-and-mouth outbreak. The 0% EPA duty does not remove the sanitary restriction. This mission keeps the locked workbook economics in view as a teaching counterfactual.",
    sourceIds: ["reg-eu-2026-2238", "epa-sadc"],
  },
};
