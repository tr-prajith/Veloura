import type { ReservationRecord } from "@/types/domain";

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const apiKey=process.env.RESEND_API_KEY, from=process.env.RESERVATION_FROM_EMAIL;
  if(process.env.DEMO_MODE==="true"&&process.env.DEMO_EMAIL_ALLOWED!=="true")return false;
  if(!apiKey||!from)return false;
  try{const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject,html})});return response.ok}catch{return false}
}

export async function sendReservationStatusEmail(reservation: Pick<ReservationRecord,"id"|"email"|"guest"|"date"|"time"|"guests"|"tableName"|"status">) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESERVATION_FROM_EMAIL;
  if (process.env.DEMO_MODE==="true"&&process.env.DEMO_EMAIL_ALLOWED!=="true")return false;
  if (!apiKey || !from || !reservation.email) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [reservation.email],
        subject: `Reservation ${reservation.status.toLowerCase()} · ${reservation.id}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171310"><p style="letter-spacing:.16em;text-transform:uppercase;color:#9a713c;font-size:12px">Veloura reservation</p><h1 style="font-family:Georgia,serif">${reservation.status}</h1><p>Hello ${escapeHtml(reservation.guest)},</p><p>Your reservation <strong>${reservation.id}</strong> is now <strong>${reservation.status}</strong>.</p><p>${reservation.date} · ${reservation.time}<br/>${reservation.guests} guest${reservation.guests===1?"":"s"} · ${escapeHtml(reservation.tableName)}</p><p style="color:#6b625c;font-size:13px">Use your secure Manage Booking link from the original confirmation screen to view or cancel when eligible.</p></div>`,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function escapeHtml(value:string){return value.replace(/[&<>'"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]||c));}
