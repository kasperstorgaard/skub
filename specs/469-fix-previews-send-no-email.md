# Previews send no email

Previews don't use Resend. Feedback and submissions are still stored in the
FeedbackDO and PuzzleDO; only production emails them, like local dev already
skipped.

- `emailFeedback` returns early unless `readEnv().appEnvironment` is production.
- The preview branch of `feedbackRecipient` (Resend test inbox) is gone;
  production uses `SUBMISSIONS_EMAIL`.
- `RESEND_API_KEY` is declared for production only, beside `SUBMISSIONS_EMAIL`.
- Parity notes updated.

Non-goals: AUTH0 bindings (#467).
