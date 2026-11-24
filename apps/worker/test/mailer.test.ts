import test from "node:test";
import assert from "node:assert/strict";
import { sendEmail } from "../src/services/mailer.js";

test("Mailer: dispatches test email via Ethereal SMTP with preview URL", async () => {
  const result = await sendEmail({
    to: "test-receiver@ethereal.email",
    subject: "Automated Worker Verification",
    body: "<h1>Worker Dispatch Test</h1><p>Testing Ethereal SMTP integration.</p>",
  });

  assert.ok(result.messageId, "Expected messageId from SMTP dispatch");
  assert.ok(result.previewUrl, "Expected Ethereal preview URL");
  assert.match(
    result.previewUrl as string,
    /^https:\/\/ethereal\.email\/message\//,
    "Expected URL matching Ethereal preview format"
  );
  assert.ok(result.accepted.length > 0, "Recipient should be accepted");
});
