-- Optional SAC/HSN code per invoice line. Existing dental-service invoices
-- continue to display the default dental SAC in the UI when this is null.
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "sacCode" TEXT;
