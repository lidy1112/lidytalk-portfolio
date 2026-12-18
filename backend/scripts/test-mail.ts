import * as nodemailer from 'nodemailer';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables based on NODE_ENV
const envFile = process.env.NODE_ENV ? `.env.${process.env.NODE_ENV}` : '.env.development';
dotenv.config({ path: path.resolve(process.cwd(), envFile) });

async function testMail() {
  console.log(`Testing mail configuration using ${envFile}...`);
  console.log(`MAIL_SERVER: ${process.env.MAIL_SERVER}`);
  console.log(`MAIL_PORT: ${process.env.MAIL_PORT}`);
  console.log(`MAIL_USERNAME: ${process.env.MAIL_USERNAME}`);

  const transporter = nodemailer.createTransport({
    host: process.env.MAIL_SERVER,
    port: parseInt(process.env.MAIL_PORT || '587', 10),
    secure: process.env.MAIL_PORT === '465',
    auth: {
      user: process.env.MAIL_USERNAME,
      pass: process.env.MAIL_PASSWORD,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });

  try {
    console.log('Verifying transporter...');
    await transporter.verify();
    console.log('Transporter is ready'); // Changed from '✅ Success: Transporter is ready to take our messages'
    console.log('Success: Transporter is ready to take our messages');

    // Attempt to send a test email to the same account
    console.log('Sending test email...');
    const info = await transporter.sendMail({
      from: `"${process.env.MAIL_FROM_NAME}" <${process.env.MAIL_FROM}>`,
      to: process.env.MAIL_USERNAME,
      subject: 'LidyTalk Mailer Test',
      text: 'This is a test email from LidyTalk server to verify SMTP settings.',
      html: '<b>This is a test email from LidyTalk server to verify SMTP settings.</b>',
    });

    console.log('✅ Message sent: %s', info.messageId);
  } catch (error) {
    console.error('❌ Error occurred:');
    if (error.code === 'EAUTH') {
      console.error('Authentication failed: Invalid login or password.');
      console.error('If you are using Gmail, make sure you have generated an App Password.');
    } else {
      console.error(error);
    }
    process.exit(1);
  }
}

testMail();
