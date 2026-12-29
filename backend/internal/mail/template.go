package mail

import "html"

// OTPEmail renders the sign-in email: light paper card, ink accents, the code
// as one selectable string (spaced visually, copied cleanly). Table layout and
// inline styles only, the reliable subset for mail clients.
func OTPEmail(code, email, appURL string) string {
	spaced := ""
	for _, r := range code {
		if spaced != "" {
			spaced += " "
		}
		spaced += string(r)
	}

	return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f3ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3ee;padding:44px 16px;">
<tr><td align="center">
<table role="presentation" width="440" cellpadding="0" cellspacing="0" style="max-width:440px;width:100%;">

  <tr><td align="center" style="padding-bottom:26px;">
    <span style="display:inline-block;background:#171821;color:#d7ff3f;border-radius:9px;width:30px;height:30px;line-height:30px;text-align:center;font-family:Arial,sans-serif;font-weight:700;font-size:14px;">G</span>
    <span style="font-family:Arial,sans-serif;font-size:15px;font-weight:700;color:#171821;vertical-align:middle;margin-left:7px;">Glybette</span>
  </td></tr>

  <tr><td style="background:#fffdf8;border:1px solid #e8e6dd;border-radius:16px;padding:34px 32px;">
    <div style="font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#a3a4ad;">
      Sign-in code
    </div>
    <div style="margin-top:8px;font-family:Arial,sans-serif;font-size:21px;font-weight:700;color:#171821;letter-spacing:-0.01em;">
      Continue signing in to Glybette
    </div>
    <div style="margin-top:10px;font-family:Arial,sans-serif;font-size:13.5px;line-height:1.65;color:#5f616e;">
      Here is your one-time code for <b style="color:#171821;">` + html.EscapeString(email) + `</b>.
      Paste or type it on the sign-in page within the next 10 minutes.
    </div>

    <div style="margin-top:24px;background:#171821;border-radius:14px;padding:22px 0;text-align:center;">
      <div style="font-family:'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#d7ff3f;padding-left:8px;">` + spaced + `</div>
      <div style="margin-top:10px;font-family:Arial,sans-serif;font-size:11px;color:rgba(248,247,242,.45);">expires in 10 minutes &middot; single use</div>
    </div>

    <div style="margin-top:22px;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#a3a4ad;">
      If you didn&#8217;t request this code, you can safely ignore this email.
      Nobody can sign in to your account without it.
    </div>
  </td></tr>

  <tr><td style="padding-top:22px;font-family:Arial,sans-serif;font-size:11px;line-height:1.7;color:#a3a4ad;text-align:center;">
    Glybette &middot; an infinite canvas for visual work &middot; ` + appURL + `<br/>
    Made in Tunisia &middot; CC BY-NC-SA 4.0
  </td></tr>

</table>
</td></tr>
</table>
</body></html>`
}

// InviteEmail renders the collaboration invite: who invited you, which design,
// and one button straight into it. Same mail-client-safe subset as OTPEmail.
func InviteEmail(inviterName, docTitle, role, joinURL string) string {
	if inviterName == "" {
		inviterName = "A teammate"
	}
	verb := "edit"
	if role == "viewer" {
		verb = "view"
	}
	return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f3ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3ee;padding:44px 16px;">
<tr><td align="center">
<table role="presentation" width="440" cellpadding="0" cellspacing="0" style="max-width:440px;width:100%;">

  <tr><td align="center" style="padding-bottom:26px;">
    <span style="display:inline-block;background:#171821;color:#d7ff3f;border-radius:9px;width:30px;height:30px;line-height:30px;text-align:center;font-family:Arial,sans-serif;font-weight:700;font-size:14px;">G</span>
    <span style="font-family:Arial,sans-serif;font-size:15px;font-weight:700;color:#171821;vertical-align:middle;margin-left:7px;">Glybette</span>
  </td></tr>

  <tr><td style="background:#fffdf8;border:1px solid #e8e6dd;border-radius:16px;padding:34px 32px;">
    <div style="font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#a3a4ad;">
      Collaboration invite
    </div>
    <div style="margin-top:8px;font-family:Arial,sans-serif;font-size:21px;font-weight:700;color:#171821;letter-spacing:-0.01em;">
      ` + html.EscapeString(inviterName) + ` invited you to ` + verb + `
    </div>
    <div style="margin-top:10px;font-family:Arial,sans-serif;font-size:13.5px;line-height:1.65;color:#5f616e;">
      You have been invited to collaborate on <b style="color:#171821;">` + html.EscapeString(docTitle) + `</b>.
      Open the link below to join — you can create a free account in seconds if you are new.
    </div>

    <div style="margin-top:24px;text-align:center;">
      <a href="` + html.EscapeString(joinURL) + `" style="display:inline-block;background:#171821;color:#d7ff3f;border-radius:12px;padding:14px 34px;font-family:Arial,sans-serif;font-size:14px;font-weight:700;text-decoration:none;">
        Open the design
      </a>
    </div>

    <div style="margin-top:22px;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#a3a4ad;">
      Once inside, you will see each other&#8217;s cursors live and can edit and comment together in real time.
    </div>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>`
}
