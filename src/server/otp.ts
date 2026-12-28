import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { readDatabase, updateDatabase } from "@/server/repositories/jsonRepository";
import { sendEmail } from "@/server/email";

const hash = (reference: string, email: string, code: string) => createHash("sha256")
  .update(`${process.env.ADMIN_SESSION_SECRET}:${reference}:${email}:${code}`).digest("hex");
const normalize = (s: string) => String(s || "").trim().toLowerCase();

export async function requestManageOtp(referenceInput: string, emailInput: string) {
  const reference = String(referenceInput || "").trim().toUpperCase();
  const email = normalize(emailInput);
  if (!/^VEL-[A-Z0-9]{6,16}$/.test(reference) || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a valid booking reference and email.");
  if (!process.env.RESEND_API_KEY || !process.env.RESERVATION_FROM_EMAIL) throw new Error("Email verification is not configured. Please contact the restaurant.");
  const db = await readDatabase();
  const exists = db.reservations.some(r => r.id.toUpperCase() === reference && normalize(r.email) === email);
  if (!exists) return; // Do not reveal whether a reservation exists.
  const code = String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6,"0");
  await updateDatabase(data => {
    const existing=(data.otpChallenges||[]).find(c=>c.reference===reference&&c.email===email&&c.expiresAt>Date.now());
    if(existing&&existing.expiresAt>Date.now()+9*60_000)throw new Error("Please wait a minute before requesting another code.");
    data.otpChallenges = (data.otpChallenges || []).filter(c => c.expiresAt > Date.now() && !(c.reference === reference && c.email === email));
    data.otpChallenges.push({ reference, email, hash: hash(reference,email,code), expiresAt: Date.now() + 10 * 60_000, attempts: 0 });
  });
  const sent = await sendEmail(email, `Your Veloura verification code`, `<p>Your booking verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes. Do not share this code.</p>`);
  if (!sent) {
    await updateDatabase(data => { data.otpChallenges = (data.otpChallenges || []).filter(c => !(c.reference === reference && c.email === email)); });
    throw new Error("Verification email could not be delivered. Please contact the restaurant.");
  }
}

export async function verifyManageOtp(referenceInput: string, emailInput: string, codeInput: string) {
  const reference = String(referenceInput || "").trim().toUpperCase();
  const email = normalize(emailInput);
  const code = String(codeInput || "").trim();
  if (!/^\d{6}$/.test(code)) throw new Error("Enter the six-digit verification code.");
  return updateDatabase(data => {
    const challenge = (data.otpChallenges || []).find(c => c.reference === reference && c.email === email);
    if (!challenge || challenge.expiresAt < Date.now() || challenge.attempts >= 5) throw new Error("Invalid or expired verification code.");
    challenge.attempts++;
    const supplied = Buffer.from(hash(reference,email,code), "hex");
    const expected = Buffer.from(challenge.hash, "hex");
    if (!timingSafeEqual(supplied,expected)) return { verified: false };
    const reservation = data.reservations.find(r => r.id.toUpperCase() === reference && normalize(r.email) === email);
    if (!reservation) throw new Error("Invalid or expired verification code.");
    const token = randomBytes(32).toString("base64url");
    reservation.manageTokenHash = createHash("sha256").update(token).digest("hex");
    data.otpChallenges = (data.otpChallenges || []).filter(c => c !== challenge);
    return { verified: true, reference, token };
  });
}
