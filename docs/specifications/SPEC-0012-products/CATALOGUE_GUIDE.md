# Catalogue: guide

For Admins and Super Admins who keep the product list and the machine models. Using them in a quotation is covered in [the quotation user guide](../SPEC-0005-quotations/USER_GUIDE.md).

## 1. Who can do what

| Action | Sales | Admin | Super Admin |
|---|---|---|---|
| Pick products and models in a quotation | Yes, without costs | Yes | Yes |
| See costs and margins | No | Yes | Yes |
| Add, edit, confirm, deactivate products and models | No | Yes | Yes |
| Import products from CSV | No | Yes | Yes |
| Copy a product or model to the other entity | No | No | Yes |
| Define product fields, makes and categories (Masters) | No | No | Yes |

Each entity (Testron Engineering India and Testron Engineering FZC LLC) has its own catalogue. The server never sends costs to Sales.

## 2. Products (Catalogue → Products)

Each product has:
- **Source**: In house or Bought in. A bought-in product needs a **Make** before a quotation using it can be submitted.
- code, description, material, HSN / SAC, unit, make, model, category and assembly;
- **Cost and selling rate** per currency, with the margin worked out. Costs are typed by hand, also for in-house items. The AED (or INR) rate is enough: a USD quotation converts it at the quotation's exchange rate. Type a USD rate only when the USD price should be different from the converted one;
- the extra fields set up under **Masters → Products**;
- a **Confirmed** flag. A quotation with an Unconfirmed linked product can't be submitted.

**Changing a product.** Every cost change is kept under **Cost history**. Quotations already submitted keep the costs they had.

**Deactivate, don't delete.** An inactive product no longer shows in the picker. Quotations that used it don't change.

**CSV.** **Export CSV** downloads every product of the entity, with costs and extra fields. **Import CSV** checks every row first and lists any errors. Nothing is saved until every row is valid.

**Copy** (Super Admin) makes a copy in the other entity, as Unconfirmed.

## 3. Machine models (Catalogue → Machine Models)

Models are shown as cards, grouped by industry, with the number of BOM lines, the standard cost, the selling value and the margin. These figures are in the model's own currency and are never converted.

Open a model to edit:
- **Bill of Materials**: add products or free-text lines, in groups, with quantities. Mark a line **Optional** if it is usually offered as an extra; it starts unticked in a quotation.
- details and **Specification**: the name printed on the quotation, the summary rows ("Label: value", one per line) and the specification text;
- **History**: every change, by whom and when.

Any change to the content raises the model's version and marks it **Unconfirmed** again. Confirm it once it is right; a quotation using an Unconfirmed model can't be submitted.

**Save as New Model** keeps the original and saves your changes under a new code and name. **Copy** (Super Admin) copies the model to the other entity and links its lines to the products there with the same code. Models are deactivated, never deleted.

## 4. Masters for the catalogue (Super Admin)

Under **Masters**:
- **Products** tab: the extra product fields, their type and order;
- **Makes** and **Product categories** lists.

The old JSON masters for machine models and component makes are kept read only and no longer block approval.

## 5. In a quotation

- On **Inputs & Model**, the model cards show the lead's industry first; the model nearest the size worked out from the requirement is marked. **Use this model** fills the part's name, summary, specification and BOM.
- On **Bill of Materials**, lines changed from the model are marked. **Reapply** brings in a newer version of the model after showing what changes; lines you took out can be added back.
- Lines can be linked to a product. The **Cost & margin** panel (Admin and Super Admin only, never printed) is worked out by the server from the linked products and frozen when the quotation is submitted.
- The PDF's component makes table is built from the bought-in lines of the BOM.
