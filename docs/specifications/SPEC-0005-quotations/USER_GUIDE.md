# Quotations: user guide

For everyone who prepares quotations (Sales, Admin and Super Admin). Approvers also read [ADMIN_GUIDE.md](ADMIN_GUIDE.md).

## 1. Get the lead ready

1. On the lead, choose the requirement forms and collect the answers. You can send the customer the online link, email the fillable PDF, or type the answers yourself. You can also leave them empty, because nothing is required before quoting.
2. Use **Update Status** to move the lead to **Quotation**. The requirement is now saved as it is and can no longer be changed on the lead. Any open customer link is closed.

## 2. Start the quotation

- On the lead, click **Create Quotation**, or
- go to **Quotations**, click **New Quotation** and pick the lead from the **Ready to Quote** list.

Untick any parts you don't need (Machinery, Spares, Service, R&D), then click **Start Quotation**. One quotation covers every part of the lead.

**Currency.** When the company has other currencies set up (for example USD for the UAE company), choose the quotation's currency here. It starts in the company's own currency (AED or INR) otherwise. You can change it later.

## 3. Fill in the wizard

The steps run along the top. The A4 preview on the right shows the PDF as it will print. On a phone, the preview has its own tab.

| Step | What you do |
|---|---|
| Requirement & Parts | Check the saved answers and the parts |
| Customer & Letter | Reference, subject, validity and currency. Customer details come from the company record |
| Inputs & Model | Key figures for each part; pick a catalogue machine model (the lead's industry first) |
| Scope of Supply | Who supplies each item: Testron, the customer, or not needed |
| Bill of Materials | Check the lines; add products from the catalogue; reapply or take out the model |
| Drawing | Machinery only |
| Sections | The specification and technical text |
| Pages | Which pages to print |
| Price | One set price, by group, or line by line; extra charges; discount; tax preview |
| Terms | Delivery, payment, warranty; the **Incoterm** from the list in Masters, with its place. Choosing one prints what it means on the offer and sets freight and insurance on the Price step to Included or By customer (you can still change them). UAE goods quotations start with no Incoterm: Review reminds you to pick one |
| Review | What is still missing, then **Submit for Approval** |

**Saving.** Everything saves as you type. If you leave the wizard, the draft stays. Your own draft opens again where you left it. When someone else changed it last (an Admin's edit or a return for changes), or it has not been changed for more than 7 days, opening it asks first: the message says when, and by whom if not you. Choose **Continue**, or choose **Start Over** to rebuild it from the lead's saved requirement; Start Over is also in the header (CHG-000089). Only looking through the steps does not count as a change. **Discard Draft** removes it, after you confirm.

**Two people editing at once.** If someone else saved the same draft first, your screen stops saving and asks you to reload. Nothing is overwritten.

**Machine models.** **Use this model** fills the part's name, summary, specification and BOM. Lines you change are marked "Changed from model"; lines you took out can be added back. If the model has a newer version, **Reapply** shows what will change first. See [the catalogue guide](../SPEC-0012-products/CATALOGUE_GUIDE.md).

**Which BOM group an added product goes in.** Above the item list on **Bill of Materials**, **Add to** picks the group: any of the part's groups (for example Extruder), or **Additional items** (the default). Each product you added also has a group dropdown on its line, so you can move it later. A product put in a group the scope preset leaves out stays supplied. If prices are per group, check the group prices on **Price** after moving a product.

**Barrels.** Pick the L/D from the list, or **Custom…** to type your own (a whole number from 16 to 80). The barrels are suggested from it: all 4D where possible, otherwise the fewest other lengths that make it up. The **Barrels** card just below the inputs (and again on **Drawing**) shows them to scale; each barrel has a type and a length (only the lengths its position allows), and **Add Barrel** / **Remove Barrel** change the count. The total shows how many D you have against the L/D. Until it matches, and while a barrel has a length its position doesn't allow, the quotation can't be submitted. Heaters follow the lengths (4D: 4 heaters, 2D: 2, 6D: 6, 1D: none; the feed barrel is never heated). If you change the L/D after editing the barrels, the suggested layout is used again and Review tells you.

**The customer's currency.** When the requirement form names a currency, New Quotation chooses it for you if the company has a rate for it; otherwise it says which rate to add.

**Expired offers.** An offer past its validity date no longer counts in the open quoted value; the dashboard shows it as "Expired, no answer". To record the customer's approval on it, tick the confirmation in the answer dialog.

**Another currency.** On **Customer & Letter**, click **Change** next to the currency. Pick the currency. The exchange rate comes from Masters; click **Set for this quotation** to use a different rate on this quotation only. Leave **Convert every amount on this quotation** ticked: line rates, group and set prices, extra charges and packing/transport amounts are converted at the new rate in the same save, and lines linked to a product take the product's own rate in that currency when it has one. A currency that is not set up in Masters can still be used by typing a rate for this quotation. Currencies without 2 decimals (such as JPY, KWD, OMR) cannot be used for quotations. The PDF shows only the quotation's currency; the rate is never printed. The Price step shows the rate and the total in the company's own currency.

## 4. Submit for approval

On **Review**, fix every item in the to-do list. An Unconfirmed model or product, or a bought-in line with no make, stays on the list until an Admin fixes it in the catalogue. **Submit for Approval** stays off until the list is clear. After you submit, the draft is locked.

The approver either:
- **returns** it with a comment, which you see at the top of the draft; or
- **approves** it. The quotation is then numbered, the PDF is made and saved on the lead, and the lead moves to **Quotation Released**.

You can't approve your own submission.

## 5. After it is issued

Open the quotation from the lead or from **Quotations**:
- **Open PDF** shows the issued file. Every revision's PDF is also listed on the lead.
- **Mark as Sent** records the date and how you sent it (email, WhatsApp, by hand, courier).
- An **Expired** badge appears after the valid-until date. You can still record the customer's answer, or re-quote.

## 6. Record the customer's answer

Click **Customer's Answer** and choose one:

| Answer | What happens |
|---|---|
| **Approved** | Enter the deal value. It is filled in with the total before tax. The lead is **Won** |
| **Declined** | Choose the lost reason. The lead is **Lost** |
| **Re-Quote** | Choose why (price, scope, technical, delivery terms, validity, other), add a reason, and tick whether the customer's requirement changed. A new revision opens as a copy, and the lead goes back to **Quotation** |

If the customer accepts only some parts, choose **Re-Quote** and remove the parts they don't want.

## 7. Revisions

- A Re-Quote keeps the same quotation number. Rev 1, Rev 2 and so on are added, and every earlier PDF is kept unchanged.
- From Rev 1, **Review** lists what changed since the last issued revision. Write a short **Summary for the customer**, or use **Suggest from the changes**. The PDF adds a Revision History page.
- A revision keeps the master versions (terms, makes, letterhead and so on) of the revision before it, so a later change in Masters doesn't show up as a change for the customer. **Use Current Masters** switches to the latest versions.
- Every draft, Rev 0 too, keeps its own copy of the suggestion rules and materials from when it started (CHG-000086). When a master it uses changes, a yellow banner above the steps says which: Suggestion rules, Materials, a pinned page master such as Company and letterhead, or the exchange rate. **Use Current Masters** on the banner, or on the Review step, brings them in. Lines you edited yourself stay as you set them.
- On the Price step, **Show only missing rates (N)** lists every row still without a rate, from all parts, in one list (CHG-000089). Rows stay in the list while you type; **Enter** moves to the next one still empty. When all are entered, Enter or **Show all rows** goes back to the normal view.
- The step bar shows a yellow count on each step that has something blocking approval, and the total on Review (CHG-000088). On the Review step each item has a **Go to** link that opens the step where it is fixed, on the right part. Masters items (unconfirmed masters, placeholder bank details) link to Masters for Admins; other users see "An Admin fixes this in Masters."
- Under **Revisions**, tick two revisions to compare them.

## 8. Closed leads

A Won or Lost lead is closed. You can still add notes and files. Everything else is locked: contact, source, owner, follow-ups, requirement, company, and renaming or deleting files. Only a Super Admin can reopen it.
