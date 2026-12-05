const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_ADDRESS,
    pass: process.env.EMAIL_PASSWORD
  }
});

function sendEmail(to, subject, text) {
  return transporter
    .sendMail({ from: process.env.EMAIL_ADDRESS, to, subject, text })
    .then((info) => {
      console.log('Email has been sent: ' + info.response);
      return true;
    })
    .catch((error) => {
      console.error('Email sending failed:', error);
      return false;
    });
}

module.exports = sendEmail;
