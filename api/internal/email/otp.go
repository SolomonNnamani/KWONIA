package email

import (
	"fmt"
	"github.com/resend/resend-go/v2"
	"kaown-api/internal/config"
) 


func SendOTPEmail(toEmail string, otpCode string) error{
	params := &resend.SendEmailRequest{
		From:    fmt.Sprintf("KAOWN <%s>", config.GetEnv("RESEND_EMAIL")),
		To:      []string{toEmail},
		Subject: "Your KAOWN Verification Code",
		Html: fmt.Sprintf(`
			<div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
				<h2 style="color: #6C22D4;">Verify your email</h2>
				<p>Enter this code to complete your signup:</p>
				<div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #6C22D4; margin: 24px 0;">
					%s
				</div>
				<p style="color: #999; font-size: 13px;">This code expires in 10 minutes. Do not share it with anyone.</p>
			</div>
		`, otpCode),
	}

	_, err := Client.Emails.Send(params)
	return err
}
