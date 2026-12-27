# Quotations: admin guide

For Admins and Super Admins who approve quotations, and for the Super Admin who keeps the masters. Preparing a quotation is covered in [USER_GUIDE.md](USER_GUIDE.md).

## 1. Who can do what

| Action | Sales | Admin | Super Admin |
|---|---|---|---|
| Prepare, edit, submit, Re-Quote, mark as sent, record the answer | Their own leads | Leads in their entities | All |
| Approve or return | No | Yes, but not their own submission | Yes, but not their own submission |
| Correct a closed lead's deal value | No | Yes | Yes |
| Reopen a Won or Lost lead | No | No | Yes |
| Edit quotation masters, bank details, signatories | No | No | Yes |

Someone other than the submitter always approves:
- Sales → any Admin or Super Admin
- Admin → another Admin, or a Super Admin
- Super Admin → an Admin, or another Super Admin

The server checks all of this on every request, inside the entity the user works in.

## 2. Approving

**Quotations → Awaiting Approval** lists what is waiting for you. The dashboard shows the same count. Open a quotation:
- **Return**: write what needs changing. The draft goes back to the preparer with your comment.
- **Approve and Issue**: the server runs every check again and works out the totals itself. It then:
  1. gives the next number in the entity's series;
  2. prints the PDF and saves it once on the lead, with a checksum;
  3. marks the previous revision as Superseded;
  4. moves the lead to Quotation Released.

If printing fails, the quotation stays in Awaiting Approval and you can try again. A number that was already given is kept and used for the retry.

**What blocks approval:**
- a part with no model, or a line with no rate;
- an Unconfirmed machine model or linked product, or a bought-in line with no make;
- masters still marked Unconfirmed, or placeholder bank details;
- no signatory chosen;
- the customer's address or state missing (needed for tax).

## 3. Cost and margin

Admins and Super Admins see a **Cost & margin** panel on the Price step, on Review and on the issued quotation. It is worked out by the server from the linked products, frozen at Submit, and never printed. Charges are left out and currencies are never converted; missing costs are listed.

## 4. Currencies and exchange rates

Each company keeps its accounts in its own currency (AED for the UAE company, INR for India). A quotation can also go out in any currency that has a rate under **Masters → Exchange Rates**.

- **Rates** read "1 USD = 3.6725 AED". Only a Super Admin adds, changes or deactivates them; Admins can read them. Every change is kept in the history.
- A quotation takes the rate when it starts or changes currency. The preparer can type a different rate for that quotation only.
- The rate is fixed when the quotation is approved. A later change in Masters never touches an issued quotation. On a Re-Quote draft, **Use Current Masters** also moves a Masters rate to the current one (a typed rate stays).
- **Cost & margin** uses a product's cost in the quotation's currency when it has one, otherwise converts its AED or INR cost, and also shows price, cost and profit in AED or INR.
- The dashboard's open quoted value and the pipeline report are also given in the company's own currency, at each quotation's fixed rate. A deal Won in another currency also stores its value in the company's own currency (not shown on screen yet).
- A foreign-currency quotation with no rate can't be submitted.
- Bank details are still one account per company. If customers should pay a USD account, add those details to the bank master text for now.

## 5. Masters (Super Admin)

Under **Masters**, each entity (Testron Engineering India and Testron Engineering FZC LLC) has its own:
- company and letterhead;
- bank details;
- signatories;
- tax;
- clauses and terms;
- commercial terms and charges;
- the rule tables;
- the materials (CHG-000074);
- the Incoterms (CHG-000077).

**What each master changes and where you see it** (CHG-000079). Masters → Quotations groups them under three headings; each master's card shows the same "Used in" line.

| Group | Master | What it sets | Where you see it |
|---|---|---|---|
| Printed on the quotation | Company and letterhead | Legal name, registration, address, profile texts | Printed letterhead, footer and company profile pages |
| | Bank details | The payment account | Printed terms page; approval is blocked while the required details are missing |
| | Signatories | Who signs | Signatory choice in the wizard; printed sign-off |
| | Clauses and terms | Standard texts, terms and conditions | Printed offer note and terms and conditions pages |
| Prices and terms | Commercial terms and charges | Validity, delivery, payment, warranty, charges | Starting values of a new quotation; wizard Price step; printed price page |
| | Tax | GST / VAT and export wording | Wizard Price step totals; printed price page |
| | Incoterms | Incoterm list, meanings, who pays, defaults | Wizard Terms step (Incoterm card); printed terms page; freight and insurance lines |
| How the wizard suggests | Suggestion rules | Model, BOM, polymer and barrel rules | Wizard Inputs, BOM and Drawing steps |
| | Materials | Material lists by type | BOM material dropdowns; the polymer table in Suggestion rules |
| Retired (hidden; **Show retired masters**) | Machine models, Component makes | — | Only quotations issued before they moved to the Catalogue |

Only a printed master that is set up and **Unconfirmed** blocks approval; the screen names those. Suggestion rules and Materials never block approval. A master never set up uses the built-in values and is listed separately. The raw rule tables (JSON) are folded under **Advanced**; the polymer table above them is the normal way to edit.

The other Masters tabs: **Lists** (dropdowns on companies, leads and the catalogue), **Countries** (the fixed country list and which office handles each), **Products** (product fields), **Exchange Rates** (quotation currencies).

**Materials.** The Materials master lists what BOM lines can be made of, by type: screw elements, barrels, screw shafts, bodies and frames, dies and heads, heaters, seals, pelletizer knives and bearings (CHG-000081). **Add Type** adds your own type (for example Gaskets); a hand-added BOM line can pick any type with materials, and then a material of it. An empty row is dropped on save; a row with a name but no type is refused. While a version is Unconfirmed, the card shows what was added or removed since the last confirmed one. **Copy materials from <other company>** copies that company's last confirmed list (asks first if this list is not empty); save to keep it. Left empty, quotations use the built-in lists; **Start from the built-in lists** fills them in to edit. Untick **In use** to retire a material: quotations already made keep it, and new BOM lines stop offering it. A type can't have every material retired (remove them all to go back to the built-in list). In **Suggestion rules**, the table of materials to be processed now shows the screw and barrel material by name, chosen from the Materials master. A material that table uses can't be retired until the table is changed, and the table can't name a material that isn't in use. New drafts take the lists when they start; an open draft picks up later changes with **Use Current Masters**.

**Barrel rules.** The rule tables (Suggestion rules) can hold the barrel rules: BL, the lengths in D allowed for the feed, middle and last barrel; HPB, heaters per barrel by length; HW, watts per heater; and DHW, the die adapter and die head heater watts. Left out, new quotations use: feed 4D or 6D (cooling only), middle 1D, 4D or 6D, last 2D or 4D, heaters 0, 2, 4 and 6 for 1D, 2D, 4D and 6D, at 250 W each. Die heaters are added to the total heating only once DHW is set, for example `"DHW": {"adapter": 500, "head": 1000}`.

**Other barrel types (CHG-000082).** Under Suggestion rules, **Other barrel types** adds your own barrel types next to the built-in Closed, Atmospheric vent, Side feed and Vacuum vent. Each row has the name shown in the barrel builder and drawing, the BOM line name, and the built-in type it **counts and draws like**. For example, "Closed with liner" counts and draws like Closed, gets its own BOM line "Lined closed barrel", and its name appears as the barrel's opening on the drawing. A type that draws like Side feed counts as a side feed, and one that draws like Vacuum vent counts as vacuum venting. The built-in names and Feed can't be reused, and a name can be listed only once. Own types are offered only in quotations that use the barrel length rules. New drafts take the list when they start; an open draft picks up changes with **Use Current Masters**. Untick **In use** to retire a type: drafts that already use it keep it.

**Incoterms.** The Incoterms master lists the Incoterms a quotation can use: code, name, what it means (printed on the offer), what the place is (for example Port of loading), and who pays main freight and insurance. It also sets the default Incoterm and place for machinery and spares, and for service and process development. Left empty, quotations use the eleven Incoterms® 2020 rules; India machinery and spares then start at FOB – Nhava Sheva Mumbai and UAE ones with none. Click **Start from the built-in list** to edit them. In the charges master, set each charge's **Cost type** so freight and insurance follow the Incoterm.

Products, machine models, makes and product categories are kept under **Catalogue**: see [the catalogue guide](../SPEC-0012-products/CATALOGUE_GUIDE.md).

- Every save makes a new version, marked **Unconfirmed**. Click **Confirm** once the content is right. Quotations can't be approved while a master they use is Unconfirmed.
- Issued quotations never change when a master changes. A Re-Quote revision keeps the earlier versions until someone clicks **Use Current Masters**.
- The values seeded from the POC (rule limits, bank details, terms) are samples. Replace them with Testron's real values before the first real approval.
- **Numbering** (under Masters, per entity) sets the quotation number format. Numbers already given never change.

## 6. Closed leads and reopening

Won and Lost leads are closed. Notes and file uploads still work. Everything else is refused, including for Super Admins, until the lead is reopened.

To reopen: open the lead, click **More**, then **Reopen Lead…**, and give a reason. The lead goes back to the stage it had before it closed:
- **Closed by the customer's answer:** the lead goes back to Quotation Released. The quotation is released again, so its answer can be recorded again.
- **Lost through Update Status:** the lead goes back to the stage it was at before it was marked Lost.

The deal value is cleared. The activity log keeps what it was.

## 7. The old quotation backend

The earlier quotation endpoints (`/api/quotations/...` and `/api/quotation-sheets/...`) have been removed. Their database tables are kept unchanged, read only, as history. Products are now managed under **Catalogue** by Admins and Super Admins.
