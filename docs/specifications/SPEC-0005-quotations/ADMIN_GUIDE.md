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

## 4. Masters (Super Admin)

Under **Masters**, each entity (Testron Engineering India and Testron Engineering FZC LLC) has its own:
- company and letterhead;
- bank details;
- signatories;
- tax;
- clauses and terms;
- commercial terms and charges;
- the rule tables.

Products, machine models, makes and product categories are kept under **Catalogue**: see [the catalogue guide](../SPEC-0012-products/CATALOGUE_GUIDE.md).

- Every save makes a new version, marked **Unconfirmed**. Click **Confirm** once the content is right. Quotations can't be approved while a master they use is Unconfirmed.
- Issued quotations never change when a master changes. A Re-Quote revision keeps the earlier versions until someone clicks **Use Current Masters**.
- The values seeded from the POC (rule limits, bank details, terms) are samples. Replace them with Testron's real values before the first real approval.
- **Numbering** (under Masters, per entity) sets the quotation number format. Numbers already given never change.

## 5. Closed leads and reopening

Won and Lost leads are closed. Notes and file uploads still work. Everything else is refused, including for Super Admins, until the lead is reopened.

To reopen: open the lead, click **More**, then **Reopen Lead…**, and give a reason. The lead goes back to the stage it had before it closed:
- **Closed by the customer's answer:** the lead goes back to Quotation Released. The quotation is released again, so its answer can be recorded again.
- **Lost through Update Status:** the lead goes back to the stage it was at before it was marked Lost.

The deal value is cleared. The activity log keeps what it was.

## 6. The old quotation backend

The earlier quotation endpoints (`/api/quotations/...` and `/api/quotation-sheets/...`) have been removed. Their database tables are kept unchanged, read only, as history. Products are now managed under **Catalogue** by Admins and Super Admins.
