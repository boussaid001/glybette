package mail

import (
	"fmt"
	"strings"
)

// OTPEmail renders the branded sign-in email: ink header, the six digits
// in individual cells, lime accent — matching the product identity.
func OTPEmail(code, appURL string) string {
	var cells strings.Builder
	for _, r := range code {
		fmt.Fprintf(&cells, `<td width="52" align="center" style="background:#1e1f2b;border:1px solid rgba(248,247,242,.14);border-radius:12px;padding:18px 0;font-family:'Space Grotesk',Arial,sans-serif;font-size:30px;font-weight:700;color:#f8f7f2;">%c</td><td width="10"></td>`, r)
	}

	return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f8f7f2;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f7f2;padding:40px 16px;">
<tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;">

  <tr><td style="padding-bottom:22px;">
    <span style="display:inline-block;background:#171821;color:#d7ff3f;border-radius:10px;width:34px;height:34px;line-height:34px;text-align:center;font-family:Arial;font-weight:700;font-size:16px;">G</span>
    <span style="font-family:'Space Grotesk',Arial,sans-serif;font-size:19px;font-weight:700;color:#171821;vertical-align:middle;margin-left:8px;">Glybette</span>
  </td></tr>

  <tr><td style="background:#171821;border-radius:20px;padding:40px 36px;">
    <div style="font-family:'Space Grotesk',Arial,sans-serif;font-size:24px;font-weight:700;color:#f8f7f2;letter-spacing:-0.02em;">
      Your sign-in code
    </div>
    <div style="margin-top:10px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:rgba(248,247,242,.6);">
      Enter this code on glybette.com to open your canvas.
      It expires in 10 minutes and works once.
    </div>

    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;">
      <tr>` + cells.String() + `</tr>
    </table>

    <div style="margin-top:26px;font-family:Arial,sans-serif;font-size:12px;color:rgba(248,247,242,.45);">
      Didn&#8217;t request it? Ignore this email — the code can&#8217;t be used without your inbox.
    </div>
  </td></tr>

  <tr><td style="padding-top:20px;font-family:Arial,sans-serif;font-size:11.5px;color:#8b8c96;text-align:center;">
    Glybette · a fast canvas for visual work · ` + appURL + `<br/>
    Made in Tunisia · CC BY-NC-SA 4.0
  </td></tr>

</table>
</td></tr>
</table>
</body></html>`
}
