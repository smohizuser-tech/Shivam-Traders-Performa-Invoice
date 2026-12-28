# Shivam Traders Performa Invoice Generator

## Files
- `index.html` — page structure
- `styles.css` — application and A4 invoice styling
- `app.js` — dynamic rows, calculations, draft storage and PDF print action

Keep all three files in the same folder. Open `index.html` in a modern browser.

## GitHub Pages
Upload all three files to the root of a GitHub repository. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
okay
## PDF
Click **Download PDF** and choose **Save as PDF** in the browser print dialog. Select A4 paper and 100% scale if prompted. Disable browser headers and footers for a clean invoice.

## Storage
Saved drafts and seller/bank settings are stored in the current browser's local storage. They do not sync between browsers or devices. Use the same browser profile to reopen them.

## Calculation assumptions
- Each machine line: FOB USD × exchange rate × quantity.
- Freight is entered as a fixed INR amount.
- Customs duty is either the manual override or the entered percentage applied to machine total plus freight.
- Clearing / transport is entered as a fixed INR amount.
- For GST invoice type, CGST and SGST are calculated on the subtotal (machine total + freight + duty + clearing).
- For EPCG, CGST and SGST are omitted from the preview.
These are editable calculation assumptions, not a determination of the legally applicable tax/duty base. Confirm the correct treatment for each transaction before issuing an invoice.
