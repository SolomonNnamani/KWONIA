package email

import (
	"fmt"
	"time"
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


func SendResetPasswordEmail(toEmail string, resetLink string) error {
	params := &resend.SendEmailRequest{
		From:    fmt.Sprintf("KAOWN <%s>", config.GetEnv("RESEND_EMAIL")),
		To:      []string{toEmail},
		Subject: "Reset Your KAOWN Password",
		Html: fmt.Sprintf(`
			<div style="background-color: #f8f8fb; padding: 40px 20px; font-family: Arial, sans-serif;">
				<div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05);">
					
					<!-- Header -->
					<div style="background: linear-gradient(135deg, #6C22D4, #8E4DFF); padding: 40px 30px; text-align: center;">
						<h1 style="margin: 0; color: #ffffff; font-size: 28px;">
							Reset Your Password
						</h1>
					</div>

					<!-- Content -->
					<div style="padding: 40px 30px;">
						<p style="font-size: 16px; color: #333333; margin-top: 0;">
							Hi there,
						</p>

						<p style="font-size: 16px; color: #555555; line-height: 1.7;">
							We received a request to reset the password for your 
							<strong>KAOWN</strong> account.
						</p>

						<p style="font-size: 16px; color: #555555; line-height: 1.7;">
							Click the button below to securely reset your password:
						</p>

						<!-- Button -->
						<div style="text-align: center; margin: 35px 0;">
							<a href="%s"
								style="
									display: inline-block;
									background: #6C22D4;
									color: #ffffff;
									padding: 16px 32px;
									border-radius: 10px;
									text-decoration: none;
									font-size: 16px;
									font-weight: bold;
								">
								Reset Password
							</a>
						</div>

						<p style="font-size: 14px; color: #777777; line-height: 1.6;">
							This password reset link will expire in 
							<strong>10 minutes</strong> for security reasons.
						</p>

						<p style="font-size: 14px; color: #777777; line-height: 1.6;">
							If you didn’t request a password reset, you can safely ignore this email.
							Your account remains secure.
						</p>

						<!-- Fallback Link -->
						<div style="margin-top: 30px; padding: 16px; background: #f5f5f7; border-radius: 10px;">
							<p style="font-size: 13px; color: #666666; margin: 0 0 8px;">
								Button not working? Copy and paste this link into your browser:
							</p>
							<p style="font-size: 13px; word-break: break-all; color: #6C22D4; margin: 0;">
								%s
							</p>
						</div>
					</div>

					<!-- Footer -->
					<div style="padding: 20px 30px; border-top: 1px solid #eeeeee; text-align: center;">
						<p style="font-size: 12px; color: #999999; margin: 0;">
							© %d KAOWN. All rights reserved.
						</p>
					</div>
				</div>
			</div>
		`, resetLink, resetLink, time.Now().Year()),
	}

	_, err := Client.Emails.Send(params)
	return err
}

