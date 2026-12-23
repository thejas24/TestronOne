/**
 * SPEC-0005-ADD-002: per-part settings around the rules (POC poc/formats.js): extra fields, section
 * grouping, extra offer charges, schedule and default commercial terms. These are the POC's samples
 * and become Masters (clause templates, terms) in Phase 2.
 */
import type { ExtraCharge, QuotePartType } from "./types.js";

const TBC = "To be confirmed by customer";
const DES = (n: string): ExtraCharge => ["Design & Engineering Charges for " + n, "Engineering Services", "998399", "1", "Job", ""];
const GOODS = { p1: "40", p2: "40", p3: "20", ev2: "before dispatch", ev3: "after commissioning", warranty: "12", inco: "FOB – Nhava Sheva Mumbai", origin: "India" };
const SERV = { p1: "50", p2: "50", p3: "0", ev3: "", inco: "Not applicable (services)", origin: "India" };

export type PartFormat = {
  name: string;
  code: string;
  blurb: string;
  /** Input ids shown on the lead summary. */
  lead: string[];
  /** [id, label, default] */
  extra: Array<[string, string, string]>;
  sec: Record<string, string[]>;
  ex: ExtraCharge[];
  /** [task, start %, end %] */
  gantt: Array<[string, number, number]>;
  term: Record<string, string>;
};

export const PART_FORMATS: Record<QuotePartType, PartFormat> = {
  machine: {
    name: "New / Custom Machinery",
    code: "MC",
    blurb: "Output and material decide the screw size, motor, barrels and downstream line.",
    lead: ["poly", "out"],
    extra: [["power", "Site power supply", "415 V / 3 Ph / 50 Hz"], ["site", "Site conditions", "Indoor, up to 45 °C ambient"], ["note", "Formulation note", "CaCO₃ up to 40 %, additives up to 3 %"]],
    sec: { spec: ["Technical specification", "Materials of construction", "Utilities required"], matrix: ["Scope of supply", "Exclusions"] },
    ex: [DES("Machine and Layout Design")],
    gantt: [["Design freeze and drawing approval", 0, 15], ["Bought-out procurement", 10, 55], ["Barrel, screw and shaft machining", 15, 65], ["Gearbox, frame and panel build", 20, 70], ["Assembly and wiring", 65, 86], ["Factory acceptance test", 86, 94], ["Packing and dispatch", 94, 100]],
    term: { ...GOODS, weeks: "20", freight: "0" },
  },
  spares: {
    name: "Machinery Spares",
    code: "SP",
    blurb: "Machine size and wear level decide element counts, and matching parts are added.",
    lead: ["ser", "poly"],
    extra: [["oem", "Machine make", TBC], ["basis", "Manufactured to", "Customer sample and approved drawing"]],
    sec: { req: ["Technical notes"], quality: ["Inspection documents requested", "Delivery", "Customer to provide", "Exclusions"] },
    ex: [DES("Screw Configuration and Shaft Design")],
    gantt: [["Measurement and drawing approval", 0, 20], ["Raw material", 12, 38], ["Machining", 32, 72], ["Heat treatment and finishing", 66, 88], ["Inspection, packing and dispatch", 88, 100]],
    term: { ...GOODS, weeks: "8", freight: "" },
  },
  rnd: {
    name: "Research & Process Development",
    code: "PD",
    blurb: "Trials, batch size and tests decide material, extruder days and project length.",
    lead: ["poly", "goal"],
    extra: [["present", "Present process and problem", TBC], ["nda", "Confidentiality", "Mutual NDA before formulation disclosure"], ["owner", "Ownership of results", "Customer owns results specific to its formulation"]],
    sec: { req: ["Objective"], trials: ["Trial plan", "Deliverables", "Customer to provide", "Safety conditions", "Terms for this project"] },
    ex: [],
    gantt: [["NDA, brief and trial plan", 0, 20], ["Material receipt and machine set-up", 15, 40], ["Trials", 40, 60], ["Laboratory testing", 55, 82], ["Report and review meeting", 80, 100]],
    term: { ...SERV, weeks: "4", ev2: "on submission of the report", warranty: "0", freight: "0" },
  },
  service: {
    name: "Service and Maintenance",
    code: "SV",
    blurb: "Service type, areas and location decide site days, team, travel and spares to carry.",
    lead: ["kind", "ser", "loc"],
    extra: [["oem", "Machine make", TBC], ["hours", "Running hours", TBC], ["problem", "Reported problem", "Gearbox noise and falling output"]],
    sec: { check: ["Work checklist", "Reports requested"], matrix: ["Customer to provide", "Terms for this service", "Exclusions"] },
    ex: [],
    gantt: [["Remote review and visit planning", 0, 35], ["Visa, travel and permits", 25, 65], ["Work on site", 65, 88], ["Report and spares list", 88, 100]],
    term: { ...SERV, weeks: "2", ev2: "on completion of the visit", warranty: "3", freight: "0" },
  },
};
