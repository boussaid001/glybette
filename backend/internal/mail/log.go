// Log is the development adapter: it "delivers" mail to stdout so local
// sign-in works without reaching a real SMTP server.
package mail

import (
	"context"
	"log"
	"regexp"
)

var codeRe = regexp.MustCompile(`\b(\d{6})\b`)

type Log struct{}

func NewLog() *Log { return &Log{} }

func (m *Log) Send(_ context.Context, to, subject, html string) error {
	log.Printf("[dev-mail] to=%s subject=%q", to, subject)
	code := codeRe.FindString(subject)
	if code == "" {
		code = codeRe.FindString(html)
	}
	if code != "" {
		log.Printf("[dev-mail] >>> OTP code for %s: %s <<<", to, code)
	}
	return nil
}
