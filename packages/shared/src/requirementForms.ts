/**
 * SPEC-0004-ADD-002: customer requirement forms TE-QF-001, TE-QF-002, TE-QF-004 and TE-QF-005
 * (revision 00), transcribed from the owner's PDF forms with labels unchanged. One definition
 * renders both the customer page and the staff card. Changing a label, order or option needs a
 * new revision, because answers are keyed by the generated field ids.
 *
 * Section line syntax: "text label" | "> textarea label" | "? yes/no/N/A label" |
 * "[Group title] option | option" (checkboxes, group title may be empty) | "# sub-heading" |
 * "@table label;;col | col;;rows".
 */

export const REQUIREMENT_TYPES = ["machinery", "spares", "process_rd", "service"] as const;
export type RequirementType = (typeof REQUIREMENT_TYPES)[number];

export const REQUIREMENT_TYPE_LABELS: Record<RequirementType, string> = {
  machinery: "Machinery",
  spares: "Spares",
  process_rd: "Process Development",
  service: "Service / Maintenance",
};

export function isRequirementType(value: string): value is RequirementType {
  return (REQUIREMENT_TYPES as readonly string[]).includes(value);
}

export type FormField =
  | { kind: "heading"; id: string; label: string }
  | { kind: "text" | "textarea" | "yesno"; id: string; label: string }
  | { kind: "checks"; id: string; label: string; options: string[] }
  | { kind: "table"; id: string; label: string; columns: string[]; rows: number };

export type FormSection = {
  id: string;
  title: string;
  /** Technical schedules (T01...) are optional detail. */
  optional: boolean;
  /** The customer may add another block of the same questions (one per part number). */
  repeatable: boolean;
  fields: FormField[];
};

export type RequirementFormDef = {
  type: RequirementType;
  code: string;
  revision: string;
  title: string;
  sections: FormSection[];
};

function slug(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "field";
}

function section(id: string, title: string, body: string, opts: { optional?: boolean; repeatable?: boolean } = {}): FormSection {
  const used = new Map<string, number>();
  const unique = (base: string) => {
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
  const fields: FormField[] = [];
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("# ")) {
      fields.push({ kind: "heading", id: unique(`h-${slug(line.slice(2))}`), label: line.slice(2).trim() });
    } else if (line.startsWith("> ")) {
      const label = line.slice(2).trim();
      fields.push({ kind: "textarea", id: unique(slug(label)), label });
    } else if (line.startsWith("? ")) {
      const label = line.slice(2).trim();
      fields.push({ kind: "yesno", id: unique(slug(label)), label });
    } else if (line.startsWith("[")) {
      const end = line.indexOf("]");
      const label = line.slice(1, end).trim();
      const options = line.slice(end + 1).split("|").map((o) => o.trim()).filter(Boolean);
      fields.push({ kind: "checks", id: unique(slug(label || options[0] || "options")), label, options });
    } else if (line.startsWith("@table ")) {
      const [label, cols, rows] = line.slice(7).split(";;");
      fields.push({
        kind: "table",
        id: unique(slug(label ?? "table")),
        label: (label ?? "").trim(),
        columns: (cols ?? "").split("|").map((c) => c.trim()),
        rows: Number(rows) || 10,
      });
    } else {
      fields.push({ kind: "text", id: unique(slug(line)), label: line });
    }
  }
  return { id, title, optional: Boolean(opts.optional), repeatable: Boolean(opts.repeatable), fields };
}

const CUSTOMER = `
Date of submission
Customer enquiry / RFQ reference
Company name
Manufacturing plant / unit
Address and country
Website
Contact person / designation
Department
Email
Phone / WhatsApp
Technical contact / email
Procurement contact / email
[Customer type] End user | OEM | Distributor / trader | Engineering consultant | Other`;

const COMMERCIAL = `
Quotation deadline
Expected PO date
Required delivery / completion date
Delivery address / country
Currency
Incoterms and named place
Warranty requirement
Packaging / export documentation
Site access / shutdown window
[] Supply only | Installation supervision | Commissioning | Training | Third-party inspection
> Additional commercial or site constraints`;

const SUPPORT = `
[] Machine nameplate / specification | Engineering drawings / CAD | Photographs / videos | Material TDS / SDS | Process data / test reports | Layout / utility drawings | Existing BOM / manuals | Inspection / acceptance specification
> Attachment filenames and additional requirements
Prepared by
Designation / department
Reviewed by
Company
Typed signature / confirmation
Date`;

const MACHINERY: RequirementFormDef = {
  type: "machinery",
  code: "TE-QF-001",
  revision: "00",
  title: "New Machinery & Extrusion Line Requirements",
  sections: [
    section("s01", "01 Customer & company information", CUSTOMER),
    section("s02", "02 Project & application", `
[Project type] New line | Capacity expansion | Replacement | Pilot / laboratory | Turnkey line | Extruder only | Compounding | Masterbatch | Recycling | Reactive extrusion | Devolatilization | Food / chemical | Other
Project location
Product description / end use
Target output (kg/hr)
Minimum / maximum output (kg/hr)
Operating hours per day
Annual production (tonnes)
Existing line / OEM if any
> Project objectives and scope boundaries`),
    section("s03", "03 Raw materials & formulation", `
Base polymer / grade
Virgin / recycled content (%)
Feed form and particle size (mm)
Bulk density (g/L)
Moisture (%)
MFR / viscosity and test conditions
Filler type and loading (%)
Reinforcement type and loading (%)
Additives and dosage (%)
Melting / softening temperature (C)
Decomposition temperature (C)
Abrasive / corrosive constituents
> Formulation ranges, contaminants and handling constraints`),
    section("s04", "04 Extruder configuration", `
[] Co-rotating twin screw | Counter-rotating twin screw | Parallel | Conical | Testron to recommend
Screw diameter (mm)
L/D ratio
Do/Di ratio
Centre distance (mm)
Screw speed range (rpm)
Motor power (kW)
Rated torque per shaft (Nm)
Barrel zones / length
Maximum melt temperature (C)
Maximum melt pressure (bar)
Screw / barrel material preference
Heating / cooling preference
> Screw configuration and special processing requirements`),
    section("s05", "05 Feeding & degassing", `
[] Volumetric feeder | Gravimetric feeder | Side feeder | Liquid dosing | Atmospheric vent | Vacuum vent | Vent stuffer | Vacuum pump
Number of feeders
Feed rate per ingredient (kg/hr)
Feeder accuracy target (%)
Hopper capacity (L)
Number and location of vents
Vacuum target and pressure reference
Vapour / condensate characteristics
Moisture / volatile target at outlet (%)
> Feeding, drying and degassing scope / customer supply`),
    section("s06", "06 Downstream & line integration", `
[] Melt pump | Screen changer | Filtration | Strand pelletizer | Underwater pelletizer | Water ring pelletizer | Cooling bath | Air knife | Classifier | Conveying / packing
Die type / strand count
Pellet dimensions (mm)
Filtration rating (micron)
Melt pump capacity / pressure
Cooling water requirements
Existing upstream / downstream interfaces
Product collection / packing requirements
> Line scope and equipment excluded from supply`),
    section("s07", "07 Utilities, controls & layout", `
Supply voltage / phases / frequency
Available electrical load (kW)
Cooling water temperature / flow / pressure
Compressed air pressure / flow
Vacuum utility availability
Plant ambient conditions
Available footprint (L x W x H)
Floor loading / access restrictions
PLC / HMI preference
Communication protocol
Electrical / safety standards
Hazardous area classification
[] Remote monitoring | Recipe management | Data logging | Interlocks / emergency stops | Control panel in scope
> Layout, automation and safety requirements`),
    section("s08", "08 Performance & acceptance", `
Target product quality / test method
Maximum residual moisture (%)
Dispersion / homogeneity target
Specific energy target (kWh/kg)
Trial material quantity (kg)
FAT duration and conditions
SAT duration and conditions
Acceptance criteria / tolerances
[] Material trial | Factory acceptance test | Site acceptance test | Operator training | Spare parts package
> Performance guarantees requested and test conditions`),
    section("t01", "T01 Feedstock characterization and recipe", `
Material grades and supplier
Virgin/recycled proportion (%)
Recipe components and mass fractions (%)
Bulk density range (g/L)
Particle size distribution (mm)
Feed temperature (C)
Moisture range and test method
MFR and test conditions
Viscosity versus temperature/shear rate
Contamination type and concentration
Filler abrasiveness and particle size
Thermal stability / decomposition onset
Required drying and preconditioning
Recipe changeover frequency`, { optional: true }),
    section("t02", "T02 Extruder mechanical design", `
Screw diameter (mm)
Effective L/D
Do/Di ratio
Centre distance (mm)
Screw speed range (rpm)
Continuous torque per shaft (Nm)
Peak torque per shaft (Nm)
Specific torque definition and target
Motor rating (kW)
Gearbox service factor
Screw element material and hardness
Shaft material and spline standard
Barrel housing and liner materials
Wear / corrosion allowance
Screw configuration approval requirements`, { optional: true }),
    section("t03", "T03 Barrel zoning and thermal control", `
Number of barrel zones
Zone lengths and sequence
Feed throat cooling requirement
Heating method and power per zone
Temperature setpoint range per zone
Maximum allowable melt temperature
Cooling medium and inlet temperature
Cooling flow and pressure
Temperature sensor type and location
Melt pressure sensor locations
Maximum design pressure (bar)
Insulation requirements
Thermal expansion / alignment constraints`, { optional: true }),
    section("t04", "T04 Feeding, liquid injection and venting", `
Main feeder type and range (kg/h)
Feeder accuracy and repeatability
Number of gravimetric feeders
Side feeder locations and capacities
Liquid injection rates and viscosity
Liquid injection pressure and temperature
Atmospheric vent locations
Vacuum vent locations
Target absolute vacuum (mbar)
Expected vapor load (kg/h)
Vent stuffer requirements
Condenser / knockout / filtration scope
Vacuum pump scope and preferred make
Feed bridging or dust concerns`, { optional: true }),
    section("t05", "T05 Downstream equipment and product handling", `
Melt pump flow and pressure range
Melt pump material and drive
Screen changer type and filtration rating
Die type and number of holes
Die hole diameter and land length
Pelletizing method and pellet dimensions
Cooling water temperature and flow
Dryer type and final moisture target
Screening and fines limits
Conveying distance and elevation
Storage and packaging capacity
Downstream control interlocks
Waste and startup scrap handling`, { optional: true }),
    section("t06", "T06 Electrical, utilities and site interfaces", `
Supply voltage / phase / frequency
Available electrical load (kVA)
PLC / HMI preferred make
VFD preferred make
Control panel IP rating
Safety interlock and emergency stop requirements
Data logging and communication protocol
Cooling water quality and capacity
Compressed air pressure and flow
Ventilation / exhaust capacity
Hazardous area classification
Floor loading and foundation limits
Access / crane / lifting limits
Layout and battery limits`, { optional: true }),
    section("t07", "T07 Performance guarantees and acceptance protocol", `
Guaranteed throughput and reference recipe
Minimum stable throughput
Product quality metrics and test methods
Maximum specific energy (kWh/kg)
Maximum product moisture and test method
Dispersion / color / pellet quality criteria
Allowable scrap and yield loss
FAT duration and material quantity
SAT duration and operating conditions
Sampling frequency and acceptance limits
Customer witness and inspection scope
Training and documentation deliverables
Spare parts and warranty scope
Exclusions and customer supplied equipment`, { optional: true }),
    section("s09", "09 Commercial & delivery requirements", COMMERCIAL),
    section("s10", "10 Supporting documents & confirmation", SUPPORT),
  ],
};

const SPARES: RequirementFormDef = {
  type: "spares",
  code: "TE-QF-002",
  revision: "00",
  title: "Twin Screw Extruder Spare Parts Requirements",
  sections: [
    section("s01", "01 Customer & company information", `
Date of submission
Customer enquiry reference
Company name
Manufacturing plant / unit
Company address
Country
Website
Contact person
Designation
Department
Email
Phone / WhatsApp
Technical contact person
Technical contact number
Procurement contact person
Industry / business activity
[Customer classification] End user | OEM | Trading company / distributor | Maintenance & service provider | Engineering consultant | Other`),
    section("s02", "02 Existing extruder specifications", `
Extruder manufacturer / OEM
Country of manufacture
Machine model
Serial number
Year of manufacture
Nominal screw diameter (mm)
Screw outer diameter Do (mm)
Screw root diameter Di (mm)
Do/Di ratio
Screw centre distance (mm)
L/D ratio
Effective screw length (mm)
Number of barrel sections
Maximum screw speed (RPM)
Normal screw speed (RPM)
Motor power (kW)
Gearbox manufacturer
Gearbox model
Gearbox reduction ratio
Maximum rated torque per shaft (Nm)
Normal torque per shaft (Nm)
Specific torque (Nm/cm³), if known
Designed capacity (kg/hr)
Actual capacity (kg/hr)
Maximum operating temperature (°C)
Maximum operating pressure (bar)
[Rotation] Co-rotating | Counter-rotating
[Arrangement] Parallel | Conical
[Engagement] Fully intermeshing | Partially intermeshing | Non-intermeshing | Unknown
[Construction] Modular / segmented | One-piece | Custom`),
    section("s03", "03 Spare parts required", `
[Screw components] Forward conveying elements | Reverse conveying elements | Kneading blocks | Mixing elements | Distributive mixing elements | Dispersive mixing elements | Special profile elements | Feed elements | Spacer rings | Screw tips | End caps | Complete screw assembly
[Barrel components] Complete barrel assembly | Barrel housing / case | Barrel liners / inserts | Feed barrel | Closed barrel | Atmospheric vent barrel | Vacuum vent barrel | Side feed barrel | Liquid injection barrel | Discharge barrel
[Shaft components] Spline shafts | Gearbox-end adapters | Inner adapter studs | Shaft locking components | Complete shaft assembly | Matched pair of shafts
[Auxiliary components] Side feeder screws | Side feeder barrels | Vent stuffer screws | Vent stuffer barrels | Die heads | Breaker plates | Melt pump components | Filtration system components | Other custom components
> Other components / scope`),
    section("s04", "04 Screw element requirements", `
Element description
OEM part number
Drawing number / revision
Element type
Outer diameter Do
Root diameter Di
Overall element length
Effective flight length
Pitch
Lead
Number of flights / starts
Flight width
Flight depth
Tip radius
Root radius
Helix angle (°)
Surface roughness Ra (µm)
Dimensional tolerances
Quantity (pieces)
[Helix direction] Right-hand | Left-hand | Not applicable
[Conveying function] Forward | Reverse | Neutral | Special profile
# 4.2 Kneading block specifications
Number of discs
Individual disc width
Overall block length
Disc stagger angle (°)
Disc outer diameter
Disc profile
Disc stagger direction
Quantity
[Stagger angle] 30° | 45° | 60° | 90° | Other
# 4.3 Internal spline specifications
Spline profile / type
Applicable standard
Number of teeth
Major diameter
Minor diameter
Pitch diameter
Module
Pressure angle (°)
Tooth thickness
Internal spline space width
Fit / tolerance class
Orientation relative to element profile
Chamfer dimensions
[Spline configuration] Involute | Straight-sided | Hexagonal | Polygonal | Keyway | Proprietary OEM | Unknown
# 4.4 Material and metallurgy
Existing material grade
Required material grade
Core hardness (HRC)
Surface hardness (HRC / HV)
Heat treatment specification
Surface treatment / coating
Coating thickness (µm)
Effective hardened case depth
Special metallurgical requirements
Existing service life (hours)
Expected service life (hours)
# 4.5 Complete screw assembly
Effective assembly length
Number of elements per shaft
Number of assemblies
Combined element length
Existing configuration available
Element sequence available
Screw tip / end cap details
Axial clamping arrangement
Screw-to-barrel clearance
Inter-screw clearance
[Required configuration] Exact replacement | Modified configuration | Improved mixing | Improved conveying | Improved degassing | Increased capacity | Testron to recommend`, { repeatable: true }),
    section("s05", "05 Barrel & barrel liner requirements", `
OEM part number
Drawing number / revision
Barrel position number
Barrel type
Overall length
Width
Height
Finished bore diameter
Screw centre distance
Bore profile
Flange dimensions
Flange thickness
Mounting hole dimensions
Mounting hole pitch
Alignment dowel dimensions
Barrel alignment requirements
Screw-to-barrel clearance
Bore roughness Ra (µm)
Dimensional tolerances
Quantity
[Barrel configuration] Closed | Main feed | Atmospheric vent | Vacuum vent | Side feed | Liquid injection | Discharge | Custom
# 5.2 Opening / port specifications
Feed opening dimensions
Vent opening dimensions
Side feed opening dimensions
Liquid injection port size
Pressure sensor port
Thermocouple port
Thread specifications
Port location / orientation
# 5.3 Barrel liner specifications
Liner length
Liner width
Liner height
Outer profile
Finished internal bore diameter
Bore centre distance
Minimum wall thickness
Existing liner material
Required liner material
Surface hardness (HRC / HV)
Core hardness (HRC)
Surface treatment
Coating thickness (µm)
Liner-to-housing fit / interference
Retention method
Quantity
[Liner construction] Rectangular / box-type | Figure-of-eight | Cylindrical | Integral barrel bore | Bimetallic | Custom
[Installation method] Interference / shrink fit | Mechanical retention | Replaceable insert | Other | Unknown
# 5.4 Barrel housing material
Existing housing material
Required housing material
Housing hardness
Heat treatment
External surface treatment
Maximum design temperature (°C)
Maximum design pressure (bar)
# 5.5 Heating and cooling
Heating method
Heater type
Heater capacity (kW)
Supply voltage (V)
Number of heaters
Cooling medium
Cooling channel diameter
Cooling channel layout
Cooling connection size
Cooling connection thread
Cooling operating pressure (bar)
Cooling flow rate (L/min)
Thermocouple type
Temperature sensor location
[Scope of supply] Complete barrel assembly | Housing only | Liner only | Barrel with heaters | Barrel with cooling | Liner replacement | Refurbishment | Custom manufacturing`, { repeatable: true }),
    section("s06", "06 Spline shaft & adapter stud requirements", `
OEM part number
Drawing number / revision
Overall shaft length
Effective splined length
Major diameter
Minor diameter
Pitch diameter
Number of spline teeth
Spline module
Pressure angle (°)
Spline profile / standard
Fit / tolerance class
Tooth thickness
Orientation / indexing
Shoulder dimensions
Fillet radius
Straightness tolerance
Total runout tolerance
Surface roughness Ra (µm)
Quantity
# 6.2 Gearbox-end connection
Connection type
Connection diameter
Connection length
Number of spline teeth
Spline major diameter
Spline minor diameter
Pressure angle (°)
Keyway dimensions
Thread specification
Coupling details
Angular orientation / timing
Locking arrangement
# 6.3 Screw-end connection / adapter stud
Adapter overall length
Adapter diameter
Spline major diameter
Spline minor diameter
Number of spline teeth
Pressure angle (°)
Internal thread specification
External thread specification
Thread pitch
Thread direction
Effective thread engagement
Locking arrangement
Tightening torque (Nm)
Quantity
# 6.4 Mechanical and metallurgical requirements
Maximum rated torque per shaft (Nm)
Continuous torque per shaft (Nm)
Peak / transient torque (Nm)
Maximum speed (RPM)
Maximum temperature (°C)
Existing shaft material
Required shaft material
Tensile strength (MPa)
Yield strength (MPa)
Core hardness (HRC)
Surface hardness (HRC / HV)
Heat treatment
Surface treatment
Fatigue / impact requirements
Existing shaft service life
Previous shaft failure history
[Scope of supply] Individual shaft | Matched pair | Shaft with inner adapter stud | Shaft with gearbox-end adapter | Complete shaft assembly | Custom shaft design | Shaft failure analysis`, { repeatable: true }),
    section("s07", "07 Side feeder & vent stuffer components", `
Equipment manufacturer
Equipment model
Serial number
Component description
OEM part number
Screw diameter
Screw length
Screw centre distance
Screw pitch
Screw root diameter
Number of flights
Rotation direction
Maximum speed (RPM)
Motor power (kW)
Maximum torque (Nm)
Feeding capacity (kg/hr)
Barrel bore diameter
Barrel length
Existing screw material
Existing barrel material
Required material
Required hardness
Quantity
[Component requirement] Side feeder screw | Side feeder barrel | Side feeder shaft | Vent stuffer screw | Vent stuffer barrel | Complete assembly | Other`, { repeatable: true }),
    section("s08", "08 Die head & other custom components", `
Component description
OEM part number
Drawing number / revision
Overall dimensions
Inlet connection dimensions
Outlet connection dimensions
Flow channel geometry
Number of die holes
Die hole diameter
Die land length
Maximum operating pressure (bar)
Maximum operating temperature (°C)
Required capacity (kg/hr)
Existing material
Required material
Heating requirements
Surface finish requirements
Dimensional tolerances
Quantity
> Additional component details`, { repeatable: true }),
    section("s09", "09 Process & application details", `
[Application] Polymer compounding | Masterbatch | Plastic recycling | PET bottle flakes | Engineering plastics | Glass fibre compounding | Carbon fibre compounding | Mineral-filled compounding | PVC compounding | Rubber / elastomers | Reactive extrusion | Chemical processing | Food / pharmaceutical | Other
Primary polymer / base material
Polymer grade
Virgin / recycled
Feed form
Bulk density (g/L)
Feed particle size
Moisture (%)
Melt flow rate and test conditions
Filler type
Filler percentage (%)
Reinforcement type
Reinforcement percentage (%)
Additives used
Additive percentage (%)
Abrasive contaminants
Corrosive constituents
Decomposition temperature (°C)
[Fillers / reinforcements] Calcium carbonate | Talc | Titanium dioxide | Glass fibre | Carbon fibre | Silica | Barium sulphate | Carbon black | Flame retardants | Wood flour | Other
# 9.3 Operating conditions
Average output (kg/hr)
Maximum output (kg/hr)
Normal speed (RPM)
Average torque load (%)
Maximum torque load (%)
Average melt temperature (°C)
Maximum melt temperature (°C)
Average melt pressure (bar)
Maximum melt pressure (bar)
Vacuum level and pressure reference
Operating hours per day
Operating days per month
Annual operating hours
Material changeover frequency
Cleaning / purging method
Maintenance frequency`),
    section("s10", "10 Component failure & wear analysis", `
[Failure classification] Abrasive wear | Adhesive wear | Corrosive wear | Erosive wear | Pitting | Galling / seizure | Screw element breakage | Kneading disc breakage | Spline tooth failure | Shaft torsional failure | Shaft fatigue failure | Shaft bending | Barrel bore wear | Barrel liner cracking | Coating delamination | Material build-up | Excessive screw-to-barrel clearance | Excessive inter-screw clearance | Other
Component affected
Existing component manufacturer
Existing material grade
Original installation date
Failure / replacement date
Operating hours before failure
Frequency of failure
Location of maximum wear
Original dimensions
Current worn dimensions
Measured material loss
Conditions at time of failure
Previous corrective actions
Previous failure analysis available
[Operational problems] Reduced output | Increased energy consumption | Excessive torque | Excessive vibration | Abnormal noise | Poor mixing / dispersion | Unstable melt pressure | Excessive melt temperature | Poor product quality | Frequent shutdown | Increased maintenance cost | Premature replacement
> Detailed problem description`),
    section("s11", "11 Material selection & performance", `
[Preferred material] D2 tool steel | D3 tool steel | H13 tool steel | A11 tool steel | Nitriding steel | Powder metallurgy tool steel | High-speed steel | Corrosion-resistant steel | Stainless steel | Bimetallic material | OEM equivalent | Custom alloy | Testron to recommend
[Treatment preferences] Gas nitriding | Plasma nitriding | Salt bath nitrocarburizing / Tufftriding | PVD coating | CVD coating | Hard chrome plating | Carbide-based coating | Through hardening | Other | Testron to recommend
Existing service life
Target service life
Existing capacity (kg/hr)
Target capacity (kg/hr)
Maximum permissible wear
Maximum permissible clearance
Required maintenance interval
Special regulatory requirements
[Primary objective] OEM equivalent replacement | Improved abrasion resistance | Improved corrosion resistance | Improved mechanical strength | Improved torque transmission | Improved fatigue resistance | Extended service life | Reduced maintenance frequency | Reduced downtime | Reduced operating cost | Customized engineering solution`),
    section("s12", "12 Item-wise bill of materials (BOM)", `
@table Bill of materials;;Description | OEM part no. | Drawing no. | Dimensions | Material | Qty. | Unit;;10
[Quantity unit] Pieces | Pairs | Sets | Linear millimetres | Complete assemblies
Shaft 1 total element length
Shaft 2 total element length
Combined element length
> BOM remarks`),
    section("s13", "13 Reverse engineering & custom development", `
? Original drawings available
? OEM part numbers available
? New / unworn samples available
? Worn samples available
? Existing shaft for spline verification
? Existing barrel for dimensional verification
? Samples can be shipped to Bengaluru, India
? On-site dimensional inspection required
? 3D scanning required
? CMM inspection required
? Material composition analysis required
? Hardness testing required
? Metallurgical analysis required
? Failure analysis required
? Existing design modification required
? New component development required
? Prototype / first article required
? Customer drawing approval required
? Trial installation required
[Engineering scope] Manufacture to customer drawing | Manufacture to approved sample | Reverse engineering and manufacturing | Design modification and manufacturing | Material upgrade | Complete engineering development
[Sample return] Return after inspection | Return with manufactured components | Retain subject to approval
[Destructive testing permission] Prior written approval required | Not permitted`),
    section("s14", "14 Quality assurance & inspection", `
[Material and manufacturing documentation] Material test certificate (MTC) | Chemical composition report | Material traceability certificate | Heat treatment certificate | Hardness test report | Surface treatment certificate | Coating thickness report | Case depth report | Microstructure report | Certificate of conformity
[Dimensional and mechanical inspection] Dimensional inspection report | CMM inspection report | Spline profile inspection | Spline fitment verification | Shaft straightness inspection | Runout inspection | Surface roughness report | Screw assembly fitment | Barrel bore inspection | Screw-to-barrel clearance | Cooling channel pressure test | First article inspection
[Non-destructive testing] Ultrasonic testing (UT) | Magnetic particle testing (MPT) | Dye penetrant testing (DPT) | Other
[Customer inspection] Drawing approval | Inspection and test plan approval | In-process inspection | Customer witness inspection | Third-party inspection | Pre-dispatch inspection | Final inspection report
Applicable manufacturing standard
Applicable material standard
General dimensional tolerance standard
Special acceptance criteria
Third-party inspection agency
Component identification requirements
Serial / batch traceability
Special marking requirements`),
    section("s15", "15 Installation & technical support", `
[Scope] Supply only | Installation supervision | Screw assembly assistance | Shaft replacement assistance | Barrel liner replacement assistance | Extruder alignment verification | Commissioning support | Production trial support | Process optimization | Operator training | Maintenance training | Annual maintenance contract
Installation site
Planned shutdown date
Available shutdown duration
Maintenance team availability
Lifting equipment availability
Site safety requirements
Expected commissioning date
Trial material availability`),
    section("s16", "16 Commercial & delivery requirements", `
Customer RFQ reference
Quotation submission deadline
Expected purchase order date
Required delivery date
Delivery address
Destination country
Destination port / airport
Preferred currency
Preferred Incoterms and named place
Estimated annual consumption
Expected order frequency
Required warranty period
Special packaging requirements
Export documentation requirements
[Requirement classification] Emergency breakdown | Planned maintenance | Preventive maintenance | Scheduled replacement | Inventory replenishment | New project | Machine upgrade | Annual rate contract | Long-term supply agreement
[Packaging preference] Standard industrial | Export-worthy wooden crate | Sea-worthy packaging | Anti-corrosion / VCI | Individual component packaging | Custom packaging`),
    section("s17", "17 Supporting documents & attachments", `
[Machine documentation] Machine nameplate photograph | Extruder specification sheet | OEM operation manual | OEM maintenance manual | Gearbox specifications
[Engineering documentation] Complete screw assembly drawing | Screw configuration layout | Individual element drawings | Spline shaft drawings | Adapter stud drawings | Barrel housing drawings | Barrel liner drawings | Spare parts list / BOM | 3D CAD models
[Material and quality documentation] Existing material certificates | Existing hardness reports | Previous dimensional reports | Raw material TDS | SDS / MSDS | Previous failure analysis reports
[Photographic documentation] Complete extruder | Existing screw assembly | Individual screw elements | Internal spline | Shaft connection | Barrel / liner | Worn or damaged components | Photographs with dimensional scale
> Attachment filenames / references (preferred formats: PDF, DWG, DXF, STEP, STP, IGES, IGS and native CAD files; send attachments separately)`),
    section("s18", "18 Additional technical requirements", `
> Additional information, special specifications or constraints`),
    section("s19", "19 Customer technical confirmation", `
Prepared by
Designation
Department
Reviewed by
Company name
Date
> Signature / company stamp (typed name)`),
  ],
};

const SERVICE: RequirementFormDef = {
  type: "service",
  code: "TE-QF-004",
  revision: "00",
  title: "Service, Maintenance & Refurbishment Requirements",
  sections: [
    section("s01", "01 Customer & company information", CUSTOMER),
    section("s02", "02 Equipment identification & service scope", `
Equipment type
OEM / manufacturer
Model / serial number
Year installed
Plant / line identification
Screw diameter / L/D
Motor power / speed
Gearbox model
Operating hours / duty cycle
Last service date
[Service type] Breakdown service | Preventive maintenance | Inspection | Overhaul | Refurbishment | Alignment | Installation | AMC
> Service request and current equipment status`),
    section("s03", "03 Fault & operating history", `
[Symptoms] Excessive wear | Noise | Vibration | Overheating | Leakage | High torque | Low output | Electrical fault | Poor product quality | Shaft / screw failure
Fault onset date
Frequency / duration
Alarm codes
Operating speed / load
Melt temperature / pressure
Material / filler loading
Last maintenance action
Previous repairs
Downtime incurred
> Symptoms, failure sequence and corrective actions already attempted`),
    section("s04", "04 Inspection & refurbishment scope", `
[Components] Screw elements | Barrel / liners | Spline shafts | Gearbox | Bearings / seals | Motor / coupling | Heaters / sensors | Cooling channels | Electrical panel | Auxiliaries
Component part numbers
Original dimensions / tolerances
Measured wear / clearance
Material / hardness
Required restoration dimensions
Replacement parts available
Inspection standard
Target service life
> Requested repair method, wear locations and replacement criteria`),
    section("s05", "05 Site readiness & safety", `
Site address / contact
Shutdown start and duration
Equipment isolation arrangements
Lockout / tagout procedure
Decontamination status
Hazardous residues / SDS
Lifting equipment / capacity
Access and permits
Local manpower availability
Utilities available
Travel / accommodation responsibility
[Service location] On-site service | Workshop repair | Remote diagnosis | Emergency attendance
> Safety restrictions and site responsibilities`),
    section("s06", "06 Testing, reporting & AMC", `
Required post-service output
Alignment / clearance acceptance
Vibration / temperature limits
Trial material availability
Test duration
Required service report
AMC frequency / coverage
Response time expectation
Excluded consumables / parts
[Deliverables] Dimensional report | Wear analysis | Root cause analysis | Trial run | Operator training | Maintenance plan | Spare parts recommendation
> Acceptance criteria and follow-up support`),
    section("t01", "T01 Machine baseline and service history", `
OEM / model / serial number
Screw diameter and L/D
Do/Di and centre distance
Motor power and rated speed
Gearbox model and ratio
Rated torque per shaft
Actual throughput and recipe
Operating speed and torque trend
Operating temperature and pressure
Total running hours
Last overhaul date
Previous repair details
OEM drawings and manuals available
Critical spare inventory`, { optional: true }),
    section("t02", "T02 Fault diagnosis and event history", `
Fault onset date and time
Operating state at onset
Alarm codes and event log reference
Frequency and duration of fault
Last known normal operating condition
Material or recipe changes
Torque / current trend before fault
Temperature and pressure trend
Vibration / noise location
Oil leakage or contamination
Previous troubleshooting and findings
Photos / videos / log file references
Production loss and downtime
Suspected cause (if known)`, { optional: true }),
    section("t03", "T03 Screw, barrel and shaft condition survey", `
Screw element original and measured OD
Root diameter and flight wear
Inter-screw clearance and measurement method
Screw-to-barrel clearance and method
Barrel bore readings by zone
Barrel liner cracks / corrosion
Spline fit and tooth wear
Shaft straightness and runout
Shaft crack / fracture location
Adapter stud and thread condition
Element seizure or removal difficulty
Material grade and hardness records
Inspection tools and calibration
Required replacement quantities`, { optional: true }),
    section("t04", "T04 Gearbox, drive and lubrication survey", `
Gearbox oil grade and service interval
Oil level / temperature / pressure
Oil analysis and particle count
Bearing temperature and vibration
Gear tooth condition / backlash
Coupling type and alignment readings
Motor insulation / current readings
Drive fault history
Lubrication pump and filter condition
Cooling circuit condition
Seal and leakage condition
OEM service limits
Required repair or replacement scope`, { optional: true }),
    section("t05", "T05 Electrical, controls and auxiliary systems", `
PLC / HMI / VFD make and model
Program backup availability
Alarm history and I/O faults
Heater resistance and insulation
Thermocouple / pressure sensor calibration
Cooling circuit flow and blockage
Feeder calibration and accuracy
Vacuum pump and vent stuffer condition
Melt pump / screen changer condition
Pelletizer and downstream condition
Safety circuit and guarding condition
Required electrical upgrades`, { optional: true }),
    section("t06", "T06 Refurbishment scope and inspection plan", `
Components to dismantle
Cleaning / decontamination requirements
Dimensional inspection scope
NDT method and acceptance standard
Material / hardness verification
Liner replacement or housing repair
Shaft repair feasibility assessment
Replacement material preferences
Customer approval hold points
Trial assembly and fitment requirements
Reassembly and alignment criteria
Lubrication and consumables scope
Disposal / return of removed parts
Workshop or on-site repair preference`, { optional: true }),
    section("t07", "T07 Site readiness and safe work coordination", `
Shutdown start and duration
Site induction and permits
Isolation / lockout responsibility
Residual pressure and temperature controls
Chemical residue / SDS availability
Lifting plan and crane capacity
Access and working space
Electrical and utility isolation
Customer maintenance personnel
Special PPE and hazardous area rules
Emergency contact and escalation
Travel / accommodation arrangements
Customer supplied tools and consumables`, { optional: true }),
    section("t08", "T08 Recommissioning, acceptance and AMC", `
No-load test requirements
Loaded trial recipe and duration
Vibration / noise acceptance limits
Temperature and pressure acceptance limits
Throughput and quality acceptance criteria
Leak and safety interlock checks
Baseline measurements after service
Service report and photo evidence
Training requirements
Preventive maintenance interval
AMC visit frequency
Response time and coverage expectations
Excluded consumables / spares
Warranty and follow-up requirements`, { optional: true }),
    section("s07", "07 Commercial & delivery requirements", COMMERCIAL),
    section("s08", "08 Supporting documents & confirmation", SUPPORT),
  ],
};

const PROCESS_RD: RequirementFormDef = {
  type: "process_rd",
  code: "TE-QF-005",
  revision: "00",
  title: "Process Development Requirements",
  sections: [
    section("s01", "01 Customer & company information", CUSTOMER),
    section("s02", "02 Project objectives & confidentiality", `
Project title
Application / end product
Current process / technology
Technical problem
Target outcome
Development stage
Target commercial capacity (kg/hr)
Target completion date
IP ownership / NDA requirements
[Project type] Feasibility study | Laboratory trial | Pilot trial | Process optimization | Scale-up | New formulation | Technology development
> Research objectives, constraints and success criteria`),
    section("s03", "03 Feedstock & formulation", `
Material identity / grade
Supplier / batch
Feed form / particle size
Bulk density (g/L)
Moisture / volatile content (%)
Melting / softening temperature (C)
Decomposition temperature (C)
Viscosity / MFR and test conditions
Composition / filler loading (%)
Additives / catalysts
Corrosive / abrasive constituents
Sample quantity available (kg)
> Formulation ranges and material variability`),
    section("s04", "04 Process conditions & equipment", `
Existing equipment / screw diameter
L/D and screw configuration
Feed rate range (kg/hr)
Screw speed range (rpm)
Temperature profile (C)
Pressure range (bar)
Torque / power limits
Residence time target
Vacuum target and pressure reference
Atmosphere / inert gas requirement
Cooling / quenching method
Discharge form
[Process steps] Mixing | Compounding | Drying | Devolatilization | Reactive extrusion | Pelletizing | Filtration
> Process flow, constraints and proposed experimental variables`),
    section("s05", "05 Experimental plan & measurement", `
Baseline process / reference sample
Independent variables and ranges
Controlled variables
Number of trials / replicates
Sample size per trial
Sampling frequency
Analytical methods
Measurement accuracy / detection limit
Target moisture / volatile content (%)
Target product properties
Acceptance thresholds
Data recording requirements
> Trial matrix, test methods and evaluation criteria`),
    section("s06", "06 Safety, samples & waste handling", `
SDS availability / revision
Hazard classification
Flash point / ignition risks
Thermal decomposition products
Dust / vapour / emission hazards
Required ventilation / containment
PPE and handling requirements
Sample transport / storage conditions
Waste disposal responsibility
Emergency procedures
[] SDS attached | Risk assessment required | Inerting required | Special containment required | Sample return requested
> Safety restrictions; trials subject to prior risk review`),
    section("s07", "07 Scale-up & deliverables", `
Pilot throughput target (kg/hr)
Commercial throughput target (kg/hr)
Mass / energy balance requirements
Specific energy target (kWh/kg)
Yield / recovery target (%)
Product quality test method
Scale-up constraints
Required technical report
Required process drawings
Ownership / permitted use of results
[Deliverables] Trial report | Process recommendation | Equipment specification | Scale-up study | Commercial proposal | Sample analysis | Customer witness trial
> Deliverables, milestones and decision criteria`),
    section("t01", "T01 Research objectives and success criteria", `
Problem statement and current baseline
Target product / process performance
Primary response variables
Secondary response variables
Target moisture and test method
Target throughput (kg/h)
Target yield and purity
Target energy consumption
Acceptable quality variation
Current technology and limitations
Technical readiness / development stage
Project constraints and priorities
Go / no-go decision criteria`, { optional: true }),
    section("t02", "T02 Feedstock physical and chemical characterization", `
Material identity and supplier
Composition and mass fractions
Feed form and particle size distribution
Bulk and true density
Initial moisture and variability
Free versus bound moisture evidence
Melting / softening range and method
Glass transition temperature
Thermal decomposition onset and method
Viscosity versus temperature and shear
Volatile constituents and boiling range
Solubility / chemical compatibility
Abrasiveness / corrosivity
Batch variability and storage stability
TDS / SDS / analytical report references`, { optional: true }),
    section("t03", "T03 Mass balance, thermal and devolatilization requirements", `
Feed rate range (kg/h)
Initial and target moisture (wet/dry basis)
Other volatile content and target
Expected vapor generation (kg/h)
Feed and discharge temperature
Maximum allowable material temperature
Residence time limits
Heat capacity / latent heat data
Required absolute vacuum (mbar)
Condensation temperature / recovery requirements
Off-gas composition and treatment
Product discharge form
Expected losses / by-products
Mass balance closure criterion`, { optional: true }),
    section("t04", "T04 Pilot equipment and process configuration", `
Existing equipment and capacity
Screw diameter and L/D preference
Screw configuration and mixing needs
Feeding method and preconditioning
Zone temperature ranges
Screw speed and torque range
Pressure limits and sensor locations
Atmospheric and vacuum vent stages
Vent entrainment / foaming tendency
Vacuum system and condenser scope
Cooling and solidification method
Sampling locations
Instrumentation and data logging
Cleaning and changeover requirements`, { optional: true }),
    section("t05", "T05 Experimental design and trial matrix", `
Control / baseline run conditions
Independent variables and ranges
Fixed parameters
Number of runs and replicates
Sample quantity per run (kg)
Steady-state definition
Sampling frequency
Measurement methods and detection limits
Calibration / reference standards
Data recording interval
Uncertainty and repeatability targets
Trial stop criteria
Deviation recording and approval
Statistical analysis requirements`, { optional: true }),
    section("t06", "T06 Product characterization and validation", `
Moisture method and detection limit
Volatile / residual solvent method
Particle / pellet / flake dimensions
Bulk density target
Rheology / MFR test conditions
Chemical purity / composition limits
Color / appearance criteria
Mechanical property tests
Thermal property tests
Storage stability protocol
Sample retention quantity
Independent laboratory requirements
Acceptance thresholds and reporting`, { optional: true }),
    section("t07", "T07 Process safety and environmental review", `
SDS and hazard classification
Flash point / autoignition data
Dust explosibility data if applicable
Toxic or flammable vapor constituents
Thermal runaway / decomposition concerns
Incompatible materials
Required containment and ventilation
Inerting requirements if applicable
Pressure relief and interlock requirements
Off-gas capture and treatment
Waste classification and disposal
Sample shipping restrictions
Emergency shutdown criteria
Required site safety approvals`, { optional: true }),
    section("t08", "T08 Scale-up and industrial feasibility", `
Pilot capacity (kg/h)
Target industrial capacity (kg/h)
Operating hours and annual production
Scale-up basis / similarity criteria
Residence time distribution data
Specific energy and torque data
Heat transfer and cooling constraints
Vapor removal capacity
Feed variability and turndown
Parallel line / redundancy requirements
Utility consumption targets
Product handling and storage
CAPEX / OPEX constraints
Scale-up validation milestones`, { optional: true }),
    section("t09", "T09 Deliverables, IP and project governance", `
NDA requirement and parties
Background IP ownership
Trial data ownership and access
New IP / invention ownership expectations
Sample return or disposal instructions
Required feasibility report content
Raw data and analytical report format
Process flow diagram / mass balance scope
Pilot trial report and recommendations
Industrial design package expectations
Review and approval milestones
Customer technical decision maker
Target project completion date
Commercialization and licensing expectations`, { optional: true }),
    section("s08", "08 Commercial & delivery requirements", COMMERCIAL),
    section("s09", "09 Supporting documents & confirmation", SUPPORT),
  ],
};

/**
 * Answers are stored flat per form, so a field id must be unique across the WHOLE form, not only
 * inside its section. A repeated id gets a numeric suffix in form order (first one keeps its id).
 */
function uniqueAcrossForm(def: RequirementFormDef): RequirementFormDef {
  const seen = new Set<string>();
  for (const sec of def.sections) {
    for (const field of sec.fields) {
      let id = field.id;
      for (let n = 2; seen.has(id); n += 1) id = `${field.id}-${n}`;
      field.id = id;
      seen.add(id);
    }
  }
  return def;
}

export const REQUIREMENT_FORMS: Record<RequirementType, RequirementFormDef> = {
  machinery: uniqueAcrossForm(MACHINERY),
  spares: uniqueAcrossForm(SPARES),
  process_rd: uniqueAcrossForm(PROCESS_RD),
  service: uniqueAcrossForm(SERVICE),
};

export const REQUIREMENT_FORM_DISCLAIMER =
  "Requirements are subject to engineering verification, feasibility and mutually agreed acceptance criteria. This form is not a binding offer. Customer technical information will be handled confidentially. Typed confirmation is not a certificate-based digital signature.";

/** Answer value shapes: text/textarea/yesno string, checks string[], table string[][]; repeatable blocks under "@<sectionId>". */
export type AnswerValue = string | string[] | string[][];
export type TypeAnswers = Record<string, AnswerValue | Array<Record<string, AnswerValue>>>;
export type RequirementAnswers = Partial<Record<RequirementType, TypeAnswers>>;

export const MAX_TEXT = 1000;
export const MAX_TEXTAREA = 10000;
export const MAX_REPEAT_BLOCKS = 50;
export const MAX_ANSWERS_BYTES = 200_000;
const YESNO = ["", "Yes", "No", "N/A"];

function validateValue(field: FormField, value: unknown): AnswerValue | null {
  switch (field.kind) {
    case "heading":
      return null;
    case "text":
      return typeof value === "string" && value.length <= MAX_TEXT ? value : null;
    case "textarea":
      return typeof value === "string" && value.length <= MAX_TEXTAREA ? value : null;
    case "yesno":
      return typeof value === "string" && YESNO.includes(value) ? value : null;
    case "checks":
      return Array.isArray(value) &&
        value.length <= field.options.length &&
        value.every((v) => typeof v === "string" && field.options.includes(v))
        ? (value as string[])
        : null;
    case "table":
      return Array.isArray(value) &&
        value.length <= field.rows &&
        value.every((row) => Array.isArray(row) && row.length <= field.columns.length && row.every((c) => typeof c === "string" && c.length <= 500))
        ? (value as string[][])
        : null;
  }
}

export type ValidationResult = { ok: true; value: RequirementAnswers } | { ok: false; error: string };

/**
 * Validates answers against the form definitions of `allowedTypes` only. Unknown types, section
 * blocks, field ids or malformed values are rejected (not silently dropped).
 */
export function validateRequirementAnswers(allowedTypes: readonly RequirementType[], input: unknown): ValidationResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { ok: false, error: "Answers must be an object." };
  if (JSON.stringify(input).length > MAX_ANSWERS_BYTES) return { ok: false, error: "The answers are too large." };
  const out: RequirementAnswers = {};
  for (const [type, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!isRequirementType(type) || !allowedTypes.includes(type)) return { ok: false, error: `Unknown form: ${type}.` };
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: false, error: `Invalid answers for ${type}.` };
    const def = REQUIREMENT_FORMS[type];
    const byId = new Map<string, FormField>();
    const bySection = new Map<string, FormSection>();
    for (const s of def.sections) {
      bySection.set(s.id, s);
      for (const f of s.fields) if (f.kind !== "heading") byId.set(f.id, f);
    }
    const typed: TypeAnswers = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (key.startsWith("@")) {
        const sec = bySection.get(key.slice(1));
        if (!sec || !sec.repeatable) return { ok: false, error: `Unknown section ${key}.` };
        if (!Array.isArray(value) || value.length > MAX_REPEAT_BLOCKS) return { ok: false, error: `Invalid blocks for ${key}.` };
        const blocks: Array<Record<string, AnswerValue>> = [];
        for (const block of value) {
          if (typeof block !== "object" || block === null || Array.isArray(block)) return { ok: false, error: `Invalid block in ${key}.` };
          const cleaned: Record<string, AnswerValue> = {};
          for (const [fid, fv] of Object.entries(block as Record<string, unknown>)) {
            const field = sec.fields.find((f) => f.id === fid);
            const v = field ? validateValue(field, fv) : null;
            if (v === null) return { ok: false, error: `Invalid value for ${fid}.` };
            cleaned[fid] = v;
          }
          blocks.push(cleaned);
        }
        typed[key] = blocks;
        continue;
      }
      const field = byId.get(key);
      const v = field ? validateValue(field, value) : null;
      if (v === null) return { ok: false, error: `Invalid value for ${key}.` };
      typed[key] = v;
    }
    out[type] = typed;
  }
  return { ok: true, value: out };
}

export type FormPrefillSource = {
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  country: string;
};

/**
 * SPEC-0004-ADD-004: the questions whose answer differs between `base` (what the screen last
 * loaded or saved) and `next` (what is on screen now). A repeatable section ("@id") counts as one
 * answer. Types with no change are left out, so the result can be sent as a partial save.
 */
export function changedAnswers(base: RequirementAnswers, next: RequirementAnswers): RequirementAnswers {
  const out: RequirementAnswers = {};
  for (const [type, answers] of Object.entries(next) as Array<[RequirementType, TypeAnswers | undefined]>) {
    if (!answers) continue;
    const before = base[type] ?? {};
    const changed: TypeAnswers = {};
    for (const [key, value] of Object.entries(answers)) {
      if (JSON.stringify(before[key]) !== JSON.stringify(value)) changed[key] = value;
    }
    if (Object.keys(changed).length > 0) out[type] = changed;
  }
  return out;
}

/** SPEC-0004-ADD-004: apply a partial save question by question; answers not sent are kept. */
export function mergeAnswers(stored: RequirementAnswers, incoming: RequirementAnswers): RequirementAnswers {
  const out: RequirementAnswers = { ...stored };
  for (const [type, answers] of Object.entries(incoming) as Array<[RequirementType, TypeAnswers | undefined]>) {
    if (!answers) continue;
    out[type] = { ...(stored[type] ?? {}), ...answers };
  }
  return out;
}

/** Section 01 pre-fill from the lead and its company. Answers stay editable; nothing is written back. */
export function prefillAnswers(type: RequirementType, source: FormPrefillSource): TypeAnswers {
  const def = REQUIREMENT_FORMS[type];
  const first = def.sections[0];
  const out: TypeAnswers = {};
  if (!first) return out;
  const map: Record<string, string> = {
    "company-name": source.companyName,
    "contact-person-designation": source.contactName,
    "contact-person": source.contactName,
    email: source.email,
    "phone-whatsapp": source.phone,
    website: source.website,
    "address-and-country": [source.address, source.country].filter(Boolean).join(", "),
    "company-address": source.address,
    country: source.country,
  };
  for (const f of first.fields) {
    if (f.kind === "text" && map[f.id]) out[f.id] = map[f.id] as string;
  }
  return out;
}

/**
 * SPEC-0004-ADD-003: requirements by emailed fillable PDF. The PDF carries one form field per
 * question (named after the field id) and 3 copies of each repeatable section.
 */
export const REQUIREMENT_PDF_REPEAT_COPIES = 3;
export const REQUIREMENT_PDF_MAX_BYTES = 10 * 1024 * 1024;

/** new = the question is empty now; same = already this answer; different = already answered differently. */
export type RequirementPdfRowState = "new" | "same" | "different";

export type RequirementPdfRow = {
  type: RequirementType;
  section: string;
  label: string;
  current: string;
  incoming: string;
  state: RequirementPdfRowState;
};

export type RequirementPdfPreview = {
  fileName: string;
  rows: RequirementPdfRow[];
  counts: Record<RequirementPdfRowState, number>;
  /** Field names in the PDF that do not match a question of this form revision. */
  unknownFields: string[];
  /** Answers found but not usable (too long, not an allowed choice). */
  skipped: Array<{ label: string; reason: string }>;
  /** Forms answered in the PDF that are not ticked on the lead (their answers are not applied). */
  ignoredTypes: RequirementType[];
  warnings: string[];
  /** This exact file is already in the lead's Documents (review 2026-12-23): applying it again updates the answers but does not store a second copy. */
  alreadyUploaded?: { fileName: string; uploadedAt: string } | null;
};
