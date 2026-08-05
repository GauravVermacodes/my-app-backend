const transporter = require("../config/nodemailer");

const sendEmail = async ({ to, subject, html, attachments = [] }) => {
  try {
    if (!process.env.BREVO_USER || !process.env.BREVO_KEY) {
      console.log(`⚠️ Email skipped (no Brevo credentials): ${subject}`);
      return { dev: true };
    }

    const info = await transporter.sendMail({
      from: `"WatchNest" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
      attachments,
    });

    console.log(`✅ Email sent to ${to}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("❌ Email error:", error.message);
    return { success: false, error: error.message };
  }
};

module.exports = sendEmail;